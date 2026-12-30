import type { Metadata } from 'next';
import Link from 'next/link';
import MarketingLayout from './(marketing)/layout';

export const metadata: Metadata = { title: 'Page not found' };

// Unknown addresses belong to no route group, so this adds the public header and footer itself.
export default function NotFound() {
  return <MarketingLayout><section className="site-width notice-page">
    <span className="section-label">ERROR 404</span>
    <h1 className="inner-title">We can’t find that page.</h1>
    <p className="inner-lead">The address may be mistyped, or the page may have moved.</p>
    <div className="notice-actions"><Link className="site-button" href="/">Go to the homepage</Link><Link className="text-link" href="/product">Product overview</Link><Link className="text-link" href="/contact">Contact us</Link></div>
  </section></MarketingLayout>;
}
