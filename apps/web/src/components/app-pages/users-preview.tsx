'use client';

import { useMemo, useState } from 'react';
import { PageHeader } from '@/components/app/kit';
import { Notice } from './notice';
import type { AdminAccount, AdminAccountChange } from '@/types/api';
import { UsersTable, type ChangeResult } from './users-table';
import { SAMPLE_ACCOUNTS, SAMPLE_ADMIN } from './sample-data';
import type { PlanId, Role } from './labels';

const PAGE_SIZE = 8;
const RANK: Record<Role, number> = { USER: 0, ADMIN: 1, SUPERADMIN: 2 };

/** The people screen with invented people held in the browser. It follows the same two refusals as the API. */
export function UsersPreview() {
  const [accounts, setAccounts] = useState<AdminAccount[]>(SAMPLE_ACCOUNTS);
  const [search, setSearch] = useState('');
  const [plan, setPlan] = useState<PlanId | ''>('');
  const [role, setRole] = useState<Role | ''>('');
  const [page, setPage] = useState(1);

  const matches = useMemo(() => {
    const text = search.trim().toLowerCase();
    return accounts.filter(account =>
      (!text || (account.name ?? '').toLowerCase().includes(text) || account.email.toLowerCase().includes(text))
      && (!plan || account.tier === plan) && (!role || account.role === role));
  }, [accounts, search, plan, role]);
  const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const current = Math.min(page, pages);

  async function change(account: AdminAccount, body: AdminAccountChange): Promise<ChangeResult> {
    if (body.role && account.id === SAMPLE_ADMIN.id && RANK[body.role] < RANK[account.role]) {
      return { ok: false, message: 'You cannot lower your own role. Ask another super administrator to do it.' };
    }
    if (body.role && account.role === 'SUPERADMIN' && body.role !== 'SUPERADMIN' && accounts.filter(row => row.role === 'SUPERADMIN').length === 1) {
      return { ok: false, message: 'This is the last super administrator. Give someone else that role first.' };
    }
    setAccounts(rows => rows.map(row => row.id === account.id ? { ...row, ...body } : row));
    return { ok: true };
  }

  return <div className="app-stack">
    <PageHeader eyebrow="Administration" title="Users" description="Everyone with an account. Search by name or email, or filter by plan and role."/>
    <Notice>This preview shows the screen as a super administrator sees it. {SAMPLE_ADMIN.name}, first in the list, stands for you. Changes stay in this browser tab.</Notice>
    <UsersTable accounts={matches.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)} total={matches.length} page={current} pageSize={PAGE_SIZE}
      search={search} plan={plan} role={role}
      onSearch={value => { setSearch(value); setPage(1); }} onPlan={value => { setPlan(value); setPage(1); }} onRole={value => { setRole(value); setPage(1); }} onPage={setPage}
      status="ready" canEdit onChange={change}/>
  </div>;
}
