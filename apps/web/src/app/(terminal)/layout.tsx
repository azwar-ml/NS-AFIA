import { AppProviders } from '@/components/app-providers';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { lastPriceUpdate } from '@/components/app/home-data';
import { SignedInShell } from '@/components/app/signed-in-shell';

// Rendered on request for the signed-in person. The build makes no PSX reading for these pages.
export const dynamic = 'force-dynamic';

export const metadata = { robots: { index: false, follow: false } };

/** The signed-in app: one shell in the site's colours. The API decides what the account may see. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const priceLabel = await lastPriceUpdate();
  return <AppProviders><ProtectedRoute>
    <SignedInShell lastPriceUpdate={priceLabel}>{children}</SignedInShell>
  </ProtectedRoute></AppProviders>;
}
