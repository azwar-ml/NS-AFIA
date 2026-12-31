/*
 * Reads the KSE-100 table that PSX publishes at https://dps.psx.com.pk/indices/KSE100 and checks it.
 * Pure functions only: no network, no clock, no server-only import, so they can be tested directly.
 */
import { parse } from 'node-html-parser';
import type { MarketRow } from './types';

/** The public PSX page the table comes from. This is the address shown to visitors. */
export const PSX_INDEX_URL = 'https://dps.psx.com.pk/indices/KSE100';

export const psxCompanyUrl = (symbol: string) => `https://dps.psx.com.pk/company/${encodeURIComponent(symbol)}`;

/** The headings PSX uses, in order. LDCP is the previous close. A change here means the page changed. */
export const KSE100_HEADINGS = [
  'SYMBOL',
  'NAME',
  'LDCP',
  'CURRENT',
  'CHANGE',
  'CHANGE (%)',
  'IDX WTG (%)',
  'IDX POINT',
  'VOLUME',
  'FREEFLOAT (M)',
  'MARKET CAP (M)',
] as const;

export const MIN_ROWS = 90;
export const MAX_ROWS = 110;
export const MIN_WEIGHT_SUM = 95;
export const MAX_WEIGHT_SUM = 105;
export const TOP_COUNT = 15;

export type FailedCheck =
  | 'table' // no table, or more than one
  | 'headings' // the headings are not exactly the expected list
  | 'row-count' // fewer than 90 or more than 110 companies
  | 'row-shape' // a row without the expected cells
  | 'symbol' // a symbol or name that does not look like one
  | 'duplicate-symbol'
  | 'numbers' // a cell that is not a finite number
  | 'prices' // a price or previous close that is not above zero
  | 'weights'; // index weights do not add up to about 100

export type ParseResult =
  | { ok: true; rows: MarketRow[] }
  /** `detail` is for the server log. It never holds text from the page beyond a checked symbol. */
  | { ok: false; check: FailedCheck; detail: string };

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();

const PLAIN_NUMBER = /^-?\d+(\.\d+)?$/;
const GROUPED_NUMBER = /^-?\d{1,3}(,\d{3})+(\.\d+)?$/;
const SYMBOL = /^[A-Z0-9]{1,12}$/;
const MAX_NAME_LENGTH = 120;

/** "1,234.50", "-0.30%" or "12" to a number. Anything else gives NaN. */
export function readNumber(text: string): number {
  const cleaned = tidy(text).replace(/%$/, '').trim();
  if (!PLAIN_NUMBER.test(cleaned) && !GROUPED_NUMBER.test(cleaned)) return Number.NaN;
  return Number(cleaned.replace(/,/g, ''));
}

const failed = (check: FailedCheck, detail: string): ParseResult => ({ ok: false, check, detail });

/** Turns the PSX page into rows, or says which check failed. Nothing is shown unless every check passes. */
export function parseKse100Html(html: string): ParseResult {
  const tables = parse(html).querySelectorAll('table');
  if (tables.length !== 1) return failed('table', `found ${tables.length} tables`);
  const table = tables[0];

  const headings = table.querySelectorAll('thead th').map((cell) => tidy(cell.text));
  const headingsMatch =
    headings.length === KSE100_HEADINGS.length && KSE100_HEADINGS.every((heading, index) => headings[index] === heading);
  if (!headingsMatch) return failed('headings', `found ${headings.length} headings that do not match`);

  const tableRows = table.querySelectorAll('tbody tr');
  if (tableRows.length < MIN_ROWS || tableRows.length > MAX_ROWS) return failed('row-count', `found ${tableRows.length} rows`);

  const rows: MarketRow[] = [];
  const seen = new Set<string>();
  for (const [index, tableRow] of tableRows.entries()) {
    const place = `row ${index + 1}`;
    const cells = tableRow.querySelectorAll('td').map((cell) => tidy(cell.text));
    if (cells.length !== KSE100_HEADINGS.length) return failed('row-shape', `${place} has ${cells.length} cells`);

    const [symbol, name, ldcp, current, change, changePercent, weight, , volume, freeFloat, marketCap] = cells;
    if (!SYMBOL.test(symbol) || name.length === 0 || name.length > MAX_NAME_LENGTH) return failed('symbol', place);
    if (seen.has(symbol)) return failed('duplicate-symbol', `${symbol} appears twice`);
    seen.add(symbol);

    const row: MarketRow = {
      symbol,
      name,
      previousClose: readNumber(ldcp),
      price: readNumber(current),
      change: readNumber(change),
      changePercent: readNumber(changePercent),
      indexWeight: readNumber(weight),
      volume: readNumber(volume),
      freeFloatMillions: readNumber(freeFloat),
      marketCapMillions: readNumber(marketCap),
      psxUrl: psxCompanyUrl(symbol),
    };
    const numbers = [row.previousClose, row.price, row.change, row.changePercent, row.indexWeight, row.volume, row.freeFloatMillions, row.marketCapMillions];
    if (!numbers.every(Number.isFinite)) return failed('numbers', `${place} (${symbol}) has a cell that is not a number`);
    if (row.indexWeight < 0 || row.volume < 0 || row.freeFloatMillions < 0 || row.marketCapMillions < 0) return failed('numbers', `${place} (${symbol}) has a negative weight, volume, free float or value`);
    if (row.price <= 0 || row.previousClose <= 0) return failed('prices', `${place} (${symbol}) has a price or previous close of zero or less`);
    rows.push(row);
  }

  const weightSum = rows.reduce((sum, row) => sum + row.indexWeight, 0);
  if (!(weightSum >= MIN_WEIGHT_SUM && weightSum <= MAX_WEIGHT_SUM)) return failed('weights', `index weights add up to ${weightSum.toFixed(2)}`);

  return { ok: true, rows };
}

/** The largest companies by index weight, largest first. Equal weights are ordered by symbol so the result is stable. */
export function topByIndexWeight(rows: MarketRow[], count: number = TOP_COUNT): MarketRow[] {
  return [...rows]
    .sort((first, second) => second.indexWeight - first.indexWeight || first.symbol.localeCompare(second.symbol))
    .slice(0, count);
}

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
/** Karachi is five hours ahead of UTC all year. */
const KARACHI_OFFSET_MS = 5 * HOUR_MS;
/** A new trading day starts at 09:47 in Karachi, soon after the market opens. */
const DAY_STARTS_MS = 9 * HOUR_MS + 47 * 60_000;

const SATURDAY = 6;
const SUNDAY = 0;

/** Steps a Saturday or Sunday back to the Friday before it. `shifted` is read with the UTC getters. */
function backToWeekday(shifted: Date): Date {
  const weekday = shifted.getUTCDay();
  if (weekday === SATURDAY) return new Date(shifted.getTime() - DAY_MS);
  if (weekday === SUNDAY) return new Date(shifted.getTime() - 2 * DAY_MS);
  return shifted;
}

/**
 * The Karachi trading day a moment belongs to, as yyyy-mm-dd. One reading of PSX is kept per key.
 * The day changes at 09:47 Karachi time, Monday to Friday. Before 09:47 the key is still the trading day before,
 * and Saturday and Sunday belong to Friday. Public holidays are not known here: they get their own key.
 */
export function tradingDayKey(moment: Date): string {
  const shifted = new Date(moment.getTime() + KARACHI_OFFSET_MS - DAY_STARTS_MS);
  return backToWeekday(shifted).toISOString().slice(0, 10);
}

/** The trading days before the given key, newest first. */
export function earlierTradingDays(dayKey: string, count: number): string[] {
  const days: string[] = [];
  let day = new Date(`${dayKey}T00:00:00Z`);
  if (Number.isNaN(day.getTime())) return days;
  while (days.length < count) {
    day = backToWeekday(new Date(day.getTime() - DAY_MS));
    days.push(day.toISOString().slice(0, 10));
  }
  return days;
}

const karachiParts = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Karachi',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** "31 Dec 2026, 10:02 PKT": a moment in Karachi time, for people. */
export function formatReadAt(moment: Date): string {
  const parts = new Map(karachiParts.formatToParts(moment).map((part) => [part.type, part.value]));
  return `${parts.get('day')} ${parts.get('month')} ${parts.get('year')}, ${parts.get('hour')}:${parts.get('minute')} PKT`;
}
