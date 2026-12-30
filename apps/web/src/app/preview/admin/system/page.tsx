import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/app/kit';
import { SAMPLE_API_LOGS, SAMPLE_HEALTH, SAMPLE_SCRAPER_LOGS } from '@/components/app-pages/sample-data';
import { SystemStatus } from '@/components/app-pages/system-status';

export const metadata: Metadata = { title: 'System', robots: { index: false, follow: false } };

/** The admin system screen with sample checks and records. The app frame comes from preview/layout.tsx. Not served in production. */
export default function PreviewAdminSystemPage() {
  if (process.env.VERCEL_ENV === 'production') notFound();
  return <div className="app-stack">
    <PageHeader eyebrow="Administration" title="System" description="Whether each service answered its last check, and the latest records. A check that did not run says so."/>
    <SystemStatus health={SAMPLE_HEALTH} healthState="ready"
      importRuns={{ state: 'ready', rows: SAMPLE_SCRAPER_LOGS }} requests={{ state: 'ready', rows: SAMPLE_API_LOGS }}/>
  </div>;
}
