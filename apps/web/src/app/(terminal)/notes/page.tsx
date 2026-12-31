import type { Metadata } from 'next';
import { loadSnapshot } from '@/components/app/home-data';
import { NotesView } from '@/components/app-pages/notes-view';
import { companySymbols } from '@/lib/market/company';

export const metadata: Metadata = { title: 'Notes' };

/** Notes come from the API in the browser. The server only says which symbols have a company page to link to. */
export default async function NotesPage() {
  const snapshot = await loadSnapshot();
  return <NotesView companyPages={snapshot ? companySymbols(snapshot) : []}/>;
}
