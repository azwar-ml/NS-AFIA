import Link from 'next/link';
import { formatResearchDate, readingTimeLabel } from '@/lib/research/format';
import type { ResearchArticleMeta } from '@/lib/research/types';
import { ArticleCover } from './cover';
import './research-index.css';

/**
 * One article in a list. The title is the only link; its hit area is stretched over the whole card,
 * so the card is easy to click and a screen reader still hears one link per article.
 * `featured` gives the wide layout used at the top of /research.
 */
export function ArticleCard({ article, headingLevel = 3, featured = false }: { article: ResearchArticleMeta; headingLevel?: 2 | 3; featured?: boolean }) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <article className={featured ? 'research-card is-featured' : 'research-card'}>
      <ArticleCover className="research-card-cover" category={article.category} title={article.title}/>
      <div className="research-card-body">
        <p className="research-card-category">{featured ? `Newest · ${article.categoryLabel}` : article.categoryLabel}</p>
        <Heading className="research-card-title"><Link href={article.href}>{article.title}</Link></Heading>
        <p className="research-card-summary">{article.summary}</p>
        <p className="research-card-meta">
          <time dateTime={article.date}>{formatResearchDate(article.date)}</time>
          <span aria-hidden="true">·</span>
          <span>{readingTimeLabel(article.readingMinutes)}</span>
        </p>
      </div>
    </article>
  );
}
