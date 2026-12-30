import type { ReactNode } from 'react';
import { QueryProvider } from '@/lib/query-provider';
import { AuthProvider } from '@/context/AuthContext';

/** For areas that need the visitor's session. Public pages leave it out, so they never call the API to load. */
export function AppProviders({ children }: { children: ReactNode }) {
  return <QueryProvider><AuthProvider>{children}</AuthProvider></QueryProvider>;
}
