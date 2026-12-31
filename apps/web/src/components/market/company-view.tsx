import Link from 'next/link';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { Change, ChangePercent, NewTabNote, twoDecimals, wholeNumber } from '@/components/market-table/figures';
import { StatusLabel } from '@/components/public-site/status-label';
import { ArticleCard } from '@/components/research/article-card';
import type { CompanyView as CompanyViewData } from '@/lib/market/company';
import type { MarketRow } from '@/lib/market/types';
import type { ResearchArticleMeta } from '@/lib/research/types';

/*
 * The public page of one company. It draws only what the saved PSX reading holds for the company, then the
 * NS-AFIA research that names it. No figure is calculated here, and a figure PSX did not give is written as
 * "Not available". Styles are in styles/company.css and styles/top-stocks.css.
 */

const NOT_AVAILABLE = 'Not available';
/** Free float is listed in millions and may carry decimals. */
const upToTwoDecimals = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

/** A figure, or "Not available" when the reading has no number there (a reading saved before the field existed). */
const written = (value: number | undefined, format: Intl.NumberFormat, suffix = '') =>
  typeof value === 'number' && Number.isFinite(value) ? `${format.format(value)}${suffix}` : NOT_AVAILABLE;

/** What NS-AFIA does not have for any company yet. Said plainly, so nobody looks for it. */
const notYet: [title: string, text: string][] = [
  ['Company accounts', 'Income statement, balance sheet and cash flow from the company’s own filings. They are not loaded yet.'],
  ['Ratios', 'Margins, returns, debt and valuation ratios. They are worked out from the company accounts, so they come after them.'],
  ['Price history', 'Past prices and a chart. NS-AFIA keeps one reading per trading day and draws no chart. PSX has the chart.'],
];

function Figures({ row }: { row: MarketRow }) {
  return (
    <div className="company-panel" data-testid="company-figures">
      <dl className="company-price">
        <div data-fact="price">
          <dt>Price (PKR)</dt>
          <dd>{twoDecimals.format(row.price)}</dd>
        </div>
        <div data-fact="change">
          <dt>Change (PKR)</dt>
          <dd><Change row={row} iconSize={18} /></dd>
        </div>
        <div data-fact="change-percent">
          <dt>Change %</dt>
          <dd><ChangePercent row={row} /></dd>
        </div>
      </dl>
      <dl className="company-facts">
        <div data-fact="previous-close">
          <dt>Previous close (PKR)</dt>
          <dd>{twoDecimals.format(row.previousClose)}</dd>
        </div>
        <div data-fact="index-weight">
          <dt>KSE-100 index weight</dt>
          <dd>{twoDecimals.format(row.indexWeight)}%</dd>
        </div>
        <div data-fact="volume">
          <dt>Volume (shares)</dt>
          <dd>{wholeNumber.format(row.volume)}</dd>
        </div>
        <div data-fact="free-float">
          <dt>Free float (million shares)</dt>
          <dd>{written(row.freeFloatMillions, upToTwoDecimals)}</dd>
        </div>
        <div data-fact="market-value">
          <dt>Free-float market value (PKR million)</dt>
          <dd>{written(row.marketCapMillions, wholeNumber)}</dd>
        </div>
      </dl>
      <p className="company-figures-note" data-note="free-float-value">Free-float market value is the price times the shares that the public can trade. It is smaller than the value of the whole company.</p>
    </div>
  );
}

export function CompanyView({ view, sourceUrl, articles }: { view: CompanyViewData; sourceUrl: string; articles: ResearchArticleMeta[] }) {
  const { symbol, name, psxUrl } = view.kind === 'figures' ? view.row : view.company;
  const sourceLink = (
    <a href={sourceUrl} target="_blank" rel="noopener noreferrer">
      PSX
      <ExternalLink size={12} aria-hidden="true" />
      <NewTabNote />
    </a>
  );

  return (
    <article className="site-width company-page" data-symbol={symbol} data-view={view.kind}>
      <nav className="company-crumbs" aria-label="Breadcrumb">
        <ol>
          <li><Link href="/markets">Markets</Link></li>
          <li><span aria-current="page">{symbol}</span></li>
        </ol>
      </nav>

      <header className="company-head">
        <p className="section-label">{view.kind === 'figures' ? `KSE-100 · ${symbol}` : `PSX · ${symbol}`}</p>
        <h1 className="inner-title">{name}</h1>
      </header>

      <section className="company-section" aria-labelledby="company-figures-title">
        <h2 id="company-figures-title">Figures from PSX</h2>
        {view.kind === 'figures' ? (
          <>
            <Figures row={view.row} />
            {view.stale ? (
              <p className="top-stocks-source" data-stale="">
                Source: {sourceLink}. Read on {view.readAtLabel}. <strong>Today’s update failed, so these prices are from that earlier reading.</strong>
              </p>
            ) : (
              <p className="top-stocks-source">
                Source: {sourceLink}. Read on {view.readAtLabel}. Updated once every trading day.
              </p>
            )}
          </>
        ) : view.kind === 'no-reading' ? (
          <>
            {/* data-reason says which step of the last PSX reading failed. It is for diagnosis and is not shown as text. */}
            <p className="top-stocks-empty" role="status" data-reason={view.reason}>
              <strong>Prices are not available right now.</strong> The last reading of PSX did not succeed. Prices return after the next reading that passes our checks.
            </p>
            <p className="top-stocks-source">Source: {sourceLink}. The company’s price is on its PSX page, linked below.</p>
          </>
        ) : (
          <>
            <p className="top-stocks-empty" role="status">
              <strong>No figures for this company in the current reading.</strong> NS-AFIA keeps figures for the 15 largest KSE-100 companies by index weight. {name} was not among them in the reading of {view.readAtLabel}.
            </p>
            <p className="top-stocks-source">Source: {sourceLink}. The company’s price is on its PSX page, linked below.</p>
          </>
        )}
        <p className="company-links">
          <a className="text-link" href={psxUrl} target="_blank" rel="noopener noreferrer" data-testid="company-psx-link">
            {symbol} on PSX
            <ExternalLink size={14} aria-hidden="true" />
            <NewTabNote />
          </a>
          <Link className="text-link" href="/markets">
            <ArrowLeft size={14} aria-hidden="true" />
            Back to the market table
          </Link>
        </p>
      </section>

      <section className="company-section" aria-labelledby="company-research-title" data-testid="company-research">
        <h2 id="company-research-title">NS-AFIA research on {name}</h2>
        {articles.length > 0 ? (
          // The role is stated because Safari drops list semantics from a list without bullets.
          <ul className="company-research" role="list">
            {articles.map((article) => <li key={article.href}><ArticleCard article={article} headingLevel={3} /></li>)}
          </ul>
        ) : (
          <p className="company-note">No NS-AFIA research article names {symbol} yet.</p>
        )}
        <p className="company-links">
          <Link className="text-link" href="/research">All research</Link>
        </p>
      </section>

      <section className="company-section" aria-labelledby="company-missing-title" data-testid="company-not-yet">
        <h2 id="company-missing-title">Not available yet</h2>
        <p className="company-note">NS-AFIA does not have these for {name} yet. Nothing is shown in their place.</p>
        <ul className="company-missing" role="list">
          {notYet.map(([title, text]) => (
            <li key={title}>
              <StatusLabel status="Planned" />
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
