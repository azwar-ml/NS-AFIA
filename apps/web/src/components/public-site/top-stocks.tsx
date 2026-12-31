import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { NewTabNote } from '@/components/market-table/figures';
import { MarketTable } from '@/components/market-table/market-table';
import { getMarketSnapshot } from '@/lib/market';
import { companyPath } from '@/lib/market/paths';

const INTRO = 'The 15 largest KSE-100 companies by index weight.';

/**
 * The homepage stock table. The figures are the one PSX reading saved for the trading day, see lib/market.
 * Without a checked reading it shows company names only: never an invented or leftover number.
 */
export async function TopStocks() {
  const snapshot = await getMarketSnapshot();
  const sourceLink = (
    <a href={snapshot.sourceUrl} target="_blank" rel="noopener noreferrer">
      PSX
      <ExternalLink size={12} aria-hidden="true" />
      <NewTabNote />
    </a>
  );

  // data-reveal has an empty value on purpose: written bare, React renders "true", which reveal.tsx reads as already shown.
  return (
    <section className="site-width home-section top-stocks" id="top-stocks" data-reveal="" aria-labelledby="top-stocks-title">
      <div className="section-intro">
        <h2 id="top-stocks-title">Top 15 stocks</h2>
        <p>{INTRO}</p>
      </div>

      {snapshot.status === 'ok' ? (
        <>
          <MarketTable rows={snapshot.rows} readAtLabel={snapshot.readAtLabel} caption={INTRO} />
          {snapshot.stale ? (
            <p className="top-stocks-source" data-stale="">
              Source: {sourceLink}. Read on {snapshot.readAtLabel}. <strong>Today’s update failed, so these prices are from that earlier reading.</strong>
            </p>
          ) : (
            <p className="top-stocks-source">
              Source: {sourceLink}. Read on {snapshot.readAtLabel}. Updated once every trading day.
            </p>
          )}
        </>
      ) : (
        <>
          {/* data-reason says which step of the last PSX reading failed. It is for diagnosis and is not shown as text. */}
          <p className="top-stocks-empty" role="status" data-reason={snapshot.reason}>
            <strong>Prices are not available right now.</strong> The last reading of PSX did not succeed. Prices return after the next reading that passes our checks.
          </p>
          {/* The role is stated because Safari drops list semantics from a list without bullets. */}
          <ul className="top-stocks-names" role="list">
            {snapshot.names.map((company) => (
              <li key={company.symbol}>
                <Link className="top-stocks-names-company" href={companyPath(company.symbol)}>
                  <span className="top-stocks-names-symbol">{company.symbol}</span>
                  <span className="top-stocks-names-name">{company.name}</span>
                </Link>
                <a className="top-stocks-names-psx" href={company.psxUrl} target="_blank" rel="noopener noreferrer" aria-label={`${company.symbol} on PSX (opens in a new tab)`}>
                  <ExternalLink size={12} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
          <p className="top-stocks-source">
            Source: {sourceLink}. Each name opens the company’s page here. The icon beside it opens the company on PSX, where its price is.
          </p>
        </>
      )}
    </section>
  );
}
