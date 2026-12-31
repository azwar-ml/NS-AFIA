import type { Metadata } from 'next';
import { loadSnapshot } from '@/components/app/home-data';
import { WatchlistView } from '@/components/app-pages/watchlist-view';

export const metadata: Metadata = { title: 'Watchlist' };

/** The list comes from the API in the browser. Prices come from the saved PSX reading, read here on the server. */
export default async function WatchlistPage() {
  return <WatchlistView snapshot={await loadSnapshot()}/>;
}
