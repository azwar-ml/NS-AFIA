import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { loadHomeData, previewPages } from '@/components/app/home-data';
import { AdminHome } from '@/components/app/homes';
import { previewHref } from '@/components/app/preview-links';
import type { AdminOverview } from '@/lib/app-api';

export const metadata: Metadata = { title: 'Admin home', robots: { index: false, follow: false } };

/** Sample counts, labelled by the bar across the top. They describe no real account. */
const SAMPLE_OVERVIEW: AdminOverview = {
  totalUsers: 128,
  usersByPlan: { FREE: 96, PRO: 27, INSTITUTIONAL: 5 },
  usersByRole: { USER: 125, ADMIN: 2, SUPERADMIN: 1 },
  newSignups7d: 9,
  newSignups30d: 31,
  inquiriesTotal: 14,
  inquiries30d: 6,
  generatedAt: '',
};

/** The admin home with sample counts. Prices and research are the real saved data. */
export default async function Preview() {
  if (process.env.VERCEL_ENV === 'production') notFound();
  const { snapshot, articles } = await loadHomeData();
  const pages = previewPages();
  return <AdminHome overview={{ state: 'ready', data: SAMPLE_OVERVIEW }} snapshot={snapshot} articles={articles} apiStatus="sample"
    hrefFor={href => previewHref('admin', pages, href)}/>;
}
