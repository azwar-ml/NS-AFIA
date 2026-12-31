import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArticleCard } from '@/components/research/article-card';
import { getArticlesByCategory, getCategories } from '@/lib/research';
import '@/components/research/research-index.css';

type Props = { params: Promise<{ category: string }> };

// Only the categories in content/research/categories.json exist. Anything else is a 404.
export const dynamicParams = false;
export function generateStaticParams() {
  return getCategories().map(category => ({ category: category.slug }));
}

const countLabel = (count: number) => (count === 1 ? '1 article' : `${count} articles`);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category: slug } = await params;
  const category = getCategories().find(item => item.slug === slug);
  if (!category) return {};
  const title = `${category.label}: PSX research`;
  const url = `/research/${category.slug}`;
  return {
    title,
    description: category.description,
    alternates: { canonical: url },
    ...(process.env.NEXT_PUBLIC_SITE_URL && { openGraph: { type: 'website', title, description: category.description, url, images: ['/images/psx-research.webp'] } }),
  };
}

export default async function ResearchCategoryPage({ params }: Props) {
  const { category: slug } = await params;
  const categories = getCategories();
  const category = categories.find(item => item.slug === slug);
  if (!category) notFound();
  const articles = getArticlesByCategory(category.slug);
  return (
    <section className="site-width inner-page research-index" data-category={category.slug}>
      <nav className="research-crumbs" aria-label="Breadcrumb">
        <Link href="/research">Research</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{category.label}</span>
      </nav>
      <h1 className="inner-title">{category.label}</h1>
      <p className="inner-lead">{category.description}</p>
      <p className="research-status"><strong data-testid="research-count">{countLabel(articles.length)}</strong><span>Newest first</span></p>

      {articles.length > 0
        ? <ul className="research-grid">{articles.map(article => <li key={article.href}><ArticleCard article={article} headingLevel={2}/></li>)}</ul>
        : <p className="research-problem" role="status">No articles are published in this category yet.</p>}

      <nav className="research-more" aria-labelledby="research-more-title">
        <h2 id="research-more-title">More research</h2>
        <Link href="/research">All research <span>{categories.reduce((sum, item) => sum + item.count, 0)}</span></Link>
        {categories.filter(item => item.slug !== category.slug).map(item => <Link key={item.slug} href={`/research/${item.slug}`}>{item.label} <span>{item.count}</span></Link>)}
      </nav>
    </section>
  );
}
