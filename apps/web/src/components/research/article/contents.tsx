import { List } from 'lucide-react';
import type { ResearchHeading } from '@/lib/research/types';

function ContentsList({ headings }: { headings: ResearchHeading[] }) {
  return (
    <ol className="ra-toc-list">
      {headings.map((heading) => (
        <li key={heading.id} data-level={heading.level}>
          <a href={`#${heading.id}`}>{heading.text}</a>
        </li>
      ))}
    </ol>
  );
}

/**
 * The contents list. On wide screens it sits beside the text and stays in view.
 * On phones it is a closed "On this page" block above the text. CSS shows one of the two.
 */
export function ArticleContents({ headings }: { headings: ResearchHeading[] }) {
  if (headings.length < 2) return null;
  return (
    <>
      <nav className="ra-toc ra-toc-wide" aria-labelledby="ra-toc-wide-title" data-testid="article-contents">
        <p className="ra-toc-title" id="ra-toc-wide-title">On this page</p>
        <ContentsList headings={headings} />
      </nav>
      <details className="ra-toc ra-toc-narrow" data-testid="article-contents-narrow">
        <summary>
          <List size={18} aria-hidden="true" />
          <span>On this page</span>
        </summary>
        <nav aria-label="On this page">
          <ContentsList headings={headings} />
        </nav>
      </details>
    </>
  );
}
