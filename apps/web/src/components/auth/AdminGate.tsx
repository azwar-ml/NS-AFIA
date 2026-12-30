'use client';

import { useAuth } from '@/context/AuthContext';
import { ErrorState } from '@/components/app/kit';

/** Hides admin pages from other accounts. The API refuses their requests whatever this shows. */
export function AdminGate({ children }: { children: React.ReactNode }) {
  const { isAdmin } = useAuth();
  return isAdmin ? children : <ErrorState title="This area is for administrators" text="Your account does not have administrator access."/>;
}
