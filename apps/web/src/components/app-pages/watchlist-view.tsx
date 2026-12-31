'use client';

import Link from 'next/link';
import { useId, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { Button, Card, DataTable, EmptyState, ErrorState, Field, LoadingBlock, LockedState, PageHeader, StatusPill, TextInput } from '@/components/app/kit';
import { changeClass, formatChange, formatRupees, watchReading } from '@/components/app/watchlist-card';
import { useAuth } from '@/context/AuthContext';
import { SYMBOL_PATTERN, isRefused, useAddToWatchlist, useRemoveFromWatchlist, useWatchlist, watchlistProblem } from '@/lib/app-api';
import { useEntitlements } from '@/lib/entitlements';
import { companyPath } from '@/lib/market/paths';
import type { MarketSnapshot } from '@/lib/market/types';
import { Notice } from './notice';
import './app-pages.css';

type Message = { tone: 'info' | 'done'; text: string } | null;

/**
 * /watchlist: the signed-in person's companies, with the plan's limit in view.
 * The list and the limit come from the API, which also refuses a company past the limit.
 * Prices come only from the saved PSX reading the server passed in: the browser never asks PSX.
 */
export function WatchlistView({ snapshot }: { snapshot: MarketSnapshot | null }) {
  const { user } = useAuth();
  // `confirmed` is false until the API has named the plan. Until then no plan name is shown, so a paid plan never reads "Free" for a moment.
  const { entitlements, confirmed } = useEntitlements(!!user);
  const feature = entitlements.features.watchlist;
  const list = useWatchlist(!!user);
  const add = useAddToWatchlist();
  const remove = useRemoveFromWatchlist();
  const [symbol, setSymbol] = useState('');
  const [message, setMessage] = useState<Message>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const hintId = useId();

  const reading = watchReading(snapshot);
  const items = list.data?.items ?? [];
  const used = list.data?.used ?? 0;
  const limit = list.data ? list.data.limit : feature.limit;
  const unit = feature.unit ?? 'companies';
  const full = limit !== null && used >= limit;
  const busy = add.isPending || remove.isPending;

  function submit(event: FormEvent) {
    event.preventDefault();
    const wanted = symbol.trim().toUpperCase();
    setMessage(null);
    if (!SYMBOL_PATTERN.test(wanted)) { setProblem('Use the PSX symbol: 1 to 12 letters or digits, with no spaces.'); return; }
    if (items.some(item => item.symbol === wanted)) { setProblem(`${wanted} is already on your watchlist.`); return; }
    setProblem(null);
    add.mutate(wanted, {
      onSuccess: () => { setSymbol(''); setMessage({ tone: 'done', text: `${wanted} was added to your watchlist.` }); },
      onError: error => setProblem(watchlistProblem(error)),
    });
  }
  function take(wanted: string) {
    setMessage(null); setProblem(null);
    remove.mutate(wanted, {
      onSuccess: () => setMessage({ tone: 'done', text: `${wanted} was removed from your watchlist.` }),
      onError: error => setMessage({ tone: 'info', text: watchlistProblem(error) }),
    });
  }

  const header = <PageHeader title="Watchlist" eyebrow={<StatusPill status={feature.status}/>}
    description="Companies you want to keep an eye on, with the price from the day’s PSX reading. Only you can see this list."/>;

  if (!user || list.isPending) return <div className="app-stack">{header}<Card><LoadingBlock label="Loading your watchlist"/></Card></div>;
  if (isRefused(list.error)) return <div className="app-stack">{header}<Card><LockedState featureName="Watchlist"/></Card></div>;
  if (list.isError) return <div className="app-stack">{header}<Card><ErrorState title="Your watchlist could not be loaded" onRetry={() => { void list.refetch(); }}/></Card></div>;

  const source = snapshot && <a href={snapshot.sourceUrl} target="_blank" rel="noopener noreferrer">PSX</a>;

  return <div className="app-stack">
    {header}
    <Card title="Add a company" description={`Your plan keeps up to ${limit ?? 'any number of'} ${unit}.`}>
      <div className="app-meter" data-part="limit">
        <span><strong>{used}{limit !== null && ` of ${limit}`}</strong> {unit} {confirmed && <span className="app-muted">on the {entitlements.planName} plan</span>}</span>
        {limit !== null && <span className="app-meter-track" aria-hidden="true"><span className="app-meter-fill" style={{ width: `${Math.min(100, Math.round((used / Math.max(1, limit)) * 100))}%` }}/></span>}
      </div>
      {feature.allowed
        ? <>
          {/* The hint and the refusal sit under the row, so the button stays level with the box. */}
          <form className="app-inline-form" style={{ maxWidth: 520 }} onSubmit={submit} noValidate>
            <Field label="PSX symbol">
              <TextInput name="symbol" value={symbol} onChange={event => { setSymbol(event.target.value); setProblem(null); }} maxLength={12} autoComplete="off" autoCapitalize="characters" spellCheck={false}
                disabled={full || busy} aria-describedby={hintId} aria-invalid={problem ? true : undefined}/>
            </Field>
            <Button type="submit" variant="primary" disabled={full || busy || !symbol.trim()}>{add.isPending ? 'Adding' : 'Add'}</Button>
          </form>
          <div id={hintId} style={{ display: 'grid', gap: 4, marginTop: 6 }}>
            <span className="app-field-hint">{full ? 'Your list is full. Remove a company to add another.' : 'Use the letters PSX uses for the company, for example the symbol shown in the market table.'}</span>
            {problem && <span className="app-field-error" role="alert">{problem}</span>}
          </div>
        </>
        : <LockedState featureName="Adding companies" text="Your list stays readable, and you can remove companies from it."/>}
      {message && <div className="ap-gap-above"><Notice tone={message.tone}>{message.text}</Notice></div>}
    </Card>

    <Card flush title="Your companies" description={reading ? `Price and change against the day before, as PSX gave them.${reading.stale ? ' The newest reading failed, so the last good one is shown.' : ''}` : undefined}>
      {items.length === 0
        ? <EmptyState title="No companies yet" text="Add a PSX symbol above to keep it here."/>
        : <>
          {!reading && <div className="ap-pad"><ErrorState title="Prices are not available right now" text="PSX could not be read and no earlier checked reading is saved. Your companies are listed without prices."/></div>}
          <DataTable caption="Companies on your watchlist" hideCaption fit
            note={reading
              ? <>Source: {source}, read on {reading.readAtLabel}. Prices in rupees. This is one reading for the day, not a running feed. It covers the largest companies in the KSE-100 index, so a company outside it shows no price.</>
              : snapshot ? <>Source for prices, when a reading exists: {source}.</> : undefined}>
            <thead><tr>
              <th scope="col">Company</th>
              <th scope="col" className="app-num">Price</th>
              <th scope="col" className="app-num">Change</th>
              <th scope="col"><span className="app-visually-hidden">Remove</span></th>
            </tr></thead>
            <tbody>{items.map(item => {
              const quote = reading?.quotes[item.symbol];
              return <tr key={item.symbol} data-symbol={item.symbol}>
                <th scope="row"><span className="app-symbol">
                  {quote ? <Link className="app-link" href={companyPath(item.symbol)}><strong>{item.symbol}</strong></Link> : <strong>{item.symbol}</strong>}
                  {quote && <span>{quote.name}</span>}
                </span></th>
                {quote
                  ? <>
                    <td className="app-num">{formatRupees(quote.price)}</td>
                    <td className={`app-num ${changeClass(quote.change)}`}>{formatChange(quote.change)}<span className="app-list-sub">{formatChange(quote.changePercent)}%</span></td>
                  </>
                  : <td colSpan={2} className="app-muted" style={{ textAlign: 'end' }}>{reading ? 'Not in the saved reading' : 'No price'}</td>}
                <td style={{ width: 1, paddingBlock: 2 }}>
                  <button type="button" className="app-icon-button" aria-label={`Remove ${item.symbol}`} disabled={busy} onClick={() => take(item.symbol)}><X size={18} aria-hidden="true"/></button>
                </td>
              </tr>;
            })}</tbody>
          </DataTable>
        </>}
    </Card>
  </div>;
}
