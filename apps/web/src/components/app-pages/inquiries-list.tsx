'use client';

import { useState } from 'react';
import { Search } from 'lucide-react';
import { Badge, Button, Card, EmptyState, ErrorState, LoadingBlock, TextInput } from '@/components/app/kit';
import type { ContactInquiry } from '@/types/api';
import { formatDate } from './labels';
import './app-pages.css';

export interface InquiriesListProps {
  inquiries: ContactInquiry[];
  status: 'loading' | 'error' | 'ready';
  errorTitle?: string;
  errorText?: string;
  onRetry?: () => void;
}

/** Messages sent through the contact form, newest first, with a search over everything in them. */
export function InquiriesList({ inquiries, status, errorTitle, errorText, onRetry }: InquiriesListProps) {
  const [search, setSearch] = useState('');
  const text = search.trim().toLowerCase();
  const shown = text
    ? inquiries.filter(row => [row.name, row.email, row.organization ?? '', row.type, row.message].some(value => value.toLowerCase().includes(text)))
    : inquiries;

  return <Card flush>
    <form className="ap-toolbar" role="search" aria-label="Find messages" onSubmit={event => event.preventDefault()}>
      <label className="ap-search">
        <span className="app-visually-hidden">Search messages</span>
        <Search size={18} aria-hidden="true"/>
        <TextInput type="search" name="search" placeholder="Search messages" value={search} maxLength={120} autoComplete="off" onChange={event => setSearch(event.target.value)}/>
      </label>
      {status === 'ready' && <p className="app-small app-muted" aria-live="polite">{shown.length} of {inquiries.length} shown</p>}
    </form>
    <div className="ap-pad">
      {status === 'loading' && <LoadingBlock label="Loading messages" lines={5}/>}
      {status === 'error' && <ErrorState title={errorTitle ?? 'Messages could not be loaded'} text={errorText ?? 'The service did not answer. No messages are shown in their place.'} onRetry={onRetry}/>}
      {status === 'ready' && inquiries.length === 0 && <EmptyState title="No messages yet" text="Messages sent through the contact form appear here."/>}
      {status === 'ready' && inquiries.length > 0 && shown.length === 0 && <EmptyState title="No message matches this search" text="Try fewer or different words."
        action={<Button size="sm" onClick={() => setSearch('')}>Clear search</Button>}/>}
      {status === 'ready' && shown.length > 0 && <ul className="ap-messages">{shown.map(row => <li key={row.id}>
        <div className="ap-message-head">
          <div><strong>{row.name}</strong><a className="app-link" href={`mailto:${row.email}`}>{row.email}</a>{row.organization && <span>{row.organization}</span>}</div>
          <div className="ap-message-meta"><Badge>{row.type}</Badge>{row.createdAt && <time dateTime={row.createdAt}>{formatDate(row.createdAt, true)}</time>}</div>
        </div>
        <p>{row.message}</p>
      </li>)}</ul>}
    </div>
    {status === 'ready' && inquiries.length >= 100 && <p className="ap-foot app-small app-muted">Only the newest 100 messages are shown.</p>}
  </Card>;
}
