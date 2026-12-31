import { Card, DataTable, EmptyState } from '@/components/app/kit';
import type { MarketSnapshot } from '@/lib/market/types';
import '@/components/app-pages/app-pages.css';

const money = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const signed = (value: number, suffix = '') => `${value > 0 ? '+' : value < 0 ? '−' : ''}${money.format(Math.abs(value))}${suffix}`;
const direction = (value: number) => (value > 0 ? 'app-num app-up' : value < 0 ? 'app-num app-down' : 'app-num');

/**
 * The daily KSE-100 table for signed-in pages. It only draws a reading made by getMarketSnapshot() in '@/lib/market'.
 * When there is no checked reading it shows company names and says so: no price is filled in.
 */
export function MarketTable({ snapshot }: { snapshot: MarketSnapshot }) {
  const source = <a href={snapshot.sourceUrl} target="_blank" rel="noopener noreferrer">Pakistan Stock Exchange (opens in a new tab)</a>;

  if (snapshot.status === 'unavailable') {
    return <Card title="Largest KSE-100 companies" description="By weight in the KSE-100 index.">
      <div className="app-stack">
        <EmptyState title="Prices could not be read today" text={<>PSX did not give a reading we could check, so no prices are shown. These are the companies the table normally lists. Each name opens its page at the {source}.</>}/>
        <ul className="ap-names">{snapshot.names.map(company => <li key={company.symbol}>
          <a href={company.psxUrl} target="_blank" rel="noopener noreferrer"><strong>{company.symbol}</strong><span>{company.name}</span></a>
        </li>)}</ul>
      </div>
    </Card>;
  }

  return <Card flush title="Largest KSE-100 companies" description={`By weight in the KSE-100 index. Read from PSX on ${snapshot.readAtLabel}.`}>
    <DataTable caption="Largest KSE-100 companies by index weight" hideCaption minWidth={860}
      note={<>{snapshot.stale ? 'Today’s reading failed, so this is the last reading that passed our checks. ' : ''}Prices are read once each trading day, not during the day. Source: {source}. Change is measured against the previous close. Free-float market value is the price times the shares that the public can trade, so it is smaller than the value of the whole company.</>}>
      <thead><tr>
        <th scope="col">Company</th>
        <th scope="col" className="app-num">Price (Rs)</th>
        <th scope="col" className="app-num">Change (Rs)</th>
        <th scope="col" className="app-num">Change (%)</th>
        <th scope="col" className="app-num">Previous close (Rs)</th>
        <th scope="col" className="app-num">Index weight (%)</th>
        <th scope="col" className="app-num">Shares traded</th>
        <th scope="col" className="app-num">Free-float market value (PKR million)</th>
      </tr></thead>
      <tbody>{snapshot.rows.map(row => <tr key={row.symbol}>
        <th scope="row" className="ap-company"><a className="ap-inline-link ap-symbol" href={row.psxUrl} target="_blank" rel="noopener noreferrer">{row.symbol}</a><small>{row.name}</small></th>
        <td className="app-num">{money.format(row.price)}</td>
        <td className={direction(row.change)}>{signed(row.change)}</td>
        <td className={direction(row.changePercent)}>{signed(row.changePercent, '%')}</td>
        <td className="app-num">{money.format(row.previousClose)}</td>
        <td className="app-num">{money.format(row.indexWeight)}</td>
        <td className="app-num">{whole.format(row.volume)}</td>
        <td className="app-num">{whole.format(row.marketCapMillions)}</td>
      </tr>)}</tbody>
    </DataTable>
  </Card>;
}
