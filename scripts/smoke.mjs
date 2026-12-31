#!/usr/bin/env node
// Smoke check for a running NS-AFIA site. Plain Node 22, no packages.
//
//   node scripts/smoke.mjs <site address> [--outbox <folder>] [--public-only]
//
// <site address>   for example https://example.com or http://localhost:3100 (use the address visitors use)
// --outbox <folder>  only for a local run with AUTH_MAIL_MODE=outbox: the folder where the API writes its emails.
//                    The script reads the sign-in code from there. Without it the sign-in checks are skipped.
// --public-only      do not create a test account. Use this for a repeated check of a live site.
//
// Each check prints one line: PASS, FAIL or SKIP. The exit code is 1 when any check fails.
// A full run creates one account named smoke+<random>@example.com and asks the API to email it.
// The script never prints a code, a cookie, a token or a password.

import { randomBytes } from 'node:crypto';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

const REQUEST_TIMEOUT_MS = 20_000;
const OUTBOX_WAIT_MS = 10_000;

const pass = detail => ({ status: 'PASS', detail });
const fail = detail => ({ status: 'FAIL', detail });
const skip = detail => ({ status: 'SKIP', detail });
const expectStatus = (response, wanted, what) =>
  wanted.includes(response.status) ? pass(`${what} answered ${response.status}`) : fail(`${what} answered ${response.status}, expected ${wanted.join(' or ')}`);

// ---------------------------------------------------------------------------------------------------------------------
// Arguments

function readArguments(argv) {
  const options = { site: '', outbox: '', publicOnly: false };
  for (let i = 0; i < argv.length; i++) {
    const value = argv[i];
    if (value === '--outbox') options.outbox = argv[++i] ?? '';
    else if (value === '--public-only') options.publicOnly = true;
    else if (!value.startsWith('--') && !options.site) options.site = value;
    else throw new Error(`Unknown argument: ${value}`);
  }
  if (argv.includes('--outbox') && !options.outbox) throw new Error('--outbox needs a folder');
  let address;
  try {
    address = new URL(options.site);
  } catch {
    throw new Error('Give the site address, for example https://example.com');
  }
  if (!['http:', 'https:'].includes(address.protocol)) throw new Error('The site address must start with http:// or https://');
  return { ...options, origin: address.origin };
}

// ---------------------------------------------------------------------------------------------------------------------
// Requests and cookies

/** Remembers cookies like a browser does, so "session after reload" is a real second request. Values are never printed. */
function storeCookies(jar, response) {
  for (const line of response.headers.getSetCookie()) {
    const [pair, ...attributes] = line.split(';').map(part => part.trim());
    const at = pair.indexOf('=');
    if (at < 1) continue;
    const name = pair.slice(0, at);
    const value = pair.slice(at + 1);
    const maxAge = attributes.find(attribute => /^max-age=/i.test(attribute))?.split('=')[1];
    const expires = attributes.find(attribute => /^expires=/i.test(attribute))?.slice(8);
    const ended = value === '' || (maxAge !== undefined && Number(maxAge) <= 0) || (expires !== undefined && Date.parse(expires) <= Date.now());
    if (ended) jar.delete(name);
    else jar.set(name, value);
  }
}

/**
 * One request to the site. API calls do not follow redirects, so a redirect to a sign-in page is never read as success.
 * `cookies` is the jar to send and to update; leave it out for a visitor with no session.
 */
async function request(run, path, { method = 'GET', body, cookies, headers = {}, follow = false } = {}) {
  const response = await fetch(run.origin + path, {
    method,
    redirect: follow ? 'follow' : 'manual',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    headers: {
      Accept: follow ? 'text/html,*/*' : 'application/json',
      'User-Agent': 'NS-AFIA-smoke/1.0',
      // The API accepts a change only from the site's own address.
      ...(method !== 'GET' && { Origin: run.origin }),
      ...(body && { 'Content-Type': 'application/json' }),
      ...(cookies?.size && { Cookie: [...cookies].map(([name, value]) => `${name}=${value}`).join('; ') }),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (cookies) storeCookies(cookies, response);
  return response;
}

/** Reads a page as text. */
async function page(run, path) {
  const response = await request(run, path, { follow: true });
  return { response, html: await response.text() };
}

/** Frees the connection without reading or showing the answer. */
async function done(response) {
  await response.body?.cancel();
  return response;
}

// ---------------------------------------------------------------------------------------------------------------------
// Checks: public pages

async function checkHomepage(run) {
  const { response, html } = await page(run, '/');
  if (response.status === 200) run.homepage = html;
  return expectStatus(response, [200], 'Homepage');
}

async function checkHeroVideo(run) {
  if (!run.homepage) return fail('the homepage was not read, so the video address is unknown');
  const path = run.homepage.match(/\/[A-Za-z0-9_\-./]+\.(?:mp4|webm)/)?.[0];
  if (!path) return fail('no video file is named in the homepage');
  const response = await done(await request(run, path, { follow: true, headers: { Range: 'bytes=0-1023', Accept: '*/*' } }));
  const type = response.headers.get('content-type') ?? '';
  if (![200, 206].includes(response.status)) return fail(`${path} answered ${response.status}`);
  if (!type.startsWith('video/')) return fail(`${path} answered ${response.status} but is not a video (${type || 'no type'})`);
  return pass(`${path} answered ${response.status} (${type})`);
}

async function checkResearchList(run) {
  const { response, html } = await page(run, '/research');
  if (response.status === 200) run.research = html;
  return expectStatus(response, [200], '/research');
}

async function checkResearchArticle(run) {
  if (!run.research) return fail('/research was not read, so no article address is known');
  // An article is /research/<category>/<article>. One level only is a category page.
  const path = run.research.match(/href="(\/research\/[a-z0-9-]+\/[a-z0-9-]+)"/)?.[1];
  if (!path) return fail('no article link found on /research');
  const response = await done(await request(run, path, { follow: true }));
  return expectStatus(response, [200], path);
}

async function checkStockTable(run) {
  if (!run.homepage) return fail('the homepage was not read');
  const text = run.homepage.replace(/<!--.*?-->/g, '');
  if (text.includes('Prices are not available right now')) {
    return pass('table shown without prices: the page says "Prices are not available right now"');
  }
  if (text.includes('Read on')) {
    const date = text.match(/Read on\s*([0-9A-Za-z ,:]{6,40}?)\s*[.<]/)?.[1];
    return pass(`table shown with prices and a "Read on" line${date ? ` (${date.trim()})` : ''}`);
  }
  return fail('neither a "Read on" line nor "Prices are not available right now" is on the homepage');
}

// ---------------------------------------------------------------------------------------------------------------------
// Checks: API health

async function checkApiLive(run) {
  const response = await done(await request(run, '/api/health/live'));
  return expectStatus(response, [200], '/api/health/live');
}

async function checkApiReady(run) {
  const response = await done(await request(run, '/api/health/ready'));
  if (response.status === 503) return fail('/api/health/ready answered 503: the API runs but cannot reach its database');
  return expectStatus(response, [200], '/api/health/ready');
}

// ---------------------------------------------------------------------------------------------------------------------
// Checks: account

async function checkRegister(run) {
  if (run.publicOnly) return skip('--public-only: no test account is created');
  const response = await done(await request(run, '/api/auth/register', {
    method: 'POST',
    body: { email: run.email, password: run.password, name: 'Smoke Check', terms: true },
  }));
  run.registered = [201, 202].includes(response.status);
  return expectStatus(response, [201, 202], `Sign-up of ${run.email}`);
}

/** The newest email in the outbox folder that is addressed to the smoke account. Waits a short time for it to arrive. */
async function newestOutboxMail(folder, address) {
  const deadline = Date.now() + OUTBOX_WAIT_MS;
  for (;;) {
    const names = (await readdir(folder)).filter(name => name.endsWith('.json'));
    const files = await Promise.all(names.map(async name => ({ file: join(folder, name), time: (await stat(join(folder, name))).mtimeMs })));
    for (const { file } of files.sort((a, b) => b.time - a.time)) {
      try {
        const mail = JSON.parse(await readFile(file, 'utf8'));
        const to = [mail.to].flat().map(value => String(value).toLowerCase());
        if (to.includes(address.toLowerCase())) return mail;
      } catch {
        // A file that is still being written, or is not an email: look at the next one.
      }
    }
    if (Date.now() >= deadline) return undefined;
    await new Promise(resolve => setTimeout(resolve, 500));
  }
}

async function checkCodeSignIn(run) {
  if (run.publicOnly) return skip('--public-only');
  if (!run.outbox) return skip('no --outbox folder: the code goes to a real mailbox, so the script cannot read it');
  if (!run.registered) return fail('sign-up did not succeed, so no code was sent');
  const mail = await newestOutboxMail(run.outbox, run.email);
  if (!mail) return fail('no email for the smoke address arrived in the outbox folder');
  const code = String(mail.text ?? '').match(/\b\d{8}\b/)?.[0];
  if (!code) return fail('the email has no six-digit code');
  const response = await done(await request(run, '/api/auth/challenge/verify', {
    method: 'POST',
    cookies: run.cookies,
    body: { email: run.email, purpose: 'VERIFY', code, password: run.password, name: 'Smoke Check', terms: true },
  }));
  if (![200, 201].includes(response.status)) return fail(`Code check answered ${response.status}, expected 200`);
  if (!run.cookies.size) return fail('the code was accepted but no session cookie came back');
  run.signedIn = true;
  return pass(`code accepted (${response.status}) and a session cookie was set`);
}

const needsSession = run => run.publicOnly ? skip('--public-only') : run.signedIn ? undefined : skip('no session: the code sign-in did not run');

async function checkSession(run) {
  const response = await done(await request(run, '/api/auth/session', { cookies: run.cookies }));
  return expectStatus(response, [200], '/api/auth/session');
}

async function checkSessionAfterReload(run) {
  const response = await done(await request(run, '/api/auth/session', { cookies: run.cookies }));
  return expectStatus(response, [200], 'A second /api/auth/session request');
}

async function checkAdminWithoutSession(run) {
  const response = await done(await request(run, '/api/admin/overview'));
  return expectStatus(response, [401], '/api/admin/overview without a session');
}

async function checkAdminAsUser(run) {
  const response = await done(await request(run, '/api/admin/overview', { cookies: run.cookies }));
  return expectStatus(response, [403], '/api/admin/overview for the smoke user');
}

async function checkLogout(run) {
  // Kept to prove below that the server itself ended the session, not only that the browser lost its cookie.
  run.cookiesBeforeLogout = new Map(run.cookies);
  const response = await done(await request(run, '/api/auth/logout', { method: 'POST', cookies: run.cookies }));
  run.loggedOut = response.status === 204;
  return expectStatus(response, [204], 'Sign-out');
}

async function checkSessionAfterLogout(run) {
  if (!run.loggedOut) return fail('sign-out did not succeed');
  const browser = await done(await request(run, '/api/auth/session', { cookies: run.cookies }));
  if (browser.status !== 401) return fail(`/api/auth/session after sign-out answered ${browser.status}, expected 401`);
  const replay = await done(await request(run, '/api/auth/session', { cookies: new Map(run.cookiesBeforeLogout) }));
  if (replay.status !== 401) return fail(`the old session cookie still works after sign-out (${replay.status}), expected 401`);
  return pass('/api/auth/session answered 401 after sign-out, also for the old cookie');
}

const withSession = check => async run => needsSession(run) ?? check(run);

/** In order. Each check is one small function: change one without touching the others. */
const CHECKS = [
  ['Homepage', checkHomepage],
  ['Hero video', checkHeroVideo],
  ['Research list', checkResearchList],
  ['Research article', checkResearchArticle],
  ['Stock table', checkStockTable],
  ['API live', checkApiLive],
  ['API ready', checkApiReady],
  ['Sign-up', checkRegister],
  ['Code sign-in', checkCodeSignIn],
  ['Session', withSession(checkSession)],
  ['Session after reload', withSession(checkSessionAfterReload)],
  ['Admin, no session', checkAdminWithoutSession],
  ['Admin, normal user', withSession(checkAdminAsUser)],
  ['Sign-out', withSession(checkLogout)],
  ['Session after sign-out', withSession(checkSessionAfterLogout)],
];

/** A short reason for a request that got no answer. Never the content of an answer. */
function reason(error) {
  if (error?.name === 'TimeoutError') return `no answer within ${REQUEST_TIMEOUT_MS / 1000} seconds`;
  const code = error?.cause?.code ?? error?.code;
  return code ? `request failed (${code})` : `request failed (${error?.name ?? 'error'})`;
}

async function main() {
  let options;
  try {
    options = readArguments(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    console.error('Usage: node scripts/smoke.mjs <site address> [--outbox <folder>] [--public-only]');
    process.exitCode = 2;
    return;
  }
  const run = {
    ...options,
    email: `smoke+${randomBytes(6).toString('hex')}@example.com`,
    // Upper case, lower case, a digit and a symbol, then random characters. Never printed.
    password: 'Sm0ke-' + randomBytes(15).toString('base64url'),
    cookies: new Map(),
  };
  console.log(`Smoke check of ${run.origin}`);
  const counts = { PASS: 0, FAIL: 0, SKIP: 0 };
  for (const [name, check] of CHECKS) {
    let result;
    try {
      result = await check(run);
    } catch (error) {
      result = fail(reason(error));
    }
    counts[result.status]++;
    console.log(`${result.status}  ${name}: ${result.detail}`);
  }
  console.log(`${counts.PASS} passed, ${counts.FAIL} failed, ${counts.SKIP} skipped`);
  if (counts.FAIL) process.exitCode = 1;
}

await main();
