'use client';

import { useState } from 'react';
import { PageHeader } from '@/components/app/kit';
import { useAuth } from '@/context/AuthContext';
import { useGeminiPing, useLatencyLogs, useScraperLogs, useSystemHealth } from '@/hooks/useApi';
import { apiErrorStatus } from '@/lib/api';
import { SystemStatus, type LogBlock } from './system-status';

function block<T>(query: { isPending: boolean; isError: boolean; error: unknown; data?: T[] }, allowed: boolean): LogBlock<T> {
  if (!allowed || apiErrorStatus(query.error) === 403) return { state: 'forbidden' };
  if (query.isError) return { state: 'error' };
  if (query.isPending) return { state: 'loading' };
  return { state: 'ready', rows: query.data ?? [] };
}

/** /admin/system: reads the checks and records from the API and hands them to the screen. */
export function SystemAdmin() {
  const { user, isAdmin } = useAuth();
  const superAdmin = user?.role === 'SUPERADMIN';
  const health = useSystemHealth();
  const [askedAi, setAskedAi] = useState(false);
  const ai = useGeminiPing(askedAi);
  const importRuns = useScraperLogs(superAdmin);
  const requests = useLatencyLogs(isAdmin);

  return <div className="app-stack">
    <PageHeader eyebrow="Administration" title="System" description="Whether each service answered its last check, and the latest records. A check that did not run says so."/>
    <SystemStatus
      health={health.isError ? null : health.data ?? null}
      healthState={health.isError ? 'error' : health.data ? 'ready' : 'loading'}
      onRetry={() => { void health.refetch(); }}
      aiCheck={{ state: !askedAi ? 'idle' : ai.isFetching ? 'loading' : ai.isError ? 'error' : ai.data ? 'done' : 'idle', result: ai.data }}
      onCheckAi={() => { if (askedAi) void ai.refetch(); else setAskedAi(true); }}
      importRuns={block(importRuns, superAdmin)} requests={block(requests, isAdmin)}/>
  </div>;
}
