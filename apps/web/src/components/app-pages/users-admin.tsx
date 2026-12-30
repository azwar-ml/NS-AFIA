'use client';

import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/app/kit';
import { useAuth } from '@/context/AuthContext';
import { useAdminAccounts, useUpdateAdminAccount } from '@/hooks/useApi';
import { apiErrorMessage, apiErrorStatus } from '@/lib/api';
import type { AdminAccount, AdminAccountChange } from '@/types/api';
import { UsersTable, type ChangeResult } from './users-table';
import type { PlanId, Role } from './labels';

const PAGE_SIZE = 20;

/** /admin/users: reads people from the API and hands them to the table. */
export function UsersAdmin() {
  const { user } = useAuth();
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');
  const [plan, setPlan] = useState<PlanId | ''>('');
  const [role, setRole] = useState<Role | ''>('');
  const [page, setPage] = useState(1);

  // Wait until typing pauses, so each key press is not a request.
  useEffect(() => {
    const timer = window.setTimeout(() => { setSearch(typed.trim()); setPage(1); }, 300);
    return () => window.clearTimeout(timer);
  }, [typed]);

  const accounts = useAdminAccounts({ search, plan, role, page, pageSize: PAGE_SIZE });
  const update = useUpdateAdminAccount();
  // An older API answered a plain list. Read either shape, so a mismatch shows people instead of a crash.
  const raw = accounts.data as unknown;
  const data = Array.isArray(raw)
    ? { items: raw as AdminAccount[], total: raw.length, page: 1, pageSize: Math.max(raw.length, 1) }
    : accounts.data;
  const refused = apiErrorStatus(accounts.error) === 403;

  async function change(account: AdminAccount, body: AdminAccountChange): Promise<ChangeResult> {
    try { await update.mutateAsync({ id: account.id, change: body }); return { ok: true }; }
    catch (error) {
      const status = apiErrorStatus(error);
      const fallback = status === 403 ? 'Only a super administrator can change a plan or a role.'
        : status === null ? 'The service did not answer, so nothing was changed. Try again.'
        : 'The change was not saved. Nothing was changed.';
      return { ok: false, message: apiErrorMessage(error, fallback) };
    }
  }

  return <div className="app-stack">
    <PageHeader eyebrow="Administration" title="Users" description="Everyone with an account. Search by name or email, or filter by plan and role."/>
    <UsersTable
      accounts={data?.items ?? []} total={data?.total ?? 0} page={data?.page ?? page} pageSize={data?.pageSize ?? PAGE_SIZE}
      search={typed} plan={plan} role={role}
      onSearch={setTyped} onPlan={value => { setPlan(value); setPage(1); }} onRole={value => { setRole(value); setPage(1); }} onPage={setPage}
      status={accounts.isPending ? 'loading' : accounts.isError ? 'error' : 'ready'}
      errorTitle={refused ? 'You do not have access to this screen' : undefined}
      errorText={refused ? 'Only an administrator can see this list.' : 'The service did not answer. No people are shown in its place.'}
      onRetry={refused ? undefined : () => { void accounts.refetch(); }}
      canEdit={user?.role === 'SUPERADMIN'} onChange={change}/>
  </div>;
}
