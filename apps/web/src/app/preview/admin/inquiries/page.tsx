import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/app/kit';
import { InquiriesList } from '@/components/app-pages/inquiries-list';
import { SAMPLE_INQUIRIES } from '@/components/app-pages/sample-data';

export const metadata: Metadata = { title: 'Inquiries', robots: { index: false, follow: false } };

/** The admin inquiries screen with invented messages. The app frame comes from preview/layout.tsx. Not served in production. */
export default function PreviewAdminInquiriesPage() {
  if (process.env.VERCEL_ENV === 'production') notFound();
  return <div className="app-stack">
    <PageHeader eyebrow="Administration" title="Inquiries" description="Messages people sent through the contact form, newest first."/>
    <InquiriesList inquiries={SAMPLE_INQUIRIES} status="ready"/>
  </div>;
}
