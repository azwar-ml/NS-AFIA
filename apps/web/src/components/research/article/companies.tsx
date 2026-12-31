import Link from 'next/link';
import { companyPath } from '@/lib/market/paths';
import './companies.css';

/**
 * The companies an article names, from `tickers` in its front matter. A company with a page under /markets
 * is a link to it; any other symbol is plain text, so no link leads to a missing page.
 */
export function ArticleCompanies({ tickers, withPage }: { tickers: string[]; withPage: ReadonlySet<string> }) {
  if (tickers.length === 0) return null;
  return (
    <div className="ra-companies" data-testid="article-companies">
      <span className="ra-companies-label" id="article-companies-label">Companies named</span>
      {/* The role is stated because Safari drops list semantics from a list without bullets. */}
      <ul role="list" aria-labelledby="article-companies-label">
        {tickers.map((ticker) => {
          const symbol = ticker.toUpperCase();
          return (
            <li key={ticker}>
              {withPage.has(symbol) ? (
                <Link href={companyPath(symbol)}>
                  <span className="ra-companies-symbol">{ticker}</span>
                  <span className="ra-hidden"> company page</span>
                </Link>
              ) : (
                <span><span className="ra-companies-symbol">{ticker}</span></span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
