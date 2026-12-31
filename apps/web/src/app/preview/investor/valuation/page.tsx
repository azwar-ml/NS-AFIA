import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ValuationTool } from '@/components/app-pages/valuation-tool';

export const metadata: Metadata = { title: 'Valuation tool', robots: { index: false, follow: false } };

/** The valuation tool as a person on this plan sees it. The app frame comes from preview/layout.tsx. Not served in production. */
export default function PreviewValuationPage() {
  if (process.env.VERCEL_ENV === 'production') notFound();
  return <ValuationTool/>;
}
