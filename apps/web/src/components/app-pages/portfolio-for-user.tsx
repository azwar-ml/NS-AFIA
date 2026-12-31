'use client';

import { LoadingBlock } from '@/components/app/kit';
import { useAuth } from '@/context/AuthContext';
import { PortfolioView } from './portfolio-view';

/** The portfolio page for whoever is signed in. */
export function PortfolioForUser() {
  const { user } = useAuth();
  return user ? <PortfolioView plan={user.tier}/> : <LoadingBlock label="Loading your plan"/>;
}
