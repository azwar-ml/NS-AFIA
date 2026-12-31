import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { NewTabNote } from '@/components/market-table/figures';
import '@/styles/company.css';

/** Shown, with status 404, for a symbol that is not in the PSX reading or the list of fallback names. */
export default function CompanyNotFound() {
  return (
    <section className="site-width notice-page" data-testid="company-not-found">
      <span className="section-label">MARKETS</span>
      <h1 className="inner-title">We have no page for that company.</h1>
      <p className="inner-lead">
        NS-AFIA has a page for each of the 15 largest KSE-100 companies by index weight. The symbol in the address may be mistyped, or the company may not be one of them.
      </p>
      <div className="notice-actions">
        <Link className="site-button" href="/markets">See the market table</Link>
        <Link className="text-link" href="/research">Read the research</Link>
        <a className="text-link company-out-link" href="https://dps.psx.com.pk/" target="_blank" rel="noopener noreferrer">
          Find a company on PSX
          <ExternalLink size={14} aria-hidden="true" />
          <NewTabNote />
        </a>
      </div>
    </section>
  );
}
