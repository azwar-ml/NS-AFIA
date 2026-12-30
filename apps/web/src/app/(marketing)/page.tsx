import Link from 'next/link';
import { ArrowRight, ArrowUpRight, BarChart3, BookOpen, Building2, CirclePlay, Layers3, Network, ScanLine, type LucideIcon } from 'lucide-react';
import { questions } from '@/components/public-site/content';
import { FaqList } from '@/components/public-site/faq-list';
import { formatPrice, plans } from '@/components/public-site/plans';
import { ScreeningExample } from '@/components/public-site/screening-example';
import { Showcase } from '@/components/public-site/showcase';
import { StatusLabel, type Status } from '@/components/public-site/status-label';
import { VideoBackground } from '@/components/public-site/video-background';

export const metadata={alternates:{canonical:'/'}};

const promises = [
  ['Research, not trading', 'NS-AFIA places no orders and connects to no broker.'],
  ['Sources shown', 'News names its publisher today. Market figures will carry a source and date once the data is licensed.'],
  ['Missing evidence is never a pass', 'If a screening figure is missing, the result says so.'],
];

const points = [
  ['One place to study PSX companies', 'Browse companies, see which are in the KMI-30 group and look at stored price history. Prices are sample data until a market data licence is signed.'],
  ['Rules you can read', 'Shariah screening uses six tests with fixed limits. The same figures always give the same result, and no AI model decides it.'],
  ['Plain about what is missing', 'Every feature on this page is marked Available, Preview or Planned, so you know what you would be signing up for.'],
];

const capabilities: { icon: LucideIcon; title: string; text: string; status: Status }[] = [
  { icon: Building2, title: 'Company explorer', text: 'Browse PSX companies and the KMI-30 group, with stored sample prices.', status: 'Preview' },
  { icon: ScanLine, title: 'Shariah screening', text: 'Six tests with fixed limits. The rules work; company accounts are not loaded yet.', status: 'Preview' },
  { icon: BarChart3, title: 'Valuation tool', text: 'Change growth and discount rates and watch the result move. It uses an example cash flow, not company accounts.', status: 'Preview' },
  { icon: BookOpen, title: 'AI research memos', text: 'Written explanations where each statement points to a filing or a calculation.', status: 'Planned' },
  { icon: Layers3, title: 'Portfolio and alerts', text: 'Track holdings, concentration and changes in the evidence behind them.', status: 'Planned' },
  { icon: Network, title: 'Neuro-symbolic research', text: 'Machine-learned patterns, checked against financial evidence and explicit rules.', status: 'Planned' },
];

const steps: { title: string; text: string; status: Status }[] = [
  { title: '1. Evidence', text: 'Collect company figures and prices, with their source, date and units. Today this holds sample prices only.', status: 'Preview' },
  { title: '2. Rules', text: 'Fixed formulas in code check the evidence. The Shariah screening rules run today, and a company with a missing figure cannot pass.', status: 'Available' },
  { title: '3. Explanation', text: 'AI will put the result into plain language and link each statement to its evidence. It will not calculate the numbers.', status: 'Planned' },
];

const homeQuestions = ['What is NS-AFIA?', 'What works today?', 'Does it execute trades?', 'How is data verified?', 'Is it free, and how do plans work?'];

export default function Homepage() {
 return <>
  <section className="site-hero">
    <VideoBackground src="/videos/psx-research-motion.mp4" poster="/images/psx-research.webp"/>
    <div className="site-width hero-content"><div className="hero-copy">
      <div className="hero-kicker"><span/>PAKISTAN EQUITY RESEARCH</div>
      <h1>Research Pakistan’s <em>equity markets.</em></h1>
      <p>Study PSX companies, see exactly how a Shariah screen is worked out, and know what evidence is missing before you draw a conclusion.</p>
      <div className="hero-actions">
        <Link className="site-button" href="/register">Get started <ArrowUpRight size={19} aria-hidden="true"/></Link>
        <a className="site-button secondary" href="#platform"><CirclePlay size={19} aria-hidden="true"/> See the preview</a>
      </div>
    </div></div>
  </section>

  <section className="trust-strip" aria-label="Our principles"><ul className="site-width">{promises.map(([title, text]) => <li key={title}><strong>{title}</strong><span>{text}</span></li>)}</ul></section>

  <section className="site-width home-section split">
    <div className="split-copy"><h2>What NS-AFIA is</h2><p>A research platform for the Pakistan Stock Exchange, built so that you can check every result yourself.</p><Link className="text-link" href="/product">Product overview</Link></div>
    <ul className="point-list">{points.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ul>
  </section>

  <section className="site-width home-section" id="platform">
    <header className="section-intro"><h2>See how it is laid out</h2><p>These are drawings of the main screens, using made-up company names and no real figures.</p></header>
    <Showcase/>
  </section>

  <section className="site-width home-section">
    <header className="section-intro"><h2>What you can use, and what is coming</h2>
      <ul className="status-key"><li><StatusLabel status="Available"/> Works today</li><li><StatusLabel status="Preview"/> Works, with sample or incomplete data</li><li><StatusLabel status="Planned"/> Not built yet</li></ul>
    </header>
    <div className="feature-grid">{capabilities.map(({icon:Icon,title,text,status}) => <article className="feature-card" key={title}><div className="feature-top"><Icon size={24} aria-hidden="true"/><StatusLabel status={status}/></div><h3>{title}</h3><p>{text}</p></article>)}</div>
  </section>

  <section className="site-width home-section">
    <header className="section-intro"><h2>From evidence to explanation</h2><p>Calculations come from fixed rules. AI is planned for the last step only, where it explains a result that already exists.</p></header>
    <ol className="step-list">{steps.map(({title,text,status}) => <li key={title} data-status={status}><div className="step-head"><h3>{title}</h3><StatusLabel status={status}/></div><p>{text}</p></li>)}</ol>
  </section>

  <div className="home-band"><section className="site-width home-section split">
    <div className="split-copy"><h2>Shariah screening that shows its working</h2>
      <p>A company meets the screen only when all six tests have the evidence they need and pass. If anything is missing, the result is “insufficient evidence”.</p>
      <p>The tests follow the PSX KMI-30 brochure of September 2026. The result is NS-AFIA’s own calculation, not a religious ruling or an official PSX or KMI-30 status. A person must review what business a company is in; no such review is recorded yet.</p>
      <p>Company accounts are not loaded yet, so companies in the workspace show insufficient evidence today.</p>
    </div>
    <ScreeningExample/>
  </section></div>

  <section className="site-width home-section">
    <header className="section-intro"><h2>Free to start. Paid plans come later.</h2></header>
    <ul className="plan-row">{plans.map(({name,price}) => <li key={name}><span>{name}</span><strong>{formatPrice(price)}</strong><span>{price === 0 ? 'No payment needed' : price === null ? 'Planned' : 'per month, proposed'}</span></li>)}</ul>
    <p className="plan-note">Paid plans are in early access and cannot be bought yet. Prices may change. <Link className="text-link" href="/pricing">Compare plans</Link></p>
  </section>

  <section className="site-width home-section split">
    <div className="split-copy"><h2>Common questions</h2><Link className="text-link" href="/faq">All questions</Link></div>
    <FaqList items={homeQuestions.flatMap(wanted => questions.filter(([question]) => question === wanted))}/>
  </section>

  <section className="site-width home-section"><div className="site-callout"><div><h2>Look around before you sign up</h2><p>Walk through the preview, or tell us what you research and ask for early access.</p></div>
    <div className="callout-actions"><Link className="site-button" href="/demo">Open the demo <ArrowRight size={18} aria-hidden="true"/></Link><Link className="site-button secondary" href="/contact?type=Investor">Get early access</Link></div></div></section>
 </>;
}
