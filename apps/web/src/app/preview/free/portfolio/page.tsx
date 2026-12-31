import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PortfolioView } from '@/components/app-pages/portfolio-view';

export const metadata: Metadata = { title: 'Portfolio', robots: { index: false, follow: false } };

/** The portfolio page as a person on this plan sees it. The app frame comes from preview/layout.tsx. Not served in production. */
export default function PreviewPortfolioPage() {
  if (process.env.VERCEL_ENV === 'production') notFound();
  return <PortfolioView plan="FREE"/>;
}
