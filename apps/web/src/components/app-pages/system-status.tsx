'use client';

import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, CircleHelp, Loader2, XCircle } from 'lucide-react';
import { Badge, Button, Card, DataTable, EmptyState, ErrorState, LoadingBlock } from '@/components/app/kit';
import type { APILog, GeminiPingResponse, ScraperLog, SystemHealth } from '@/types/api';
import { Notice } from './notice';
import { formatDate } from './labels';
import './app-pages.css';

/** working: checked and fine. problem: checked and failing. warning: checked, partly failing. unknown: no check ran. */
export type CheckState = 'working' | 'problem' | 'warning' | 'unknown' | 'checking';
export interface Check { name: string; detail: string; state: CheckState; label: string; note?: string }

export type LogBlock<T> =
  | { state: 'loading' } | { state: 'error' } | { state: 'forbidden' } | { state: 'ready'; rows: T[] };

export interface SystemStatusProps {
  health: SystemHealth | null;
  /** 'example' is for the preview, where no service is asked: every check then says "Not checked". */
  healthState: 'loading' | 'error' | 'ready' | 'example';
  /** Marks the two record tables as examples. For the preview only. */
  exampleRecords?: boolean;
  onRetry?: () => void;
  /** The extra AI service check an admin can start by hand. */
  aiCheck?: { state: 'idle' | 'loading' | 'error' | 'done'; result?: GeminiPingResponse };
  onCheckAi?: () => void;
  importRuns: LogBlock<ScraperLog>;
  requests: LogBlock<APILog>;
}

const NOT_CHECKED = 'Not checked';
const AI_LABEL: Record<SystemHealth['gemini']['status'], [CheckState, string]> = {
  ONLINE: ['working', 'Working'],
  DEGRADED: ['warning', 'Partly failing'],
  OFFLINE: ['problem', 'Not set up'],
  NOT_CHECKED: ['unknown', NOT_CHECKED],
};

/** Turns the API's answer into rows a person can read. Anything that was not really tested says "Not checked". */
export function systemChecks(answer: SystemHealth | null, healthState: SystemStatusProps['healthState']): Check[] {
  const waiting = healthState === 'loading';
  const example = healthState === 'example';
  const health = example ? null : answer;
  const none: [CheckState, string] = waiting ? ['checking', 'Checking'] : ['unknown', NOT_CHECKED];
  const api: [CheckState, string] = example ? none : health ? ['working', 'Working'] : waiting ? ['checking', 'Checking'] : ['problem', 'No answer'];
  const database: [CheckState, string] = !health ? none : health.database === 'CONNECTED' ? ['working', 'Working'] : ['problem', 'Not connected'];
  const ai = !health ? none : AI_LABEL[health.gemini.status] ?? (['unknown', NOT_CHECKED] as [CheckState, string]);
  const feed: [CheckState, string] = !health ? none : health.services.dataEngine === 'LIVE_FEED_UNAVAILABLE' ? ['unknown', 'Not used'] : ['unknown', NOT_CHECKED];
  const rules: [CheckState, string] = !health ? none : health.services.shariah === 'LOADED' ? ['working', 'Loaded'] : ['unknown', NOT_CHECKED];
  return [
    { name: 'Application service', detail: 'Answers every request from the app', state: api[0], label: api[1], note: health || waiting || example ? undefined : 'The service did not answer, so nothing below could be checked.' },
    { name: 'Database', detail: 'Accounts, messages and stored records', state: database[0], label: database[1] },
    { name: 'AI writing service', detail: 'Google Gemini, used for research memos', state: ai[0], label: ai[1], note: health?.gemini.message },
    { name: 'Price feed in the application service', detail: 'A second price source. The website does not need it', state: feed[0], label: feed[1], note: health && feed[1] === 'Not used' ? 'Prices on the site come from the daily PSX reading that the website saves. Its date is at the top of every page.' : undefined },
    { name: 'Screening rules', detail: 'The six Shariah screening tests', state: rules[0], label: rules[1] },
  ];
}

const ICONS: Record<CheckState, ReactNode> = {
  working: <CheckCircle2 size={16} aria-hidden="true"/>,
  problem: <XCircle size={16} aria-hidden="true"/>,
  warning: <AlertTriangle size={16} aria-hidden="true"/>,
  unknown: <CircleHelp size={16} aria-hidden="true"/>,
  checking: <Loader2 size={16} aria-hidden="true" className="ap-spin"/>,
};

export function CheckLabel({ state, children }: { state: CheckState; children: ReactNode }) {
  return <span className="ap-check" data-state={state}>{ICONS[state]}{children}</span>;
}

function Logs<T>({ block, empty, forbidden, children }: { block: LogBlock<T>; empty: string; forbidden: string; children: (rows: T[]) => ReactNode }) {
  if (block.state === 'loading') return <LoadingBlock label="Loading records" lines={4}/>;
  if (block.state === 'error') return <ErrorState title="These records could not be loaded" text="The service did not answer. Nothing is shown in their place."/>;
  if (block.state === 'forbidden') return <EmptyState title="Not shown for your role" text={forbidden}/>;
  if (block.rows.length === 0) return <EmptyState title="Nothing recorded yet" text={empty}/>;
  return <>{children(block.rows)}</>;
}

/** The system screen. It draws what it is given: no check is shown as passed unless it really ran. */
/** Plain names for the import sources. An unknown source keeps the name the service gave it. */
const SOURCE_NAMES: Record<string, string> = { 'psx-dps': 'PSX daily prices' };

export function SystemStatus({ health: answer, healthState, exampleRecords, onRetry, aiCheck, onCheckAi, importRuns, requests }: SystemStatusProps) {
  const health = healthState === 'example' ? null : answer;
  const checks = systemChecks(health, healthState);
  const example = exampleRecords ? <> <Badge>Example</Badge></> : null;
  const failing = checks.filter(check => check.state === 'problem' || check.state === 'warning').length;
  const unknown = checks.filter(check => check.state === 'unknown').length;
  const summary = healthState === 'loading' ? 'Checking the services now.'
    : healthState === 'error' ? 'The application service did not answer. The other checks could not run.'
    : healthState === 'example' ? 'The preview does not check any service, so every check says "Not checked".'
    : `${checks.length - failing - unknown} of ${checks.length} checks passed. ${failing} ${failing === 1 ? 'needs' : 'need'} attention. ${unknown} not checked.`;

  return <div className="app-stack">
    <Card title="Service checks" description={summary}
      action={onRetry && <Button size="sm" onClick={onRetry} disabled={healthState === 'loading'}>Check again</Button>}>
      {healthState === 'error' && <div className="ap-gap-below"><ErrorState title="System status could not be loaded" text="The application service did not answer. Each check below says so, instead of showing an old result."/></div>}
      <ul className="ap-checks">{checks.map(check => <li key={check.name}>
        <div><strong>{check.name}</strong><span>{check.detail}</span>{check.note && <small>{check.note}</small>}</div>
        <CheckLabel state={check.state}>{check.label}</CheckLabel>
      </li>)}</ul>
      <p className="ap-stamp app-small app-muted">{health ? `Last checked ${formatDate(health.timestamp, true)}.${onRetry ? ' This page checks again every 30 seconds.' : ''}` : 'No completed check to show a time for.'}</p>
      {onCheckAi && <div className="ap-ai-check">
        <Button size="sm" onClick={onCheckAi} disabled={aiCheck?.state === 'loading'}>{aiCheck?.state === 'loading' ? 'Checking' : 'Check the AI service setup'}</Button>
        {aiCheck?.state === 'done' && aiCheck.result && <Notice>{aiCheck.result.message}</Notice>}
        {aiCheck?.state === 'error' && <Notice>The check could not run. The AI service stays marked as not checked.</Notice>}
      </div>}
    </Card>

    <Card flush title={<>Data import runs{example}</>} description={exampleRecords ? 'Example rows. They show how an import run is listed, not a real run.' : 'Each time the app tried to read data from an outside source.'}>
      <div className="ap-pad-x ap-rows"><Logs block={importRuns} empty="No import has run on this server." forbidden="Only a super administrator can see data import runs.">
        {rows => <DataTable caption="Data import runs, newest first" hideCaption minWidth={640}>
          <thead><tr><th scope="col">Started</th><th scope="col">Source</th><th scope="col">Result</th><th scope="col" className="app-num">Records</th><th scope="col" className="app-num">Time taken</th></tr></thead>
          <tbody>{rows.map(run => <tr key={run.id}>
            <td className="ap-nowrap ap-row-wide ap-row-lead">{formatDate(run.startTime, true)}</td><td className="ap-nowrap ap-row-wide" data-label="Source">{SOURCE_NAMES[run.source] ?? run.source}</td>
            <td className="ap-row-wide"><CheckLabel state={run.status === 'SUCCESS' ? 'working' : run.status === 'PARTIAL' ? 'warning' : 'problem'}>{run.status === 'SUCCESS' ? 'Completed' : run.status === 'PARTIAL' ? 'Partly completed' : 'Failed'}</CheckLabel>{run.error && <small className="ap-cell-note">{run.error}</small>}</td>
            <td className="app-num" data-label="Records">{run.recordsFetched}</td>
            <td className="app-num" data-label="Time taken">{run.duration == null ? 'Not recorded' : `${(run.duration / 1000).toFixed(1)} s`}</td>
          </tr>)}</tbody>
        </DataTable>}
      </Logs></div>
    </Card>

    <Card flush title={<>Recent requests{example}</>} description={exampleRecords ? 'Example rows. They show how a request is listed, not a real request.' : 'The latest calls to the application service and how long each took.'}>
      <div className="ap-pad-x ap-rows"><Logs block={requests} empty="No request has been recorded on this server." forbidden="Only an administrator can see recent requests.">
        {rows => <DataTable caption="Recent requests, newest first" hideCaption minWidth={640}>
          <thead><tr><th scope="col">Time</th><th scope="col">Request</th><th scope="col" className="app-num">Status</th><th scope="col" className="app-num">Time taken</th></tr></thead>
          <tbody>{rows.map(log => <tr key={log.id}>
            <td className="ap-nowrap ap-row-wide ap-row-lead">{formatDate(log.timestamp, true)}</td>
            <td className="ap-request ap-row-wide"><code>{log.method}</code> {log.endpoint}</td>
            <td className="app-num" data-label="Status">{log.statusCode}</td>
            <td className="app-num" data-label="Time taken">{log.latency} ms</td>
          </tr>)}</tbody>
        </DataTable>}
      </Logs></div>
    </Card>
  </div>;
}
