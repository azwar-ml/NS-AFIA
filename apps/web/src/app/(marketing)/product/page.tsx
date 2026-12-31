import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { publicContent } from '@/components/public-site/content';
import { ScreeningExample } from '@/components/public-site/screening-example';
import { Showcase } from '@/components/public-site/showcase';
import { StatusLabel, type Status } from '@/components/public-site/status-label';

const page = publicContent.product;

export const metadata: Metadata = {
  title: page.title,
  description: page.intro,
  alternates: { canonical: '/product' },
  ...(process.env.NEXT_PUBLIC_SITE_URL && { openGraph: { title: page.title, description: page.intro, url: '/product', images: ['/images/psx-research.webp'] } }),
};

// These sections were on the homepage until update phase 1.
const promises = [
  ['Research, not trading', 'NS-AFIA places no orders and connects to no broker.'],
  ['Sources shown', 'The price table names PSX and gives the date and time of the reading. Each article lists its sources.'],
  ['Missing evidence is never a pass', 'If a screening figure is missing, the result says so.'],
];

const points = [
  ['One place to study PSX companies', 'See the largest KSE-100 companies with prices read from PSX once every trading day, and read research on the economy, sectors and companies.'],
  ['Rules you can read', 'Shariah screening uses six tests with fixed limits. The same figures always give the same result, and no AI model decides it.'],
  ['Plain about what is missing', 'Every feature is marked Available, Preview or Planned, so you know what you would be signing up for.'],
];

const steps: { title: string; text: string; status: Status }[] = [
  { title: '1. Evidence', text: 'Prices for the 15 largest KSE-100 companies are read from PSX once every trading day, with their source, date and time. Company accounts are planned and not loaded yet.', status: 'Available' },
  { title: '2. Rules', text: 'Fixed formulas in code check the evidence. The Shariah screening rules work on an example today. No company has a result yet, and a company with a missing figure cannot pass.', status: 'Preview' },
  { title: '3. Explanation', text: 'AI will put the result into plain language and link each statement to its evidence. It will not calculate the numbers.', status: 'Planned' },
];

export default function ProductPage() {
  return <>
    <section className="site-width inner-page page-head">
      <span className="section-label">PRODUCT</span>
      <h1 className="inner-title">{page.title}</h1>
      <p className="inner-lead">{page.intro}</p>
    </section>

    <section className="trust-strip" aria-label="Our principles"><ul className="site-width">{promises.map(([title, text]) => <li key={title}><strong>{title}</strong><span>{text}</span></li>)}</ul></section>

    <section className="site-width home-section split" data-reveal="">
      <div className="split-copy"><h2>What NS-AFIA is</h2><p>A research platform for the Pakistan Stock Exchange, built so that you can check every result yourself.</p></div>
      <ul className="point-list">{points.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ul>
    </section>

    <section className="site-width home-section" id="platform" data-reveal="">
      <header className="section-intro"><h2>See how it is laid out</h2><p>These are drawings of the main screens, using made-up company names and no real figures.</p></header>
      <Showcase/>
    </section>

    <section className="site-width home-section" data-reveal="">
      <header className="section-intro"><h2>From evidence to explanation</h2><p>Calculations come from fixed rules. AI is planned for the last step only, where it explains a result that already exists.</p></header>
      <ol className="step-list">{steps.map(({title,text,status}) => <li key={title} data-status={status}><div className="step-head"><h3>{title}</h3><StatusLabel status={status}/></div><p>{text}</p></li>)}</ol>
    </section>

    <div className="home-band"><section className="site-width home-section split" id="shariah-screening" data-reveal="">
      <div className="split-copy"><h2>Shariah screening that shows its working</h2>
        <p>A company meets the screen only when all six tests have the evidence they need and pass. If anything is missing, the result is “insufficient evidence”.</p>
        <p>The tests follow the PSX KMI-30 brochure of September 2026. The result is NS-AFIA’s own calculation, not a religious ruling or an official PSX or KMI-30 status. A person must review what business a company is in; no such review is recorded yet.</p>
        <p>Company accounts are not loaded yet, so companies in the workspace show insufficient evidence today.</p>
      </div>
      <ScreeningExample/>
    </section></div>

    {page.cards && <section className="site-width home-section" data-reveal="">
      <header className="section-intro"><h2>Explore further</h2></header>
      <div className="inner-grid">{page.cards.map(([title, text, href, linkText]) => <article className="inner-card" key={title}><h3>{title}</h3><p>{text}</p>{href && <Link href={href}>{linkText ?? title} <span aria-hidden="true">→</span></Link>}</article>)}</div>
    </section>}

    <section className="site-width home-section" data-reveal=""><div className="site-callout"><div><h2>Look around before you sign up</h2><p>Walk through the preview, or tell us what you research and ask for early access.</p></div>
      <div className="callout-actions"><Link className="site-button" href="/demo">Open the demo <ArrowRight size={18} aria-hidden="true"/></Link><Link className="site-button secondary" href="/contact?type=Investor">Get early access</Link></div></div></section>
  </>;
}
