import type { Metadata } from 'next';
import { DashboardHome } from '@/components/app/dashboard-home';
import { loadHomeData } from '@/components/app/home-data';

export const metadata: Metadata = { title: 'Home' };

/** Market and research are read on the server from the saved files. The account's plan and lists come from the API. */
export default async function DashboardPage() {
  const { snapshot, articles } = await loadHomeData();
  return <DashboardHome snapshot={snapshot} articles={articles}/>;
}
