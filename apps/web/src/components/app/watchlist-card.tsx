'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { X } from 'lucide-react';
import type { FeatureStatus } from '@ns-afia/plan-rules';
import { isRefused, useAddToWatchlist, useRemoveFromWatchlist, useWatchlist, watchlistProblem } from '@/lib/app-api';
import type { Entitlements } from '@/lib/entitlements';
import { Button, Card, EmptyState, ErrorState, Field, LoadingBlock, LockedState, PlannedState, StatusPill, TextInput } from './kit';

export interface WatchlistCardProps {
  state: 'loading' | 'error' | 'locked' | 'planned' | 'ready';
  items: { symbol: string; name?: string }[];
  used: number;
  /** From the API or, in a preview, from the shared plan rules. Null means no stated limit. */
  limit: number | null;
  unit: string;
  status: FeatureStatus;
  planName: string;
  /** Left out in a preview: the list is then read-only. */
  onAdd?: (symbol: string) => void;
  onRemove?: (symbol: string) => void;
  onRetry?: () => void;
  busy?: boolean;
  problem?: string | null;
}

/** A small watchlist with its limit in view, for example "2 of 5 companies". */
export function WatchlistCard({ state, items, used, limit, unit, status, planName, onAdd, onRemove, onRetry, busy, problem }: WatchlistCardProps) {
  const [symbol, setSymbol] = useState('');
  const full = limit !== null && used >= limit;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!symbol.trim() || !onAdd) return;
    onAdd(symbol);
    setSymbol('');
  };
  return <Card title={<>Watchlist {status !== 'Available' && <StatusPill status={status}/>}</>} description="Companies you want to keep an eye on.">
    {state === 'loading' ? <LoadingBlock label="Loading your watchlist"/>
      : state === 'locked' ? <LockedState featureName="Watchlist"/>
      : state === 'planned' ? <PlannedState title="Watchlist" text="Saving a watchlist is not switched on yet. Nothing is shown here until it works."/>
      : state === 'error' ? <ErrorState title="Your watchlist could not be loaded" onRetry={onRetry}/>
      : <>
        <div className="app-meter">
          <span><strong>{used}{limit !== null && ` of ${limit}`}</strong> {unit} <span className="app-muted">on the {planName} plan</span></span>
          {limit !== null && <span className="app-meter-track" aria-hidden="true"><span className="app-meter-fill" style={{ width: `${Math.min(100, Math.round((used / Math.max(1, limit)) * 100))}%` }}/></span>}
        </div>
        {items.length === 0
          ? <EmptyState title="No companies yet" text={onAdd ? 'Add a PSX symbol to keep it here.' : undefined}/>
          : <ul className="app-list">{items.map(item => <li key={item.symbol}>
            <span><strong>{item.symbol}</strong>{item.name && <span className="app-list-sub">{item.name}</span>}</span>
            {onRemove && <button type="button" className="app-icon-button" aria-label={`Remove ${item.symbol}`} disabled={busy} onClick={() => onRemove(item.symbol)}><X size={18} aria-hidden="true"/></button>}
          </li>)}</ul>}
        {onAdd && <form className="app-inline-form" onSubmit={submit}>
          <Field label="PSX symbol" hint={full ? 'Your list is full. Remove a company to add another.' : undefined} error={problem ?? undefined}>
            <TextInput value={symbol} onChange={event => setSymbol(event.target.value)} maxLength={12} autoComplete="off" autoCapitalize="characters" disabled={full || busy}/>
          </Field>
          <Button type="submit" variant="secondary" disabled={full || busy || !symbol.trim()}>Add</Button>
        </form>}
      </>}
  </Card>;
}

/** The real watchlist: reads and changes it through the API, which also enforces the limit. */
export function LiveWatchlist({ entitlements, waiting }: { entitlements: Entitlements; waiting?: boolean }) {
  const feature = entitlements.features.watchlist;
  const list = useWatchlist(!waiting && feature.allowed);
  const add = useAddToWatchlist();
  const remove = useRemoveFromWatchlist();
  const failed = add.error ?? remove.error;
  const state: WatchlistCardProps['state'] = waiting || (feature.allowed && list.isPending) ? 'loading'
    : !feature.allowed || isRefused(list.error) ? 'locked'
    : list.isError ? (feature.status === 'Planned' ? 'planned' : 'error')
    : 'ready';
  return <WatchlistCard state={state} status={feature.status} planName={entitlements.planName} unit={feature.unit ?? 'companies'}
    items={list.data?.items ?? []} used={list.data?.used ?? 0} limit={list.data?.limit ?? feature.limit}
    onAdd={symbol => { remove.reset(); add.mutate(symbol); }} onRemove={symbol => { add.reset(); remove.mutate(symbol); }}
    onRetry={() => { void list.refetch(); }} busy={add.isPending || remove.isPending} problem={failed ? watchlistProblem(failed) : null}/>;
}
