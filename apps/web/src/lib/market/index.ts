import 'server-only';
import { createHash } from 'node:crypto';
import { closeSync, mkdirSync, openSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { unstable_cache } from 'next/cache';
import { fallbackNames } from './fallback-names';
import { PSX_INDEX_URL, earlierTradingDays, formatReadAt, parseKse100Html, topByIndexWeight, tradingDayKey, type FailedCheck } from './parse';
import type { MarketRow, MarketSnapshot } from './types';

/*
 * The daily KSE-100 table: one reading of PSX per Karachi trading day, shared by every page.
 * Server only. There is no route for this: pages call getMarketSnapshot().
 *
 * How the one reading is kept:
 *  1. `savedReading` holds a checked reading for its trading day and never expires. Once it exists, PSX is not asked again that day.
 *  2. `attemptReading` asks PSX and remembers the outcome for 30 minutes, good or bad, so a failure is not retried sooner.
 *     Inside one attempt a dropped connection is tried a second time after two seconds, and no more.
 *  3. If today has no good reading, the newest saved reading from an earlier trading day is shown, marked stale.
 * The two caches are called one after the other, never one inside the other: Next.js skips the cache of an inner
 * unstable_cache call, so nesting them would ask PSX again every time the outer one expires.
 *  4. A build renders pages in several processes at once, and each has its own empty memory. `readPsxShared` lets only
 *     one of them ask PSX: the others wait for its answer in a small file in the system's temporary folder.
 */

const TIMEOUT_MS = 10_000;
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const RETRY_AFTER_SECONDS = 30 * 60;
/** A dropped connection is tried once more after this pause. Seen on 2026-12-31: PSX closed the socket during a build and answered minutes later. */
const SECOND_TRY_PAUSE_MS = 2_000;
/** How many earlier trading days to look through for a reading to show when today's failed. */
const EARLIER_DAYS = 5;

const siteAddress = (process.env.NEXT_PUBLIC_SITE_URL ?? '').trim() || 'https://github.com/azwar-ml/NS-AFIA';
const USER_AGENT = `NS-AFIA/1.0 (+${siteAddress}; daily KSE-100 table)`;

/** PSX_KSE100_URL points tests and the preview server at a local copy. It is part of every cache key, so test data never mixes with PSX data. */
const sourceAddress = (process.env.PSX_KSE100_URL ?? '').trim() || PSX_INDEX_URL;

/**
 * Raise this, and the version at the end of both cache keys below, whenever the saved shape of a reading changes,
 * so a reading saved in the old shape is never shown. 2: free float was added to each row.
 */
const SAVED_SHAPE = 2;

/** A checked reading: the top companies and when they were read. Plain data, so it survives the cache. */
interface Reading {
  rows: MarketRow[];
  readAt: string;
  tradingDay: string;
}

type ReadFailure = FailedCheck | 'address' | 'request' | 'http-status' | 'content-type' | 'too-large';

class ReadError extends Error {
  constructor(readonly check: ReadFailure, readonly detail: string) {
    super(`KSE-100 reading failed: ${check}`);
  }
}

/** The name of a failed request and the network code under it, for example "TypeError ECONNRESET". Never a message with an address in it. */
function networkCause(error: unknown): string {
  if (!(error instanceof Error)) return 'unknown error';
  // The code sits one or two causes down, depending on which layer wrapped the failure.
  let cause: unknown = error;
  for (let depth = 0; depth < 4 && cause && typeof cause === 'object'; depth += 1) {
    const code = (cause as { code?: unknown }).code;
    if (typeof code === 'string') return `${error.name} ${code}`;
    cause = (cause as { cause?: unknown }).cause;
  }
  return error.name;
}

/** A short, safe label for a failure: the step and a few plain characters of detail. */
function reasonOf(error: unknown): string {
  if (!(error instanceof ReadError)) return 'unexpected error';
  const detail = error.detail.replace(/[^A-Za-z0-9 ._:-]/g, '').slice(0, 60).trim();
  return detail ? `${error.check}: ${detail}` : error.check;
}

/** One line per attempt for the server log. Never the page body. */
function logAttempt(entry: Record<string, string | number>) {
  const line = JSON.stringify({ event: 'kse100_read', ...entry });
  if (entry.outcome === 'ok') console.info(line);
  else console.warn(line);
}

/** Reads the body but stops at the size limit, so a huge response is never held in memory. */
async function readLimitedText(response: Response): Promise<string> {
  const declared = Number(response.headers.get('content-length') ?? 0);
  if (declared > MAX_BODY_BYTES) throw new ReadError('too-large', `declared ${declared} bytes`);
  if (!response.body) return '';
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let received = 0;
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    if (received > MAX_BODY_BYTES) {
      await reader.cancel();
      throw new ReadError('too-large', `stopped after ${MAX_BODY_BYTES} bytes`);
    }
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
}

async function requestAndCheck(dayKey: string): Promise<Reading> {
  let address: URL;
  try {
    address = new URL(sourceAddress);
  } catch {
    throw new ReadError('address', 'PSX_KSE100_URL is not a web address');
  }
  if (address.protocol !== 'https:' && address.protocol !== 'http:') throw new ReadError('address', 'PSX_KSE100_URL must start with http or https');

  let response: Response;
  try {
    response = await fetch(address, {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'user-agent': USER_AGENT, accept: 'text/html' },
    });
  } catch (error) {
    throw new ReadError('request', networkCause(error));
  }
  if (!response.ok) {
    await response.body?.cancel();
    throw new ReadError('http-status', String(response.status));
  }
  const contentType = (response.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  if (contentType !== 'text/html') {
    await response.body?.cancel();
    throw new ReadError('content-type', 'the response is not text/html');
  }

  let html: string;
  try {
    html = await readLimitedText(response);
  } catch (error) {
    if (error instanceof ReadError) throw error;
    throw new ReadError('request', error instanceof Error ? error.name : 'unknown error');
  }
  const parsed = parseKse100Html(html);
  if (!parsed.ok) throw new ReadError(parsed.check, parsed.detail);
  return { rows: topByIndexWeight(parsed.rows), readAt: new Date().toISOString(), tradingDay: dayKey };
}

/** Second memory, for this server process only: the newest good reading and the time of the last failure. */
let remembered: Reading | null = null;
let lastFailureAt = 0;
let lastFailureReason = 'not read yet';
/** Requests that arrive together share one reading instead of each asking PSX. */
let underway: { dayKey: string; reading: Promise<Reading> } | null = null;

function remember(reading: Reading) {
  if (!remembered || reading.tradingDay >= remembered.tradingDay) remembered = reading;
}

function hostOf(address: string): string {
  try {
    return new URL(address).host;
  } catch {
    return 'invalid address';
  }
}

/** Asks PSX, logs the outcome and throws a ReadError on any failure. */
function readPsx(dayKey: string): Promise<Reading> {
  if (underway?.dayKey === dayKey) return underway.reading;
  const startedAt = Date.now();
  const host = hostOf(sourceAddress);
  const reading = requestAndCheck(dayKey)
    .catch(async (error: unknown) => {
      // Only a network failure earns the second try. A page that fails the checks would fail them again.
      if (!(error instanceof ReadError) || error.check !== 'request') throw error;
      logAttempt({ outcome: 'second-try', check: error.check, detail: error.detail, tradingDay: dayKey, host });
      await new Promise((resolve) => setTimeout(resolve, SECOND_TRY_PAUSE_MS));
      return requestAndCheck(dayKey);
    })
    .then((result) => {
      remember(result);
      logAttempt({ outcome: 'ok', tradingDay: dayKey, host, rows: result.rows.length, ms: Date.now() - startedAt });
      return result;
    })
    .catch((error: unknown) => {
      lastFailureAt = Date.now();
      const failure = error instanceof ReadError ? error : new ReadError('request', 'unexpected error');
      lastFailureReason = reasonOf(failure);
      logAttempt({ outcome: 'failed', check: failure.check, detail: failure.detail, tradingDay: dayKey, host, ms: Date.now() - startedAt });
      throw failure;
    })
    .finally(() => {
      underway = null;
    });
  underway = { dayKey, reading };
  return reading;
}

/*
 * One reading across processes. The first process takes a lock file, asks PSX and writes the outcome next to it.
 * The others wait for that file. The files live in the system's temporary folder, never in the project.
 */
const SHARED_FOLDER = path.join(tmpdir(), 'ns-afia-kse100');
const LOCK_STALE_MS = 20_000;
const WAIT_FOR_OTHER_MS = TIMEOUT_MS + 5_000;

type SharedOutcome = { ok: true; reading: Reading } | { ok: false; at: number; reason?: string };

function sharedPaths(dayKey: string) {
  const name = createHash('sha256').update(`${sourceAddress}|${dayKey}|shape-${SAVED_SHAPE}`).digest('hex').slice(0, 24);
  return { result: path.join(SHARED_FOLDER, `${name}.json`), lock: path.join(SHARED_FOLDER, `${name}.lock`) };
}

/** The outcome another process wrote for this trading day: a good reading, or a failure younger than 30 minutes. */
function readShared(file: string, dayKey: string): SharedOutcome | null {
  try {
    const outcome = JSON.parse(readFileSync(file, 'utf8')) as SharedOutcome;
    if (outcome.ok) return outcome.reading?.tradingDay === dayKey && Array.isArray(outcome.reading.rows) ? outcome : null;
    return Date.now() - outcome.at < RETRY_AFTER_SECONDS * 1000 ? outcome : null;
  } catch {
    return null;
  }
}

function writeShared(file: string, outcome: SharedOutcome) {
  try {
    const draft = `${file}.${process.pid}.tmp`;
    writeFileSync(draft, JSON.stringify(outcome));
    renameSync(draft, file);
  } catch {
    // The shared file is a courtesy between processes. Without it each process falls back to its own reading.
  }
}

function takeLock(lock: string): boolean {
  try {
    mkdirSync(SHARED_FOLDER, { recursive: true });
    closeSync(openSync(lock, 'wx'));
    return true;
  } catch {
    try {
      // A lock left by a process that died is taken over.
      if (Date.now() - statSync(lock).mtimeMs > LOCK_STALE_MS) {
        unlinkSync(lock);
        closeSync(openSync(lock, 'wx'));
        return true;
      }
    } catch {
      // Another process was faster, or the folder cannot be written. Either way this process does not hold the lock.
    }
    return false;
  }
}

function applyShared(outcome: SharedOutcome): Reading {
  if (outcome.ok) {
    remember(outcome.reading);
    return outcome.reading;
  }
  lastFailureAt = outcome.at;
  lastFailureReason = outcome.reason ?? 'request: failed in another process';
  // The other process already logged the attempt. This error only carries its reason to the page.
  const [check, ...rest] = lastFailureReason.split(': ');
  throw new ReadError(check as ReadFailure, rest.join(': '));
}

/** Asks PSX at most once across all processes on this machine for a trading day (and at most once per 30 minutes after a failure). */
async function readPsxShared(dayKey: string): Promise<Reading> {
  const files = sharedPaths(dayKey);
  const known = readShared(files.result, dayKey);
  if (known) return applyShared(known);

  if (!takeLock(files.lock)) {
    const deadline = Date.now() + WAIT_FOR_OTHER_MS;
    while (Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 150));
      const fromOther = readShared(files.result, dayKey);
      if (fromOther) return applyShared(fromOther);
    }
    // The other process never answered. Read PSX here so the page is not left without data.
    return readPsx(dayKey);
  }

  try {
    // Another process may have finished between the first look and taking the lock.
    const justWritten = readShared(files.result, dayKey);
    if (justWritten) return applyShared(justWritten);
    const reading = await readPsx(dayKey);
    writeShared(files.result, { ok: true, reading });
    return reading;
  } catch (error) {
    writeShared(files.result, { ok: false, at: Date.now(), reason: reasonOf(error) });
    throw error;
  } finally {
    try {
      unlinkSync(files.lock);
    } catch {
      // Already gone.
    }
  }
}

class NothingSaved extends Error {}

/**
 * The good reading saved for a trading day, with no expiry. It never asks PSX.
 * A miss runs the function below: it saves the reading held in memory when that is for the same day, and otherwise
 * throws. A throw is not cached, so a missing day stays missing instead of being saved as empty.
 */
const savedReading = unstable_cache(
  async (_source: string, dayKey: string): Promise<Reading> => {
    if (remembered?.tradingDay === dayKey) return remembered;
    throw new NothingSaved();
  },
  ['kse100-good-v2'],
  { revalidate: false },
);

async function lookUpSaved(dayKey: string): Promise<Reading | null> {
  try {
    return await savedReading(sourceAddress, dayKey);
  } catch (error) {
    if (!(error instanceof NothingSaved)) logAttempt({ outcome: 'cache-error', tradingDay: dayKey });
    return null;
  }
}

type Attempt = { ok: true; reading: Reading } | { ok: false; reason?: string };

/** One attempt to read PSX, remembered for 30 minutes whatever the outcome. */
const attemptReading = unstable_cache(
  async (_source: string, dayKey: string): Promise<Attempt> => {
    try {
      return { ok: true, reading: await readPsxShared(dayKey) };
    } catch (error) {
      return { ok: false, reason: reasonOf(error) };
    }
  },
  ['kse100-view-v3'],
  { revalidate: RETRY_AFTER_SECONDS },
);

function shown(reading: Reading, stale: boolean): MarketSnapshot {
  return {
    status: 'ok',
    rows: reading.rows,
    readAt: reading.readAt,
    readAtLabel: formatReadAt(new Date(reading.readAt)),
    tradingDay: reading.tradingDay,
    stale,
    sourceUrl: PSX_INDEX_URL,
  };
}

async function loadSnapshot(now: Date): Promise<MarketSnapshot> {
  const dayKey = tradingDayKey(now);

  if (remembered?.tradingDay === dayKey) return shown(remembered, false);
  const saved = await lookUpSaved(dayKey);
  if (saved) {
    remember(saved);
    return shown(saved, false);
  }

  // The memory check covers a server whose cache was skipped or cleared: a failure is still not retried for 30 minutes.
  const failedRecently = now.getTime() - lastFailureAt < RETRY_AFTER_SECONDS * 1000;
  if (!failedRecently) {
    const attempt = await attemptReading(sourceAddress, dayKey);
    if (attempt.ok && attempt.reading.tradingDay === dayKey) {
      remember(attempt.reading);
      // Saves it for the whole trading day: from now on the lookup above answers and PSX is not asked again.
      await lookUpSaved(dayKey);
      return shown(attempt.reading, false);
    }
    if (!attempt.ok && attempt.reason) lastFailureReason = attempt.reason;
  }

  // Today's reading failed. Show the newest earlier good reading, with its date, if there is one.
  let earlier = remembered;
  for (const day of earlierTradingDays(dayKey, EARLIER_DAYS)) {
    if (earlier && earlier.tradingDay >= day) break;
    const found = await lookUpSaved(day);
    if (found) {
      earlier = found;
      break;
    }
  }
  if (earlier) {
    remember(earlier);
    return shown(earlier, true);
  }
  return { status: 'unavailable', names: fallbackNames, reason: lastFailureReason, sourceUrl: PSX_INDEX_URL };
}

/**
 * The top 15 KSE-100 companies by index weight, largest first, from the one PSX reading of the trading day.
 * Never throws: when no checked reading exists it returns status "unavailable" with company names only.
 */
export async function getMarketSnapshot(): Promise<MarketSnapshot> {
  try {
    return await loadSnapshot(new Date());
  } catch {
    logAttempt({ outcome: 'unexpected-error' });
    return { status: 'unavailable', names: fallbackNames, reason: 'unexpected error', sourceUrl: PSX_INDEX_URL };
  }
}

export type { MarketName, MarketRow, MarketSnapshot } from './types';
