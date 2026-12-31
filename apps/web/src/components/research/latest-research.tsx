import Link from 'next/link';
import { getAllArticles } from '@/lib/research';
import { ArticleCard } from './article-card';
import './research-index.css';

/** Homepage section: the three newest research articles. Read from the article files at build time, not from the API. */
export function LatestResearch() {
  const articles = getAllArticles().slice(0, 3);
  return (
    <section className="site-width home-section" id="latest-research" data-reveal="" aria-labelledby="latest-research-title">
      <header className="section-intro">
        <h2 id="latest-research-title">Latest research</h2>
        <p>Articles on policy, sectors, listed companies and how the market works. Each one names its sources.</p>
      </header>
      {articles.length > 0
        ? <ul className="research-grid is-row">{articles.map(article => <li key={article.href}><ArticleCard article={article} headingLevel={3}/></li>)}</ul>
        : <p className="research-problem" role="status">No articles are published yet.</p>}
      <p className="section-more"><Link className="text-link" href="/research">All research</Link></p>
    </section>
  );
}
