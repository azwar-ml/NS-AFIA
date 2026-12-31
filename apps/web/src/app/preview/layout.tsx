import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { lastPriceUpdate, previewPages } from '@/components/app/home-data';
import { PreviewShell } from '@/components/app/preview-shell';

export const metadata: Metadata = { title: { default: 'Preview', template: '%s | NS-AFIA preview' }, robots: { index: false, follow: false } };

// Rendered on request, so the build makes no PSX reading for these pages: the homepage makes the one reading of the day.
export const dynamic = 'force-dynamic';

/** The real app shell with sample people. Not for the public site: it answers 404 in production. */
export default async function PreviewLayout({ children }: { children: React.ReactNode }) {
  if (process.env.VERCEL_ENV === 'production') notFound();
  return <PreviewShell lastPriceUpdate={await lastPriceUpdate()} pages={previewPages()}>{children}</PreviewShell>;
}
