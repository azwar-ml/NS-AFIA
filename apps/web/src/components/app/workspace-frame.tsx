'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { SignedInShell } from './signed-in-shell';

/** Onboarding is a page of its own. Every other workspace page sits in the app shell. */
export function WorkspaceFrame({ lastPriceUpdate, children }: { lastPriceUpdate: string | null; children: ReactNode }) {
  if (usePathname().startsWith('/onboarding')) return <>{children}</>;
  return <ProtectedRoute><SignedInShell lastPriceUpdate={lastPriceUpdate}>{children}</SignedInShell></ProtectedRoute>;
}
