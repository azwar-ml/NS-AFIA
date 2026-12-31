import 'server-only';
import { getMarketSnapshot } from '@/lib/market';
import type { MarketSnapshot } from '@/lib/market/types';
import { getAllArticles } from '@/lib/research';
import type { ResearchArticleMeta } from '@/lib/research/types';

/** The saved PSX reading, or null when even the fallback failed. Prices never come from the local database. */
export async function loadSnapshot(): Promise<MarketSnapshot | null> {
  try { return await getMarketSnapshot(); } catch { return null; }
}

/** For the shell's top bar: "31 Dec 2026, 10:02 PKT", or null when no checked prices are saved. */
export async function lastPriceUpdate(): Promise<string | null> {
  const snapshot = await loadSnapshot();
  return snapshot?.status === 'ok' ? snapshot.readAtLabel : null;
}

/** Published research, newest first, or null when the library failed. */
export function loadArticles(): ResearchArticleMeta[] | null {
  try { return getAllArticles(); } catch { return null; }
}

export async function loadHomeData() {
  return { snapshot: await loadSnapshot(), articles: loadArticles() };
}

/** Company names for a sample watchlist, taken from the saved reading so no company is invented. */
export function sampleCompanies(snapshot: MarketSnapshot | null, count: number) {
  const source = snapshot?.status === 'ok' ? snapshot.rows : snapshot?.names ?? [];
  return source.slice(0, count).map(company => ({ symbol: company.symbol, name: company.name }));
}

/**
 * The preview pages that exist, as site paths. A link to any other app page shows as plain text inside a preview.
 * Keep this list in step with src/app/preview: previews.spec.ts opens every address in it.
 */
export const PREVIEW_PAGES = [
  '/preview/free', '/preview/free/portfolio', '/preview/free/valuation',
  '/preview/investor', '/preview/investor/portfolio', '/preview/investor/valuation',
  '/preview/admin', '/preview/admin/users', '/preview/admin/inquiries', '/preview/admin/system',
];

export function previewPages(): string[] {
  return PREVIEW_PAGES;
}
