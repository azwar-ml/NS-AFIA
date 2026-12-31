/**
 * The three homes of the signed-in app: Free, paid (Investor and Professional) and admin.
 * They only draw what they are given. The real pages pass API data; the previews pass sample people.
 * No hooks here, so both server and client components can use them.
 */
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { FEATURES, PLAN_IDS, access, limitLabel, planName } from '@ns-afia/plan-rules';
import type { FeatureKey, PlanId } from '@ns-afia/plan-rules';
import type { MarketSnapshot } from '@/lib/market/types';
import type { ResearchArticleMeta } from '@/lib/research/types';
import { formatResearchDate } from '@/lib/research/format';
import type { AdminOverview } from '@/lib/app-api';
import type { Entitlements } from '@/lib/entitlements';
import { formatDate } from '@/components/app-pages/labels';
import { Badge, Card, DataTable, EmptyState, ErrorState, Grid, LoadingBlock, LockedState, PageHeader, PlannedState, StatTile, StatusPill } from './kit';

type HrefFor = (href: string) => string | null;
const same: HrefFor = href => href;

const rupees = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const whole = new Intl.NumberFormat('en-US');
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const signed = (value: number) => (value > 0 ? '+' : value < 0 ? '−' : '') + rupees.format(Math.abs(value));

/** A link when the target exists, plain nothing when it does not (a preview without that page). */
function More({ href, children }: { href: string | null; children: ReactNode }) {
  return href ? <Link className="app-link" href={href}>{children}</Link> : null;
}

/* ---------- Market ---------- */

export function MarketCard({ snapshot, rows = 9, hrefFor = same }: { snapshot: MarketSnapshot | null; rows?: number; hrefFor?: HrefFor }) {
  if (!snapshot) return <Card title="Market today"><ErrorState title="The market table could not be read" text="No prices are shown until a checked reading is available."/></Card>;
  const source = <a href={snapshot.sourceUrl} target="_blank" rel="noopener noreferrer">Pakistan Stock Exchange</a>;
  if (snapshot.status === 'unavailable') return <Card title="Market today" description="Largest companies in the KSE-100 index">
    <div className="app-stack">
      <ErrorState title="Prices are not available right now" text="PSX could not be read and no earlier checked reading is saved. The companies are listed without prices."/>
      <ul className="app-list">{snapshot.names.slice(0, rows).map(company => <li key={company.symbol}>
        <span><strong>{company.symbol}</strong><span className="app-list-sub">{company.name}</span></span>
        <a className="app-link" href={company.psxUrl} target="_blank" rel="noopener noreferrer" aria-label={`${company.symbol} on PSX`}>On PSX</a>
      </li>)}</ul>
      <p className="app-small app-muted">Source for the list: {source}.</p>
    </div>
  </Card>;
  if (snapshot.rows.length === 0) return <Card title="Market today"><EmptyState title="The reading has no companies" text="PSX answered, but the table was empty."/></Card>;
  return <Card flush title={<>Market today {snapshot.stale && <Badge>Earlier reading</Badge>}</>}
    description={`Largest companies in the KSE-100 index. Trading day ${formatResearchDate(snapshot.tradingDay)}.`}
    action={<More href={hrefFor('/market-overview')}>Whole table</More>}>
    <DataTable caption="Largest KSE-100 companies by index weight" hideCaption fit
      note={<>Source: {source}, read on {snapshot.readAtLabel}. Prices in rupees. This is one reading, not a running feed.{snapshot.stale && ' The newest reading failed, so the last good one is shown.'}</>}>
      <thead><tr><th scope="col">Company</th><th scope="col" className="app-num">Price</th><th scope="col" className="app-num app-wide-only">Change</th><th scope="col" className="app-num">Change %</th><th scope="col" className="app-num app-wide-only">Shares traded</th></tr></thead>
      <tbody>{snapshot.rows.slice(0, rows).map(row => {
        const direction = row.change > 0 ? 'app-up' : row.change < 0 ? 'app-down' : 'app-muted';
        const Arrow = row.change > 0 ? ArrowUpRight : row.change < 0 ? ArrowDownRight : Minus;
        return <tr key={row.symbol}>
          <th scope="row"><span className="app-symbol"><strong>{row.symbol}</strong><span>{row.name}</span></span></th>
          <td className="app-num">{rupees.format(row.price)}</td>
          <td className={`app-num app-wide-only ${direction}`}>{signed(row.change)}</td>
          <td className={`app-num ${direction}`}><span className="app-change"><Arrow size={14} aria-hidden="true"/>{signed(row.changePercent)}%</span></td>
          <td className="app-num app-wide-only">{compact.format(row.volume)}</td>
        </tr>;
      })}</tbody>
    </DataTable>
  </Card>;
}

/* ---------- Research ---------- */

function ArticleCard({ article }: { article: ResearchArticleMeta }) {
  return <article className="app-article">
    <span className="app-article-category">{article.categoryLabel}</span>
    <h3><Link href={article.href}>{article.title}</Link></h3>
    <p>{article.summary}</p>
    <span className="app-article-meta"><time dateTime={article.date}>{formatResearchDate(article.date)}</time><span aria-hidden="true">·</span>{article.readingMinutes} min read</span>
  </article>;
}

export function ResearchCard({ articles }: { articles: ResearchArticleMeta[] | null }) {
  return <Card title="Latest research" description="Each article lists its sources." action={<Link className="app-link" href="/research">All research</Link>}>
    {articles === null ? <ErrorState title="Research could not be loaded"/>
      : articles.length === 0 ? <EmptyState title="No research is published yet" text="New articles will appear here."/>
      : <div className="app-article-grid">{articles.slice(0, 3).map(article => <ArticleCard key={article.href} article={article}/>)}</div>}
  </Card>;
}

export function LearningCard({ articles }: { articles: ResearchArticleMeta[] | null }) {
  const lessons = articles?.filter(article => article.category === 'educational').slice(0, 4) ?? null;
  return <Card title="Learn the basics" description="Short guides to how the market works." action={<Link className="app-link" href="/research/educational">All guides</Link>}>
    {lessons === null ? <ErrorState title="The guides could not be loaded"/>
      : lessons.length === 0 ? <EmptyState title="No guides are published yet" text="Learning articles will appear here."/>
      : <ul className="app-list">{lessons.map(article => <li key={article.href}>
        <span><Link href={article.href}>{article.title}</Link><span className="app-list-sub">{article.readingMinutes} min read</span></span>
      </li>)}</ul>}
  </Card>;
}

/* ---------- Plans ---------- */

/** The limit in words. Uses the shared rules' wording when the API's number matches the rules. */
export function featureLimit(entitlements: Entitlements, key: FeatureKey) {
  const item = entitlements.features[key];
  if (!item.allowed) return 'Not included';
  if (item.limit === null) return 'Included';
  if (access(entitlements.plan, key).limit === item.limit) return limitLabel(entitlements.plan, key);
  return `${whole.format(item.limit)}${item.unit ? ` ${item.unit}` : ''}`;
}

/** One calm card: what the next plan adds, read from the shared plan rules. No prices, no pressure. */
export function PlanCard({ plan }: { plan: PlanId }) {
  const next = PLAN_IDS[PLAN_IDS.indexOf(plan) + 1];
  if (!next) return null;
  const added = FEATURES.filter(item => limitLabel(plan, item.key) !== limitLabel(next, item.key));
  return <Card title={`What the ${planName(next)} plan adds`} description={`You can stay on ${planName(plan)} for as long as you like.`}>
    <ul className="app-plan-list">{added.map(item => <li key={item.key}>
      <span>{item.name}{item.status === 'Planned' && <> <StatusPill status="Planned"/></>}</span>
      <span>{limitLabel(next, item.key)}</span>
    </li>)}</ul>
    <p className="app-small app-muted" style={{ marginBottom: 'var(--space-3)' }}>Parts marked Planned are not built yet on any plan.</p>
    <Link className="app-link" href="/pricing">Compare the plans</Link>
  </Card>;
}

const PAID_TOOLS: FeatureKey[] = ['compare', 'notes', 'alerts', 'portfolio'];
/** Where a tool that works opens. A tool without a page has no link. */
const TOOL_PAGES: Partial<Record<FeatureKey, [string, string]>> = { notes: ['/notes', 'Open your notes'] };

/** Compare, notes, alerts and portfolio. A part that is not built says so. */
export function ToolsCard({ entitlements }: { entitlements: Entitlements }) {
  return <Card title="Your tools" description={`Included in the ${entitlements.planName} plan.`}>
    <Grid columns={2}>{PAID_TOOLS.map(key => {
      const item = entitlements.features[key];
      if (!item.allowed) return <LockedState key={key} featureName={item.name}/>;
      if (item.status === 'Planned') return <PlannedState key={key} title={item.name} text={`Not built yet. Your plan allows: ${featureLimit(entitlements, key).toLowerCase()}.`}/>;
      return <div className="app-tool" key={key}><h3>{item.name} <StatusPill status={item.status}/></h3><p className="app-tool-limit">{featureLimit(entitlements, key)}</p>{TOOL_PAGES[key] && <Link className="app-link" href={TOOL_PAGES[key][0]}>{TOOL_PAGES[key][1]}</Link>}</div>;
    })}</Grid>
  </Card>;
}

/* ---------- Customer home (Free and paid) ---------- */

export interface CustomerHomeProps {
  user: { name: string };
  entitlements: Entitlements;
  snapshot: MarketSnapshot | null;
  /** Newest first. Null when the research library failed. */
  articles: ResearchArticleMeta[] | null;
  /** The watchlist card: the real one or a sample. */
  watchlist: ReactNode;
  /** A message above the cards, for example when the plan could not be confirmed. */
  notice?: ReactNode;
  hrefFor?: HrefFor;
}

export function CustomerHome({ user, entitlements, snapshot, articles, watchlist, notice, hrefFor = same }: CustomerHomeProps) {
  const paid = entitlements.plan !== 'FREE';
  return <div className="app-stack">
    <PageHeader title={user.name ? `Welcome, ${user.name}` : 'Welcome'}
      description={<>You are on the {entitlements.planName} plan.{entitlements.planEnded && ' Your paid plan has ended, so the Free limits apply.'} Prices come from PSX and every article names its sources.</>}/>
    {notice}
    <div className="app-home">
      <MarketCard snapshot={snapshot} hrefFor={hrefFor}/>
      <div className="app-home-side">
        {watchlist}
        {!paid && <PlanCard plan={entitlements.plan}/>}
        {paid && <LearningCard articles={articles}/>}
      </div>
      <div className="app-home-wide"><ResearchCard articles={articles}/></div>
      {paid && <div className="app-home-wide"><ToolsCard entitlements={entitlements}/></div>}
      {!paid && <div className="app-home-wide"><LearningCard articles={articles}/></div>}
    </div>
  </div>;
}

/* ---------- Admin home ---------- */

export interface AdminHomeProps {
  overview: { state: 'loading' | 'error' | 'refused' | 'ready'; data?: AdminOverview; onRetry?: () => void };
  snapshot: MarketSnapshot | null;
  articles: ResearchArticleMeta[] | null;
  /** 'sample' is for the preview, where the API is not asked. */
  apiStatus: 'ok' | 'down' | 'checking' | 'sample';
  hrefFor?: HrefFor;
}

function Bars({ rows, total }: { rows: [label: string, count: number][]; total: number }) {
  return <dl className="app-bars">{rows.map(([label, count]) => <div key={label}>
    <dt>{label}</dt>
    <span className="app-meter-track" aria-hidden="true"><span className="app-meter-fill" style={{ width: `${total > 0 ? Math.round((count / total) * 100) : 0}%` }}/></span>
    <dd>{whole.format(count)}</dd>
  </div>)}</dl>;
}

const ROLE_NAMES: Record<string, string> = { USER: 'Customers', ADMIN: 'Administrators', SUPERADMIN: 'Super administrators' };

export function AdminHome({ overview, snapshot, articles, apiStatus, hrefFor = same }: AdminHomeProps) {
  const data = overview.data;
  const priceLabel = snapshot?.status === 'ok' ? snapshot.readAtLabel : null;
  const newest = articles?.[0] ?? null;
  const problem = overview.state === 'refused'
    ? <ErrorState title="The API refused this request" text="This account is not allowed to read the admin overview."/>
    : <ErrorState title="The numbers could not be loaded" text="The API did not answer. No numbers are shown in their place." onRetry={overview.onRetry}/>;
  const body = (ready: (data: AdminOverview) => ReactNode, lines = 3) =>
    overview.state === 'loading' ? <LoadingBlock label="Loading the numbers" lines={lines}/> : overview.state === 'ready' && data ? ready(data) : problem;

  return <div className="app-stack">
    <PageHeader eyebrow="Administration" title="Overview" description={apiStatus === 'sample'
      ? 'Accounts, inquiries and the state of the data. The counts on this page are examples. The price reading and the research library are real.'
      : 'Accounts, inquiries and the state of the data. Counts come from the API when this page loads.'}/>
    {overview.state === 'ready' && data
      ? <Grid columns={4}>
        <StatTile label="Users" value={whole.format(data.totalUsers)} note="All accounts"/>
        <StatTile label="Sign-ups, 7 days" value={whole.format(data.newSignups7d)} note={`${whole.format(data.newSignups30d)} in 30 days`}/>
        <StatTile label="Inquiries, 30 days" value={whole.format(data.inquiries30d)} note={`${whole.format(data.inquiriesTotal)} in total`}/>
        <StatTile label="Research articles" value={articles ? whole.format(articles.length) : 'Not available'} note={newest ? `Newest: ${formatResearchDate(newest.date)}` : 'None published'}/>
      </Grid>
      : overview.state === 'loading' ? <Card><LoadingBlock label="Loading the numbers" lines={2}/></Card> : problem}

    <Grid columns={2}>
      <Card title="Users by plan" action={<More href={hrefFor('/admin/users')}>All users</More>}>
        {body(d => d.totalUsers === 0 ? <EmptyState title="No accounts yet"/> : <Bars total={d.totalUsers} rows={PLAN_IDS.map(id => [planName(id), d.usersByPlan[id]])}/>)}
      </Card>
      <Card title="Users by role">
        {body(d => Object.keys(d.usersByRole).length === 0 ? <EmptyState title="No roles were reported"/> : <Bars total={d.totalUsers} rows={Object.entries(d.usersByRole).map(([role, count]) => [ROLE_NAMES[role] ?? role, count])}/>)}
      </Card>
      <Card title="Inquiries" description="Messages sent through the contact form." action={<More href={hrefFor('/admin/inquiries')}>Open inquiries</More>}>
        {body(d => d.inquiriesTotal === 0 ? <EmptyState title="No inquiries yet"/> : <ul className="app-list">
          <li><span>Last 30 days</span><strong className="app-num">{whole.format(d.inquiries30d)}</strong></li>
          <li><span>All time</span><strong className="app-num">{whole.format(d.inquiriesTotal)}</strong></li>
        </ul>, 2)}
      </Card>
      <Card title="System status" action={<More href={hrefFor('/admin/system')}>System page</More>}>
        <ul className="app-list">
          <li><span>API</span>{apiStatus === 'ok' ? <Badge tone="accent">Answering</Badge> : apiStatus === 'down' ? <Badge tone="danger">Not answering</Badge> : apiStatus === 'checking' ? <Badge>Checking</Badge> : <Badge>Not checked in the preview</Badge>}</li>
          <li><span>Last price update<span className="app-list-sub">Read from PSX</span></span>{priceLabel ? <span className="app-small">{priceLabel}{snapshot?.status === 'ok' && snapshot.stale ? ' (earlier reading)' : ''}</span> : <Badge tone="danger">Not available</Badge>}</li>
          <li><span>Research library<span className="app-list-sub">{newest ? `Newest: ${newest.title}` : 'No article yet'}</span></span>{articles ? <span className="app-small app-num">{whole.format(articles.length)} articles</span> : <Badge tone="danger">Not available</Badge>}</li>
        </ul>
        {data?.generatedAt && <p className="app-small app-muted" style={{ marginTop: 'var(--space-3)' }}>Counts made on {formatDate(data.generatedAt, true)}.</p>}
      </Card>
    </Grid>
  </div>;
}
