import type { Metadata } from 'next';
import Link from 'next/link';
import { ResearchBrowser } from '@/components/research/index/research-browser';
import { getAllArticles, getCategories } from '@/lib/research';
import '@/components/research/research-index.css';

const title = 'Research on the Pakistan Stock Exchange';
const description = 'Articles on policy, market structure, sectors, institutional flows, listed companies and the basics of reading the market. Each one names its sources.';

export const metadata: Metadata = {
  title: 'Research',
  description,
  alternates: { canonical: '/research' },
  ...(process.env.NEXT_PUBLIC_SITE_URL && { openGraph: { type: 'website', title, description, url: '/research', images: ['/images/psx-research.webp'] } }),
};

export default function ResearchIndexPage() {
  const articles = getAllArticles();
  const categories = getCategories();
  return (
    <section className="site-width inner-page research-index">
      <span className="section-label">RESEARCH</span>
      <h1 className="inner-title">{title}</h1>
      <p className="inner-lead">{description}</p>
      <p className="research-method"><Link className="text-link" href="/research/methodology">How we do research</Link></p>

      {articles.length > 0
        ? <ResearchBrowser articles={articles} categories={categories}/>
        : <p className="research-problem" role="status">No articles are published yet.</p>}

      <section className="research-categories" aria-labelledby="research-categories-title">
        <h2 id="research-categories-title">Browse by category</h2>
        <ul className="research-category-list">
          {categories.map(category => (
            <li key={category.slug}>
              <Link className="research-category-link" href={`/research/${category.slug}`}>
                <h3>{category.label}</h3>
                <p>{category.description}</p>
                <span className="research-category-count">{category.count === 1 ? '1 article' : `${category.count} articles`}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </section>
  );
}
