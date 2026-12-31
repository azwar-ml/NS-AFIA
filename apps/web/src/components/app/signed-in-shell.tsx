'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useEntitlements } from '@/lib/entitlements';
import { AppShell } from './shell';

/** The shell for a signed-in person. Name and role come from the session, the plan from the entitlements the API states. */
export function SignedInShell({ lastPriceUpdate, children }: { lastPriceUpdate: string | null; children: ReactNode }) {
  const { user, logout } = useAuth();
  const { entitlements } = useEntitlements(!!user);
  const pathname = usePathname();
  if (!user) return null;
  const name = user.name?.trim() || user.email.split('@')[0] || 'Account';
  return <AppShell variant={pathname === '/admin' || pathname.startsWith('/admin/') ? 'admin' : 'customer'} lastPriceUpdate={lastPriceUpdate}
    user={{ name, email: user.email, role: user.role, plan: entitlements.plan, planName: entitlements.planName }}
    onSignOut={() => { void logout(); }}>{children}</AppShell>;
}
