import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { loadHomeData, previewPages } from '@/components/app/home-data';
import { AdminHome } from '@/components/app/homes';
import { previewHref } from '@/components/app/preview-links';
import { SAMPLE_ACCOUNTS, SAMPLE_INQUIRIES } from '@/components/app-pages/sample-data';
import type { AdminOverview } from '@/lib/app-api';

export const metadata: Metadata = { title: 'Admin home', robots: { index: false, follow: false } };

/** A fixed day the sample counts are made for, so "7 days" and "30 days" do not move. */
const AS_OF = Date.parse('2026-12-31T00:00:00.000Z');
const DAY = 24 * 60 * 60 * 1000;
const count = <T,>(rows: T[], test: (row: T) => boolean) => rows.filter(test).length;
const since = (days: number) => (row: { createdAt?: string }) => Boolean(row.createdAt) && Date.parse(row.createdAt as string) >= AS_OF - days * DAY;

/** Sample counts, counted from the same sample people and messages that the Users and Inquiries previews list. */
const SAMPLE_OVERVIEW: AdminOverview = {
  totalUsers: SAMPLE_ACCOUNTS.length,
  usersByPlan: {
    FREE: count(SAMPLE_ACCOUNTS, row => row.tier === 'FREE'),
    PRO: count(SAMPLE_ACCOUNTS, row => row.tier === 'PRO'),
    INSTITUTIONAL: count(SAMPLE_ACCOUNTS, row => row.tier === 'INSTITUTIONAL'),
  },
  usersByRole: {
    USER: count(SAMPLE_ACCOUNTS, row => row.role === 'USER'),
    ADMIN: count(SAMPLE_ACCOUNTS, row => row.role === 'ADMIN'),
    SUPERADMIN: count(SAMPLE_ACCOUNTS, row => row.role === 'SUPERADMIN'),
  },
  newSignups7d: count(SAMPLE_ACCOUNTS, since(7)),
  newSignups30d: count(SAMPLE_ACCOUNTS, since(30)),
  inquiriesTotal: SAMPLE_INQUIRIES.length,
  inquiries30d: count(SAMPLE_INQUIRIES, since(30)),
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
