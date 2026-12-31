/*
 * Finds one company in the saved reading. Pure functions: no network and no clock.
 * A company has a page when it is in the reading, or in the list of names shown when there is no reading.
 */
import { fallbackNames } from './fallback-names';
import type { MarketName, MarketRow, MarketSnapshot } from './types';

/** A PSX symbol as it may appear in an address: letters and digits only, 12 at most. */
const SYMBOL_IN_ADDRESS = /^[A-Za-z0-9]{1,12}$/;

export type CompanyView =
  /** The company is in the reading: every figure PSX gave for it. */
  | { kind: 'figures'; row: MarketRow; readAtLabel: string; stale: boolean }
  /** A reading exists, but this company is not among the companies it keeps. Name only. */
  | { kind: 'not-in-reading'; company: MarketName; readAtLabel: string }
  /** No checked reading exists. Name only. */
  | { kind: 'no-reading'; company: MarketName; reason: string };

/** What can be shown for a symbol, or null when the symbol has no page. The match ignores letter case. */
export function findCompany(snapshot: MarketSnapshot, symbolInAddress: string): CompanyView | null {
  if (!SYMBOL_IN_ADDRESS.test(symbolInAddress)) return null;
  const symbol = symbolInAddress.toUpperCase();
  const named = fallbackNames.find((company) => company.symbol === symbol);

  if (snapshot.status === 'ok') {
    const row = snapshot.rows.find((candidate) => candidate.symbol === symbol);
    if (row) return { kind: 'figures', row, readAtLabel: snapshot.readAtLabel, stale: snapshot.stale };
    return named ? { kind: 'not-in-reading', company: named, readAtLabel: snapshot.readAtLabel } : null;
  }
  const listed = snapshot.names.find((company) => company.symbol === symbol) ?? named;
  return listed ? { kind: 'no-reading', company: listed, reason: snapshot.reason } : null;
}

/** Every symbol that has a company page now: the reading first, then the remaining fallback names. */
export function companySymbols(snapshot: MarketSnapshot): string[] {
  const inReading = snapshot.status === 'ok' ? snapshot.rows.map((row) => row.symbol) : snapshot.names.map((company) => company.symbol);
  return [...new Set([...inReading, ...fallbackNames.map((company) => company.symbol)])];
}
