import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CompanyView } from '@/components/market/company-view';
import { getMarketSnapshot } from '@/lib/market';
import { companySymbols, findCompany } from '@/lib/market/company';
import { companyPath } from '@/lib/market/paths';
import { getAllArticles } from '@/lib/research';
import '@/styles/company.css';

type Props = { params: Promise<{ symbol: string }> };

// Rebuilt as often as the homepage. Every company page reuses the one PSX reading saved for the trading day:
// getMarketSnapshot() answers from that saved reading, so these pages never ask PSX again.
export const revalidate = 900;

/** The companies in the reading, and the names shown when there is no reading. A company that enters the table later is built on its first visit. */
export async function generateStaticParams() {
  return companySymbols(await getMarketSnapshot()).map((symbol) => ({ symbol }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const view = findCompany(await getMarketSnapshot(), (await params).symbol);
  if (!view) return { title: 'Company not found', robots: { index: false } };
  const { symbol, name } = view.kind === 'figures' ? view.row : view.company;
  const title = `${name} (${symbol})`;
  const description =
    view.kind === 'figures'
      ? `${name} (${symbol}): price, change, index weight, volume, free float and free-float market value from the daily PSX reading, with NS-AFIA research on the company.`
      : `${name} (${symbol}): NS-AFIA research on the company and its page on PSX.`;
  return {
    title,
    description,
    alternates: { canonical: companyPath(symbol) },
    ...(process.env.NEXT_PUBLIC_SITE_URL && { openGraph: { title, description, url: companyPath(symbol), images: ['/images/psx-research.webp'] } }),
  };
}

export default async function CompanyPage({ params }: Props) {
  const snapshot = await getMarketSnapshot();
  const view = findCompany(snapshot, (await params).symbol);
  // A symbol outside the reading and the fallback names has no page: not-found.tsx beside this file answers.
  if (!view) notFound();

  const symbol = view.kind === 'figures' ? view.row.symbol : view.company.symbol;
  const articles = getAllArticles().filter((article) => article.tickers.some((ticker) => ticker.toUpperCase() === symbol));
  return <CompanyView view={view} sourceUrl={snapshot.sourceUrl} articles={articles} />;
}
