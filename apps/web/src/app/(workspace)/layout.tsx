import { AppProviders } from '@/components/app-providers';
import { lastPriceUpdate } from '@/components/app/home-data';
import { WorkspaceFrame } from '@/components/app/workspace-frame';

// Rendered on request for the signed-in person. The build makes no PSX reading for these pages.
export const dynamic = 'force-dynamic';

export const metadata = { robots: { index: false, follow: false } };

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return <AppProviders><WorkspaceFrame lastPriceUpdate={await lastPriceUpdate()}>{children}</WorkspaceFrame></AppProviders>;
}
