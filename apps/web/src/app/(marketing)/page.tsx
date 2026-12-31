import Link from 'next/link';
import { ArrowUpRight, BarChart3, BookOpen, Building2, CirclePlay, Layers3, Library, ScanLine, type LucideIcon } from 'lucide-react';
import { AssistantPreview } from '@/components/public-site/assistant-preview';
import { questions } from '@/components/public-site/content';
import { FaqList } from '@/components/public-site/faq-list';
import { Pricing } from '@/components/public-site/pricing';
import { walkthrough } from '@/components/public-site/site-config';
import { StatusLabel, type Status } from '@/components/public-site/status-label';
import { TopStocks } from '@/components/public-site/top-stocks';
import { LatestResearch } from '@/components/research/latest-research';
import { VideoBackground } from '@/components/public-site/video-background';
import { WalkthroughVideo } from '@/components/public-site/walkthrough-video';

export const metadata={alternates:{canonical:'/'}};

// The page may be rebuilt every 15 minutes. The stock table still reuses the one PSX reading saved for the trading day.
export const revalidate = 900;

const capabilities: { icon: LucideIcon; title: string; text: string; status: Status }[] = [
  { icon: Building2, title: 'Daily market table', text: 'The 15 largest KSE-100 companies, with prices read from PSX once every trading day.', status: 'Available' },
  { icon: Library, title: 'Research library', text: 'Articles on the economy, sectors, companies and how the market works.', status: 'Available' },
  { icon: ScanLine, title: 'Shariah screening', text: 'Six tests with fixed limits. The rules work; company accounts are not loaded yet.', status: 'Preview' },
  { icon: BarChart3, title: 'Valuation tool', text: 'Change growth and discount rates and watch the result move. It uses an example cash flow, not company accounts.', status: 'Preview' },
  { icon: BookOpen, title: 'AI research memos', text: 'Written explanations where each statement points to a filing or a calculation.', status: 'Planned' },
  { icon: Layers3, title: 'Portfolio and alerts', text: 'Track holdings, concentration and changes in the evidence behind them.', status: 'Planned' },
];

// Eight on the homepage; /faq has them all.
const homeQuestions = ['What is NS-AFIA?', 'What works today?', 'Who is it for?', 'Does it support Pakistan equities?', 'Does it execute trades?', 'How is data verified?', 'Is it free, and how do plans work?', 'How are accounts secured?'];

// Order: hero, top 15 stocks, latest research, walkthrough video, what works today, pricing, questions, research assistant.
// The other sections live on /product.
export default function Homepage() {
 return <>
  <section className="site-hero">
    <VideoBackground src="/videos/psx-hero-1080.mp4" mobileSrc="/videos/psx-hero-720.mp4" poster="/images/psx-hero-poster.webp"/>
    <div className="site-width hero-content"><div className="hero-copy">
      <div className="hero-kicker"><span/>PAKISTAN EQUITY RESEARCH</div>
      <h1>Research Pakistan’s <em>equity markets.</em></h1>
      <p>Study PSX companies, check the numbers behind them, and know what evidence is missing before you draw a conclusion.</p>
      <div className="hero-actions">
        <Link className="site-button" href="/register">Get started <ArrowUpRight size={19} aria-hidden="true"/></Link>
        {walkthrough.src
          ? <a className="site-button secondary" href="#walkthrough"><CirclePlay size={19} aria-hidden="true"/> Watch the walkthrough</a>
          : <Link className="site-button secondary" href="/product#platform"><CirclePlay size={19} aria-hidden="true"/> See the preview</Link>}
      </div>
    </div></div>
  </section>

  <TopStocks/>

  <LatestResearch/>

  <WalkthroughVideo {...walkthrough}/>

  <section className="site-width home-section" id="today" data-reveal="" aria-labelledby="today-title">
    <header className="section-intro"><h2 id="today-title">What works today</h2>
      <p>Every feature is marked, so you know what you would be signing up for.</p>
      <ul className="status-key"><li><StatusLabel status="Available"/> Works today</li><li><StatusLabel status="Preview"/> Works, with example or incomplete data</li><li><StatusLabel status="Planned"/> Not built yet</li></ul>
    </header>
    <div className="feature-grid">{capabilities.map(({icon:Icon,title,text,status}) => <article className="feature-card" key={title}><div className="feature-top"><Icon size={24} aria-hidden="true"/><StatusLabel status={status}/></div><h3>{title}</h3><p>{text}</p></article>)}</div>
    <p className="section-more"><Link className="text-link" href="/product">How NS-AFIA works</Link></p>
  </section>

  <section className="site-width home-section" id="pricing" data-reveal="" aria-labelledby="pricing-title">
    <header className="section-intro"><h2 id="pricing-title">Free to start. Paid plans come later.</h2></header>
    <Pricing headingLevel={3} comparison={false}/>
    <p className="section-more"><Link className="text-link" href="/pricing">Compare every feature</Link></p>
  </section>

  <section className="site-width home-section split" id="questions" data-reveal="" aria-labelledby="questions-title">
    <div className="split-copy"><h2 id="questions-title">Common questions</h2><p>Short answers about what NS-AFIA does and what it does not do yet.</p><Link className="text-link" href="/faq">All questions</Link></div>
    <FaqList items={homeQuestions.flatMap(wanted => questions.filter(([question]) => question === wanted))}/>
  </section>

  <AssistantPreview/>
 </>;
}
