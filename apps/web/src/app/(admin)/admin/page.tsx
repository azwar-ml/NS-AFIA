import type { Metadata } from 'next';
import { AdminOverviewHome } from '@/components/app/admin-overview-home';
import { loadHomeData } from '@/components/app/home-data';

// Rendered on request for the signed-in person. The build makes no PSX reading for these pages.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Admin overview' };

export default async function AdminPage() {
  const { snapshot, articles } = await loadHomeData();
  return <AdminOverviewHome snapshot={snapshot} articles={articles}/>;
}
