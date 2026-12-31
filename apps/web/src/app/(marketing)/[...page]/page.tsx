import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { publicContent, questions, type PageCard } from '@/components/public-site/content';
import { Pricing } from '@/components/public-site/pricing';
import { Contact } from '@/components/public-site/contact';
import { FaqList } from '@/components/public-site/faq-list';
import { FaqStructuredData } from '@/components/public-site/faq-structured-data';
import { glossaryTerms } from '@/components/public-site/glossary';
import { Showcase } from '@/components/public-site/showcase';
import { StatusLabel } from '@/components/public-site/status-label';
import { TopStocks } from '@/components/public-site/top-stocks';

type Props = { params: Promise<{ page: string[] }> };
export const dynamicParams = false;
// /markets shows the daily PSX reading, so pages here are rebuilt as often as the homepage.
export const revalidate = 900;
// /product has its own page beside this one.
export function generateStaticParams() { return Object.keys(publicContent).filter(page => page !== 'product').map(page => ({ page: page.split('/') })); }
export async function generateMetadata({params}: Props): Promise<Metadata> {
 const slug=(await params).page.join('/'), page=publicContent[slug];
 if (!page) return {};
 return { title:page.title, description:page.intro, alternates:{canonical:'/'+slug}, ...(process.env.NEXT_PUBLIC_SITE_URL && {openGraph:{title:page.title,description:page.intro,url:'/'+slug,images:['/images/psx-research.webp']}}) };
}

function Cards({ cards }: { cards: PageCard[] }) {
 return <div className="inner-grid">{cards.map(([title, text, href, linkText, status]) => <article className="inner-card" key={title}>
  {status && <StatusLabel status={status}/>}
  <h2>{title}</h2><p>{text}</p>
  {href && <Link href={href}>{linkText ?? title} <span aria-hidden="true">→</span></Link>}
 </article>)}</div>;
}

/** Every term on one page. Each has its own address, /glossary#term, so the question box can link to it. */
function Glossary() {
 return <div className="inner-grid mt-8" data-glossary>{glossaryTerms.map(item => <article className="inner-card" id={item.slug} key={item.slug} style={{scrollMarginTop:'6rem'}}>
  <h2>{item.term}</h2><p>{item.meaning}</p><p><strong>Limit:</strong> {item.limit}</p>
 </article>)}</div>;
}

export default async function PublicPage({params}:Props) {
 const slug=(await params).page.join('/'), page=publicContent[slug];
 if(!page) notFound();
 const head = <>
  <span className="section-label">{slug.replace(/\//g,' / ').replace(/-/g,' ').toUpperCase()}</span>
  <h1 className="inner-title">{page.title}</h1>
  {page.note && <p className="inner-note">{page.note}</p>}
  <p className="inner-lead">{page.intro}</p>
 </>;
 // Markets: the page title, then the same price table as the homepage, then what else is covered.
 if (slug === 'markets') return <>
  <section className="site-width inner-page page-head">{head}</section>
  <TopStocks/>
  {page.cards && <section className="site-width inner-after" aria-label="Coverage"><Cards cards={page.cards}/></section>}
 </>;
 return <section className="site-width inner-page">{head}
  {page.points && <ul className="inner-points">{page.points.map(point => <li key={point}>{point}</li>)}</ul>}
  {slug==='pricing'&&<Pricing/>}{slug==='contact'&&<Contact/>}
  {slug==='faq'&&<><FaqList items={questions} headingLevel={2}/><FaqStructuredData items={questions}/></>}
  {slug==='glossary'&&<Glossary/>}
  {slug==='demo'&&<Showcase/>}
  {page.cards&&<div className="mt-8"><Cards cards={page.cards}/></div>}
 </section>;
}
