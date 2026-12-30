import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { publicContent, questions } from '@/components/public-site/content';
import { Pricing } from '@/components/public-site/pricing';
import { Contact } from '@/components/public-site/contact';
import { FaqList } from '@/components/public-site/faq-list';
import { FaqStructuredData } from '@/components/public-site/faq-structured-data';
import { Showcase } from '@/components/public-site/showcase';

type Props = { params: Promise<{ page: string[] }> };
export const dynamicParams = false;
// /product has its own page beside this one.
export function generateStaticParams() { return Object.keys(publicContent).filter(page => page !== 'product').map(page => ({ page: page.split('/') })); }
export async function generateMetadata({params}: Props): Promise<Metadata> {
 const slug=(await params).page.join('/'), page=publicContent[slug];
 if (!page) return {};
 return { title:page.title, description:page.intro, alternates:{canonical:'/'+slug}, ...(process.env.NEXT_PUBLIC_SITE_URL && {openGraph:{title:page.title,description:page.intro,url:'/'+slug,images:['/images/psx-research.webp']}}) };
}

export default async function PublicPage({params}:Props) {
 const slug=(await params).page.join('/'), page=publicContent[slug];
 if(!page) notFound();
 return <section className="site-width inner-page"><span className="section-label">{slug.replace(/\//g,' / ').replace(/-/g,' ').toUpperCase()}</span><h1 className="inner-title">{page.title}</h1><p className="inner-lead">{page.intro}</p>
  {slug==='pricing'&&<Pricing/>}{slug==='contact'&&<Contact/>}
  {slug==='faq'&&<><FaqList items={questions} headingLevel={2}/><FaqStructuredData items={questions}/></>}
  {slug==='demo'&&<Showcase/>}
  {page.cards&&<div className="inner-grid mt-8">{page.cards.map(([title,text,href])=><article className="inner-card" key={title}><h2>{title}</h2><p>{text}</p>{href&&<Link href={href}>Explore {title.toLowerCase()} →</Link>}</article>)}</div>}
 </section>;
}
