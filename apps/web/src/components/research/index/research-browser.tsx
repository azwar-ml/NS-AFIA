'use client';

import { Search } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import type { ResearchArticleMeta, ResearchCategory, ResearchCategorySlug } from '@/lib/research/types';
import { ArticleCard } from '../article-card';
import '../research-index.css';

type Filter = ResearchCategorySlug | 'all';

/** Everything the search box looks through for one article, in lower case. */
function searchText(article: ResearchArticleMeta) {
  return [article.title, article.summary, article.categoryLabel, article.sector ?? '', ...article.tickers, ...article.tags].join(' \n ').toLowerCase();
}

const countLabel = (count: number) => (count === 1 ? '1 article' : `${count} articles`);

/** How many cards the list shows before the reader asks for more. Twelve is four rows on a desktop and a short scroll on a phone. */
const PAGE_SIZE = 12;

/**
 * The list on /research. The server sends every article, newest first, so the page is complete before
 * JavaScript arrives. The category buttons and the search box then narrow the list in the browser.
 */
export function ResearchBrowser({ articles, categories }: { articles: ResearchArticleMeta[]; categories: ResearchCategory[] }) {
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const searchId = useId();
  const hintId = useId();

  const indexed = useMemo(() => articles.map(article => ({ article, text: searchText(article) })), [articles]);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  // The search comes first. The category buttons count what the search found, so a button never
  // promises more articles than it will show.
  const matched = indexed.filter(({ text }) => words.every(word => text.includes(word))).map(({ article }) => article);
  const shown = filter === 'all' ? matched : matched.filter(article => article.category === filter);
  const matchedIn = (slug: ResearchCategorySlug) => matched.filter(article => article.category === slug).length;

  const narrowed = filter !== 'all' || words.length > 0;
  const category = categories.find(item => item.slug === filter);
  const reset = () => { setFilter('all'); setQuery(''); setLimit(PAGE_SIZE); };
  // A new search or category starts again from the first twelve.
  const choose = (next: Filter) => { setFilter(next); setLimit(PAGE_SIZE); };
  const search = (next: string) => { setQuery(next); setLimit(PAGE_SIZE); };

  const status = (shown.length ? countLabel(shown.length) : 'No articles')
    + (category ? ` in ${category.label}` : '')
    + (words.length ? ` for “${query.trim()}”` : '');

  // The newest article leads the page until the reader narrows the list.
  const [featured, ...rest] = shown;
  const lead = narrowed ? undefined : featured;
  const list = lead ? rest : shown;
  const hidden = Math.max(0, list.length - limit);

  return (
    <div className="research-browser">
      <div className="research-tools">
        <form className="research-search" role="search" onSubmit={event => event.preventDefault()}>
          <label className="research-hidden" htmlFor={searchId}>Search research</label>
          <Search size={18} aria-hidden="true"/>
          <input id={searchId} type="search" name="q" value={query} onChange={event => search(event.target.value)}
            placeholder="Title, company, sector or topic" autoComplete="off" enterKeyHint="search" aria-describedby={hintId}/>
          <span className="research-hidden" id={hintId}>The list below updates as you type.</span>
        </form>
        <div className="research-filters" role="group" aria-label="Filter by category">
          <button type="button" aria-pressed={filter === 'all'} onClick={() => choose('all')}>All <span className="research-filter-count">{matched.length}</span></button>
          {categories.map(item => (
            <button type="button" key={item.slug} data-category={item.slug} aria-pressed={filter === item.slug} onClick={() => choose(item.slug)}>
              {item.label} <span className="research-filter-count">{matchedIn(item.slug)}</span>
            </button>
          ))}
        </div>
      </div>

      <section className="research-results" aria-labelledby={`${searchId}-results`}>
        <h2 className="research-hidden" id={`${searchId}-results`}>Articles</h2>
        <p className="research-status"><strong role="status" aria-live="polite" aria-atomic="true" data-testid="research-count">{status}</strong>{shown.length > 0 && <span>Newest first</span>}</p>
        {shown.length === 0 && (
          <div className="research-empty" data-testid="research-empty">
            <h2>No articles match your search</h2>
            <p>Try a shorter word, a company name or a ticker. You can also clear the search and see every article.</p>
            <button type="button" className="site-button secondary" onClick={reset}>Show all articles</button>
          </div>
        )}
        {lead && <ArticleCard article={lead} headingLevel={3} featured/>}
        {/* Every card is in the page, so links work without JavaScript. Cards past the limit are only hidden. */}
        {list.length > 0 && <ul className="research-grid">{list.map((article, index) => <li key={article.href} hidden={index >= limit}><ArticleCard article={article} headingLevel={3}/></li>)}</ul>}
        {/* Without JavaScript the button cannot work, so every card is shown. */}
        <noscript><style>{'.research-grid > li[hidden]{display:grid}.research-more{display:none}'}</style></noscript>
        {hidden > 0 && (
          <p className="research-more">
            <button type="button" className="site-button secondary" data-testid="research-more" onClick={() => setLimit(limit + PAGE_SIZE)}>
              Show {Math.min(PAGE_SIZE, hidden)} more {Math.min(PAGE_SIZE, hidden) === 1 ? 'article' : 'articles'}
            </button>
            <span>{hidden} not shown yet</span>
          </p>
        )}
      </section>
    </div>
  );
}
