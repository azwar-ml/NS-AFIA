import type { Metadata } from 'next';
import { PageHeader, PlannedState, StatusPill } from '@/components/app/kit';
import { MarketTable } from '@/components/market/market-table';
import { getMarketSnapshot } from '@/lib/market';

export const metadata: Metadata = { title: 'Market' };
// Rendered on request for the signed-in person. The PSX reading itself is saved once per trading day and reused here.
export const dynamic = 'force-dynamic';

/**
 * /market-overview: the daily KSE-100 table. Its numbers come only from getMarketSnapshot(), which reads PSX once a
 * trading day. The old list of every company with prices is gone: those prices were test data.
 */
export default async function MarketsPage() {
  const snapshot = await getMarketSnapshot();
  return <div className="app-stack">
    <PageHeader title="Market" eyebrow={<StatusPill status="Available"/>}
      description="The largest companies in the KSE-100 index of the Pakistan Stock Exchange (PSX), with the latest daily reading."/>
    <MarketTable snapshot={snapshot}/>
    <PlannedState title="Every PSX company" text="A searchable list of all listed companies, with prices and sectors, is planned. Until then only the table above is shown."/>
  </div>;
}
