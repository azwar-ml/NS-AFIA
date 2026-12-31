'use client';

import { isRefused, useAdminOverview } from '@/lib/app-api';
import type { MarketSnapshot } from '@/lib/market/types';
import type { ResearchArticleMeta } from '@/lib/research/types';
import { AdminHome } from './homes';

/** /admin: real counts from GET /api/admin/overview. The API decides who may read them. */
export function AdminOverviewHome({ snapshot, articles }: { snapshot: MarketSnapshot | null; articles: ResearchArticleMeta[] | null }) {
  const overview = useAdminOverview();
  const state = overview.isPending ? 'loading' : overview.isSuccess ? 'ready' : isRefused(overview.error) ? 'refused' : 'error';
  // A refusal is still an answer: only silence counts as "not answering".
  const apiStatus = overview.isPending ? 'checking' : overview.isSuccess || isRefused(overview.error) ? 'ok' : 'down';
  return <AdminHome snapshot={snapshot} articles={articles} apiStatus={apiStatus}
    overview={{ state, data: overview.data, onRetry: () => { void overview.refetch(); } }}/>;
}
