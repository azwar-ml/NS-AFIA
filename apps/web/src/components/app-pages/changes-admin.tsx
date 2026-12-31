'use client';

import { useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { Card, DataTable, EmptyState, ErrorState, LoadingBlock, PageHeader, Pagination } from '@/components/app/kit';
import { useAdminChanges } from '@/hooks/useApi';
import { apiErrorStatus } from '@/lib/api';
import { formatDate, planLabel, roleName, type Role } from './labels';
import './app-pages.css';

const PAGE_SIZE = 20;
const FIELD_NAMES: Record<string, string> = { role: 'Role', tier: 'Plan' };
/** The stored value in the words the rest of the app uses. An unknown value is shown as it is. */
const valueName = (field: string, value: string) => (field === 'tier' ? planLabel(value) : field === 'role' ? roleName(value as Role) : value);

/** /admin/changes: who changed whose plan or role, the old and new value, and when. Read only. */
export function ChangesAdmin() {
  const [page, setPage] = useState(1);
  const changes = useAdminChanges(page, PAGE_SIZE);
  const refused = apiErrorStatus(changes.error) === 403;
  const data = changes.data;

  return <div className="app-stack">
    <PageHeader eyebrow="Administration" title="Record of changes"
      description="Every change to a person's plan or role: who made it, the old and new value, and when. The record cannot be edited or deleted here."/>
    <Card flush>
      {changes.isPending && <div className="ap-pad"><LoadingBlock label="Loading the record" lines={5}/></div>}
      {changes.isError && <div className="ap-pad"><ErrorState
        title={refused ? 'You do not have access to this screen' : 'The record could not be loaded'}
        text={refused ? 'Only an administrator can read the record of changes.' : 'The service did not answer. Nothing is shown in its place.'}
        onRetry={refused ? undefined : () => { void changes.refetch(); }}/></div>}
      {data && data.items.length === 0 && <div className="ap-pad"><EmptyState title="No changes yet" text="A row appears here each time a super administrator changes a plan or a role."/></div>}
      {data && data.items.length > 0 && <>
        <p className="ap-scroll-hint" style={{ paddingTop: 'var(--space-3)' }}><ArrowLeftRight size={14} aria-hidden="true"/>Scroll the table sideways to see every column.</p>
        <DataTable caption="Changes to plans and roles, newest first" hideCaption minWidth={760}>
          <thead><tr>
            <th scope="col">When</th><th scope="col">Changed by</th><th scope="col">Person</th>
            <th scope="col">What</th><th scope="col">From</th><th scope="col">To</th>
          </tr></thead>
          <tbody>{data.items.map(row => <tr key={row.id}>
            <td>{formatDate(row.createdAt, true)}</td>
            <td>{row.actorEmail}</td>
            <th scope="row">{row.targetEmail}</th>
            <td>{FIELD_NAMES[row.field] ?? row.field}</td>
            <td>{valueName(row.field, row.oldValue)}</td>
            <td>{valueName(row.field, row.newValue)}</td>
          </tr>)}</tbody>
        </DataTable>
        <div className="ap-pad"><Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage}/></div>
      </>}
    </Card>
  </div>;
}
