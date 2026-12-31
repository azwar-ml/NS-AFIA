'use client';

import { useAuth } from '@/context/AuthContext';
import { useEntitlements } from '@/lib/entitlements';
import type { MarketSnapshot } from '@/lib/market/types';
import type { ResearchArticleMeta } from '@/lib/research/types';
import { CustomerHome } from './homes';
import { ErrorState } from './kit';
import { LiveWatchlist } from './watchlist-card';

/** /dashboard: the Free or the paid home, chosen from what the API says the account may use. */
export function DashboardHome({ snapshot, articles }: { snapshot: MarketSnapshot | null; articles: ResearchArticleMeta[] | null }) {
  const { user } = useAuth();
  const { entitlements, isLoading, isError, refetch } = useEntitlements(!!user);
  const name = user?.name?.trim() || user?.email.split('@')[0] || '';
  return <CustomerHome user={{ name }} entitlements={entitlements} snapshot={snapshot} articles={articles}
    watchlist={<LiveWatchlist entitlements={entitlements} waiting={isLoading} snapshot={snapshot}/>}
    notice={isError && <ErrorState title="Your plan could not be confirmed" text="The account service did not answer, so this page shows what the Free plan includes." onRetry={() => { void refetch(); }}/>}/>;
}
