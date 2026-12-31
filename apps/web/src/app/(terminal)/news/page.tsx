'use client';

import { ExternalLink } from 'lucide-react';
import { Card, EmptyState, ErrorState, LoadingBlock, PageHeader, PlannedState, StatusPill } from '@/components/app/kit';
import { useMarketNews } from '@/hooks/useApi';
import { apiErrorStatus } from '@/lib/api';
import { formatDate } from '@/components/app-pages/labels';
import '@/components/app-pages/app-pages.css';

interface Headline { title?: string; description?: string | null; source?: string; url?: string; publishedAt?: string }

const safeUrl = (url: string | undefined) => (url && /^https?:\/\//i.test(url) ? url : null);

function Headlines() {
  const news = useMarketNews();
  if (news.isPending) return <LoadingBlock label="Loading headlines" lines={5}/>;
  if (news.isError) {
    const status = apiErrorStatus(news.error);
    return <ErrorState title="Headlines could not be loaded"
      text={status === 503 ? 'The news source is not set up on this server. No headlines are shown in its place.' : 'The news source did not answer. No headlines are shown in its place.'}
      onRetry={() => { void news.refetch(); }}/>;
  }
  const items = (Array.isArray(news.data) ? news.data as Headline[] : []).filter(item => item.title && safeUrl(item.url));
  if (items.length === 0) return <EmptyState title="No headlines right now" text="The news source answered with nothing to show."/>;
  return <ul className="ap-news">{items.map((item, index) => <li key={`${item.url}-${index}`}>
    <a href={safeUrl(item.url)!} target="_blank" rel="noopener noreferrer">
      <h3>{item.title}</h3>
      {item.description && <p>{item.description}</p>}
      <div className="ap-news-meta"><span>{item.source || 'Source not named'}</span><span>{formatDate(item.publishedAt, true)}<ExternalLink size={13} aria-hidden="true"/><span className="app-visually-hidden">Opens in a new tab</span></span></div>
    </a>
  </li>)}</ul>;
}

/** /news: headlines from an outside news service, shown as they are. No mood or relevance score is added. */
export default function NewsPage() {
  return <div className="app-stack">
    <PageHeader title="News" eyebrow={<StatusPill status="Preview"/>}
      description="Recent headlines about the Pakistan Stock Exchange and Pakistan’s economy. Each one opens at its publisher."/>
    <Card title="Headlines" description="From NewsAPI, an outside news service. NS-AFIA does not write or check these articles.">
      <Headlines/>
    </Card>
    <PlannedState title="Economy figures" text="Interest rate, inflation and exchange rate figures will be shown here once they come from a source we can name and date. Nothing is shown until then."/>
  </div>;
}
