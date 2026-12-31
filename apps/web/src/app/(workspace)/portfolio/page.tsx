import type { Metadata } from 'next';
import { PortfolioForUser } from '@/components/app-pages/portfolio-for-user';

export const metadata: Metadata = { title: 'Portfolio' };

/**
 * /portfolio. It used to send everyone to the dashboard. It now says honestly what the feature is and whether the
 * person's plan includes it. The signed-in frame comes from the (workspace) layout.
 */
export default function PortfolioPage() {
  return <PortfolioForUser/>;
}
