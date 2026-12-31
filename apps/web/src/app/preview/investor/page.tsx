import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { access } from '@ns-afia/plan-rules';
import { loadHomeData, previewPages, sampleCompanies } from '@/components/app/home-data';
import { CustomerHome } from '@/components/app/homes';
import { previewHref, samplePerson } from '@/components/app/preview-links';
import { WatchlistCard } from '@/components/app/watchlist-card';
import { planEntitlements } from '@/lib/entitlements';

export const metadata: Metadata = { title: 'Investor home', robots: { index: false, follow: false } };

/** The Investor home with a sample person. Market and research are the real saved data; the person is an example. A watchlist is shown only once that feature is built. */
export default async function Preview() {
  if (process.env.VERCEL_ENV === 'production') notFound();
  const person = samplePerson('investor');
  const entitlements = planEntitlements(person.plan);
  const { snapshot, articles } = await loadHomeData();
  const pages = previewPages();
  const companies = sampleCompanies(snapshot, 4);
  const watchlist = entitlements.features.watchlist;
  return <CustomerHome user={person} entitlements={entitlements} snapshot={snapshot} articles={articles}
    hrefFor={href => previewHref('investor', pages, href)}
    watchlist={<WatchlistCard state={watchlist.status === 'Planned' ? 'planned' : 'ready'} items={companies} used={companies.length} limit={access('PRO', 'watchlist').limit}
      unit={watchlist.unit ?? 'companies'} status={watchlist.status} planName={person.planName}/>}/>;
}
