'use client';

import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import dynamic from 'next/dynamic';
import { ExternalLink, Minus, TrendingDown, TrendingUp, X } from 'lucide-react';
import type { TopStock } from './top-stocks-data';

const INDEX_URL = 'https://dps.psx.com.pk/indices/KMI30';
const companyUrl = (symbol: string) => `https://dps.psx.com.pk/company/${encodeURIComponent(symbol)}`;

// lightweight-charts stays out of the page until a visitor opens a stock.
const TopStockChart = dynamic(() => import('./top-stock-chart').then((module) => module.TopStockChart), {
  ssr: false,
  loading: () => <p className="top-stocks-chart top-stocks-chart-note">Loading chart…</p>,
});

const twoDecimals = new Intl.NumberFormat('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const longDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

const formatNumber = (value: number) => (Number.isFinite(value) ? twoDecimals.format(value) : 'Not available');
const formatWeight = (value: number) => (Number.isFinite(value) ? `${twoDecimals.format(value)}%` : 'Not available');

function formatDate(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? isoDate : longDate.format(date);
}

const directions = {
  up: { Icon: TrendingUp, word: 'Up', sign: '+' },
  down: { Icon: TrendingDown, word: 'Down', sign: '−' },
  flat: { Icon: Minus, word: 'No change', sign: '' },
};

/** "+1.20 (+1.16%)" with an icon and a hidden word, so direction never depends on colour. */
function Change({ stock }: { stock: TopStock }) {
  if (!Number.isFinite(stock.change) || !Number.isFinite(stock.changePercent)) {
    return <span className="top-stocks-change" data-direction="flat">Not available</span>;
  }
  const cents = Math.round(stock.change * 100);
  const direction = cents > 0 ? 'up' : cents < 0 ? 'down' : 'flat';
  const { Icon, word, sign } = directions[direction];
  return (
    <span className="top-stocks-change" data-direction={direction}>
      <Icon size={16} aria-hidden="true" />
      <span className="sr-only">{word}: </span>
      {sign}{twoDecimals.format(Math.abs(stock.change))} ({sign}{twoDecimals.format(Math.abs(stock.changePercent))}%)
    </span>
  );
}

const SPARK_WIDTH = 96;
const SPARK_HEIGHT = 28;
const SPARK_INSET = 2;

/** A small inline picture of the closing prices. Decorative: the figures beside it carry the meaning. */
function Sparkline({ history }: { history: TopStock['history'] }) {
  if (history.length < 2) return null;
  const closes = history.map((point) => point.close);
  const lowest = Math.min(...closes);
  const range = Math.max(...closes) - lowest || 1;
  const points = closes
    .map((close, index) => {
      const x = SPARK_INSET + (index / (closes.length - 1)) * (SPARK_WIDTH - 2 * SPARK_INSET);
      const y = SPARK_HEIGHT - SPARK_INSET - ((close - lowest) / range) * (SPARK_HEIGHT - 2 * SPARK_INSET);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg
      className="top-stocks-spark"
      viewBox={`0 0 ${SPARK_WIDTH} ${SPARK_HEIGHT}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <polyline points={points} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function SampleBadge() {
  return <span className="status-label top-stocks-badge">Sample data</span>;
}

/** One sentence that says what the chart shows, for visitors who cannot see it. */
function chartSummary(stock: TopStock, sample: boolean): string {
  const { history, symbol } = stock;
  if (history.length === 0) return `No price history is available for ${symbol}.`;
  const closes = history.map((point) => point.close);
  const first = formatDate(history[0].date);
  const last = formatDate(history[history.length - 1].date);
  const lowest = formatNumber(Math.min(...closes));
  const highest = formatNumber(Math.max(...closes));
  return `${sample ? 'Sample closing' : 'Closing'} prices for ${symbol} from ${first} to ${last}: the lowest close is ${lowest} and the highest is ${highest}.`;
}

export function TopStocks({ stocks, sample = false }: { stocks: TopStock[]; sample?: boolean }) {
  const headingId = useId();
  const dialogTitleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const pressedOnBackdrop = useRef(false);
  const [selected, setSelected] = useState<TopStock | null>(null);

  // A layout effect, so the dialog opens in the same frame as its content and focus lands on the close button.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (selected && dialog && !dialog.open) dialog.showModal();
  }, [selected]);

  function openDetail(stock: TopStock, opener: HTMLElement | null) {
    openerRef.current = opener;
    setSelected(stock);
  }

  function handleClose() {
    setSelected(null);
    // Safari does not focus a button on click, so the browser cannot be relied on to return focus.
    openerRef.current?.focus();
    openerRef.current = null;
  }

  // The dialog has no padding, so a press that lands on the dialog itself is a press on the backdrop.
  function notePress(event: MouseEvent<HTMLDialogElement>) {
    pressedOnBackdrop.current = event.target === event.currentTarget;
  }

  // The press must start on the backdrop too: dragging out of the dialog to select text must not close it.
  function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget && pressedOnBackdrop.current) event.currentTarget.close();
    pressedOnBackdrop.current = false;
  }

  // data-reveal has an empty value on purpose: written bare, React renders "true", which reveal.tsx reads as already shown.
  return (
    <section className="site-width home-section top-stocks" id="top-stocks" data-reveal="" aria-labelledby={headingId}>
      <div className="section-intro">
        <div className="top-stocks-heading">
          <h2 id={headingId}>Top 15 stocks</h2>
          {sample && <SampleBadge />}
        </div>
        <p>
          {sample
            ? 'A preview of the KMI-30 table. The company names are real: the first fifteen KMI-30 members in alphabetical order, not the fifteen largest. Every rank, price, change, weight and chart below is made up for layout.'
            : 'The fifteen largest companies in the KMI-30 index by weight.'}
        </p>
      </div>

      {stocks.length === 0 ? (
        <p className="top-stocks-empty">The stock table is unavailable right now.</p>
      ) : (
        <>
          <div className="top-stocks-panel">
            <table className="top-stocks-table">
              <caption className="sr-only">
                {sample
                  ? 'Fifteen KMI-30 members in alphabetical order. Sample data: every rank and figure is made up.'
                  : 'Top 15 stocks in the KMI-30 index by weight.'}
              </caption>
              <thead>
                <tr>
                  <th scope="col" className="top-stocks-col-rank">
                    <span aria-hidden="true">#</span>
                    <span className="sr-only">Rank</span>
                  </th>
                  <th scope="col" className="top-stocks-col-symbol">Symbol</th>
                  <th scope="col" className="top-stocks-col-name">Company</th>
                  <th scope="col" className="top-stocks-col-price top-stocks-number">Price (PKR)</th>
                  <th scope="col" className="top-stocks-col-change top-stocks-number">Change</th>
                  <th scope="col" className="top-stocks-col-weight top-stocks-number">Index weight</th>
                  <th scope="col" className="top-stocks-col-trend">Trend</th>
                </tr>
              </thead>
              <tbody>
                {stocks.map((stock) => (
                  <tr
                    key={stock.symbol}
                    onClick={(event) => openDetail(stock, event.currentTarget.querySelector('button'))}
                  >
                    <td className="top-stocks-col-rank">{stock.rank}</td>
                    <th scope="row" className="top-stocks-col-symbol">
                      <button
                        type="button"
                        className="top-stocks-symbol"
                        aria-haspopup="dialog"
                        aria-label={`${stock.symbol}, ${stock.name}: open chart`}
                        onClick={(event) => {
                          event.stopPropagation();
                          openDetail(stock, event.currentTarget);
                        }}
                      >
                        {stock.symbol}
                      </button>
                    </th>
                    <td className="top-stocks-col-name">{stock.name}</td>
                    <td className="top-stocks-col-price top-stocks-number">{formatNumber(stock.price)}</td>
                    <td className="top-stocks-col-change top-stocks-number"><Change stock={stock} /></td>
                    <td className="top-stocks-col-weight top-stocks-number">{formatWeight(stock.weight)}</td>
                    <td className="top-stocks-col-trend"><Sparkline history={stock.history} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* The role is stated because Safari drops list semantics from a list without bullets. */}
          <ul className="top-stocks-cards" role="list" aria-label="Top 15 stocks, scroll sideways">
            {stocks.map((stock) => (
              <li key={stock.symbol}>
                <button
                  type="button"
                  className="top-stocks-card"
                  aria-haspopup="dialog"
                  onClick={(event) => openDetail(stock, event.currentTarget)}
                >
                  <span className="top-stocks-card-top">
                    <span className="top-stocks-card-symbol">{stock.symbol}</span>
                    <span className="top-stocks-card-rank">
                      <span className="sr-only">Rank </span>
                      <span aria-hidden="true">#</span>
                      {stock.rank}
                    </span>
                  </span>
                  <span className="top-stocks-card-name">{stock.name}</span>
                  <Sparkline history={stock.history} />
                  <span className="top-stocks-card-price">
                    <span className="top-stocks-card-label">Price (PKR)</span>
                    {formatNumber(stock.price)}
                  </span>
                  <Change stock={stock} />
                  <span className="top-stocks-card-weight">
                    <span className="top-stocks-card-label">Index weight</span>
                    {formatWeight(stock.weight)}
                  </span>
                  <span className="sr-only">Open chart</span>
                </button>
              </li>
            ))}
          </ul>

          <p className="top-stocks-source">
            Source:{' '}
            <a href={INDEX_URL} target="_blank" rel="noopener noreferrer">
              Pakistan Stock Exchange
              <ExternalLink size={12} aria-hidden="true" />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            {sample && ' for the company names only. Every figure shown here is sample data until the PSX data licence is in place.'}
          </p>
        </>
      )}

      <dialog
        ref={dialogRef}
        className="top-stocks-dialog"
        aria-labelledby={dialogTitleId}
        onClose={handleClose}
        onMouseDown={notePress}
        onClick={closeOnBackdrop}
      >
        {selected && (
          <div className="top-stocks-dialog-body">
            <div className="top-stocks-dialog-head">
              <div className="top-stocks-dialog-title">
                <h3 id={dialogTitleId}>
                  <span className="top-stocks-dialog-symbol">{selected.symbol}</span>{' '}
                  <span className="top-stocks-dialog-name">{selected.name}</span>
                </h3>
                {sample && <SampleBadge />}
              </div>
              <button
                type="button"
                className="top-stocks-close"
                aria-label="Close chart"
                onClick={() => dialogRef.current?.close()}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <dl className="top-stocks-facts">
              <div>
                <dt>Price (PKR)</dt>
                <dd>{formatNumber(selected.price)}</dd>
              </div>
              <div>
                <dt>Change</dt>
                <dd><Change stock={selected} /></dd>
              </div>
              <div>
                <dt>Index weight</dt>
                <dd>{formatWeight(selected.weight)}</dd>
              </div>
            </dl>

            <TopStockChart key={selected.symbol} stock={selected} sample={sample} />
            <p className="sr-only">{chartSummary(selected, sample)}</p>

            <p className="top-stocks-dialog-foot">
              <a className="text-link" href={companyUrl(selected.symbol)} target="_blank" rel="noopener noreferrer">
                View on PSX
                <ExternalLink size={14} aria-hidden="true" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
              {/* The chart library's licence asks for this credit and link. */}
              <span className="top-stocks-credit">
                Chart drawn with <a href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer">TradingView Lightweight Charts™<span className="sr-only"> (opens in a new tab)</span></a>
              </span>
            </p>
          </div>
        )}
      </dialog>
    </section>
  );
}
