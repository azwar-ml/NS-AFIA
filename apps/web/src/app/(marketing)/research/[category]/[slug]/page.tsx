import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BookOpen, CalendarDays, Clock, Database, Info } from 'lucide-react';
import { ArticleCard } from '@/components/research/article-card';
import { ArticleBody } from '@/components/research/article/article-body';
import { ArticleCompanies } from '@/components/research/article/companies';
import { ArticleContents } from '@/components/research/article/contents';
import { SafeLink } from '@/components/research/article/mdx-components';
import { getMarketSnapshot } from '@/lib/market';
import { companySymbols } from '@/lib/market/company';
import { getAllArticles, getArticle, getRelatedArticles } from '@/lib/research';
import { formatDataAsOf, formatResearchDate, readingTimeLabel } from '@/lib/research/format';
import type { ResearchArticle, ResearchHeading, ResearchSource } from '@/lib/research/types';
import '@/components/research/article.css';

type Props = { params: Promise<{ category: string; slug: string }> };

const BYLINE = 'NS-AFIA Research';
const CLOSING_LINE = 'Education and analysis, not investment advice.';
/** After this many days the page warns that its figures may be out of date. */
const STALE_AFTER_DAYS = 60;
/** How many article cards sit under an article. */
const RELATED_COUNT = 3;

// Rebuilt as often as the homepage, so a company symbol links to its page for as long as that page exists.
// The company list comes from the one PSX reading saved for the trading day: an article never asks PSX again.
export const revalidate = 900;

// Only the articles in content/research exist. Anything else is a 404.
export const dynamicParams = false;
export function generateStaticParams() {
  return getAllArticles().map((article) => ({ category: article.category, slug: article.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category, slug } = await params;
  const article = getArticle(category, slug);
  if (!article) return {};
  return {
    title: article.title,
    description: article.summary,
    authors: [{ name: BYLINE }],
    alternates: { canonical: article.href },
    openGraph: {
      type: 'article',
      title: article.title,
      description: article.summary,
      publishedTime: article.date,
      modifiedTime: article.updated ?? article.date,
      section: article.categoryLabel,
      authors: [BYLINE],
      ...(process.env.NEXT_PUBLIC_SITE_URL && { url: article.href, images: ['/images/psx-research.webp'] }),
    },
  };
}

/** schema.org Article data for search engines. It repeats only what the page shows. */
function ArticleStructuredData({ article }: { article: ResearchArticle }) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, '');
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: article.summary,
    datePublished: article.date,
    dateModified: article.updated ?? article.date,
    articleSection: article.categoryLabel,
    inLanguage: 'en',
    isAccessibleForFree: true,
    author: { '@type': 'Organization', name: BYLINE },
    publisher: { '@type': 'Organization', name: 'NS-AFIA' },
    ...(siteUrl && { mainEntityOfPage: `${siteUrl}${article.href}`, url: `${siteUrl}${article.href}` }),
  };
  // Escaping "<" means no title or summary can close the script tag.
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}

/** True when the date is more than STALE_AFTER_DAYS before the day the site was built. */
function isOlderThanLimit(isoDate: string) {
  const ageInDays = (Date.now() - Date.parse(`${isoDate}T00:00:00Z`)) / 86_400_000;
  return ageInDays > STALE_AFTER_DAYS;
}

const sameWords = (a: string, b: string) => {
  const plain = (text: string) => text.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim();
  return plain(a) === plain(b);
};

function SourceEntry({ source }: { source: ResearchSource }) {
  const detail = [source.publisher, source.publishedDate && `Published ${source.publishedDate}`].filter(Boolean).join(' · ');
  return (
    <li>
      {source.url ? <SafeLink href={source.url}>{source.name}</SafeLink> : source.name}
      {detail ? <span className="ra-source-detail">{detail}</span> : null}
      {source.note ? <span className="ra-source-detail">{source.note}</span> : null}
    </li>
  );
}

export default async function ResearchArticlePage({ params }: Props) {
  const { category, slug } = await params;
  const article = getArticle(category, slug);
  if (!article) notFound();

  const file = `content/research/articles/${article.category}/${article.slug}.mdx`;
  const lastChanged = article.updated ?? article.date;
  // An article the text already links to is not offered again in the cards under it.
  const linkedInText = new Set(Array.from(article.body.matchAll(/\]\((\/research\/[a-z0-9-]+\/[a-z0-9-]+)\/?(?:[#?][^)\s]*)?[)\s]/g), (match) => match[1]));
  const related = getRelatedArticles(article, RELATED_COUNT + linkedInText.size)
    .filter((item) => !linkedInText.has(item.href))
    .slice(0, RELATED_COUNT);

  // The front matter list is shown only when the text has no sources section of its own.
  const textHasSources = article.hasSourceBox || article.headings.some((heading) => /\bsources\b/i.test(heading.text));
  const showSourceList = !textHasSources && article.sources.length > 0;
  const contents: ResearchHeading[] = showSourceList
    ? [...article.headings, { id: 'article-sources', text: 'Sources', level: 2 }]
    : article.headings;

  const ownDisclaimer = article.disclaimer && !sameWords(article.disclaimer, CLOSING_LINE) ? article.disclaimer : null;

  // Symbols with a page under /markets. Asked for only when the article names a company.
  const companiesWithPage = new Set(article.tickers.length > 0 ? companySymbols(await getMarketSnapshot()) : []);

  return (
    <article className="site-width ra-page" data-category={article.category}>
      <ArticleStructuredData article={article} />

      <nav className="ra-crumbs" aria-label="Breadcrumb">
        <ol>
          <li><Link href="/research">Research</Link></li>
          <li><Link href={`/research/${article.category}`}>{article.categoryLabel}</Link></li>
          <li><span aria-current="page">{article.title}</span></li>
        </ol>
      </nav>

      <header className="ra-header">
        <Link className="ra-category" href={`/research/${article.category}`}>{article.categoryLabel}</Link>
        <h1 className="ra-title">{article.title}</h1>
        <p className="ra-summary">{article.summary}</p>
        <ul className="ra-meta">
          <li className="ra-byline" data-testid="article-byline">{BYLINE}</li>
          <li data-testid="article-date">
            <CalendarDays size={16} aria-hidden="true" />
            <span>Published <time dateTime={article.date}>{formatResearchDate(article.date)}</time></span>
          </li>
          {article.updated && article.updated !== article.date ? (
            <li><span>Updated <time dateTime={article.updated}>{formatResearchDate(article.updated)}</time></span></li>
          ) : null}
          {article.dataAsOf ? (
            <li data-testid="article-data-as-of">
              <Database size={16} aria-hidden="true" />
              <span>Data as of {formatDataAsOf(article.dataAsOf)}</span>
            </li>
          ) : null}
          <li data-testid="article-reading-time">
            <Clock size={16} aria-hidden="true" />
            <span>{readingTimeLabel(article.readingMinutes)}</span>
          </li>
        </ul>
        <ArticleCompanies tickers={article.tickers} withPage={companiesWithPage} />
        {isOlderThanLimit(lastChanged) ? (
          <p className="ra-stale" data-testid="article-stale">
            <Info size={16} aria-hidden="true" />
            <span>Figures in this article are from {formatResearchDate(lastChanged)}. Prices and data may have changed since.</span>
          </p>
        ) : null}
      </header>

      <div className="ra-layout">
        <ArticleContents headings={contents} />
        <div className="ra-main">
          <ArticleBody file={file} lineOffset={article.bodyLineOffset} source={article.body} format="mdx" headings={article.headings} />

          {showSourceList ? (
            <section className="ra-source-list" aria-labelledby="article-sources">
              <h2 id="article-sources"><BookOpen size={18} aria-hidden="true" />Sources</h2>
              <ol>{article.sources.map((source, index) => <SourceEntry key={index} source={source} />)}</ol>
            </section>
          ) : null}

          <div className="ra-closing" data-testid="article-closing">
            <p>{CLOSING_LINE}</p>
            {ownDisclaimer ? <p>{ownDisclaimer}</p> : null}
            <p>See <Link href="/research/methodology">how NS-AFIA Research works</Link>.</p>
          </div>
        </div>
      </div>

      {related.length > 0 ? (
        <section className="ra-related" aria-labelledby="article-related" data-testid="article-related">
          <h2 id="article-related">Related articles</h2>
          <ul className="ra-related-grid">
            {related.map((item) => <li key={item.href}><ArticleCard article={item} headingLevel={3} /></li>)}
          </ul>
          <Link className="text-link ra-related-more" href="/research">All research</Link>
        </section>
      ) : null}
    </article>
  );
}
