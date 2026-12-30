'use client';

import Link from 'next/link';
import { useEffect } from 'react';

export type PageErrorProps = { error: Error & { digest?: string }; reset: () => void };

/** Error screen for public and sign-in pages. The signed-in app keeps its own in app/error.tsx. */
export function PageProblem({ error, reset }: PageErrorProps) {
  useEffect(() => { console.error(error); }, [error]);
  return <section className="site-width notice-page" role="alert">
    <h1 className="inner-title">This page did not load.</h1>
    <p className="inner-lead">Something went wrong while showing it. Try again. If it keeps happening, tell us which page you were on.</p>
    <div className="notice-actions"><button type="button" className="site-button" onClick={reset}>Try again</button><Link className="text-link" href="/">Go to the homepage</Link><Link className="text-link" href="/contact">Contact us</Link></div>
    {error.digest && <p className="plan-note">Reference: {error.digest}</p>}
  </section>;
}
