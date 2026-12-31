'use client';

import { useState } from 'react';
import { ArrowLeftRight, Search } from 'lucide-react';
import { Badge, Button, Card, ConfirmDialog, DataTable, EmptyState, ErrorState, LoadingBlock, Pagination, Select, TextInput } from '@/components/app/kit';
import type { AdminAccount, AdminAccountChange } from '@/types/api';
import { Notice } from './notice';
import { PLAN_IDS, ROLES, formatDate, planLabel, roleName, type PlanId, type Role } from './labels';
import './app-pages.css';

export type ChangeResult = { ok: true } | { ok: false; message: string };

export interface UsersTableProps {
  accounts: AdminAccount[];
  total: number;
  page: number;
  pageSize: number;
  search: string;
  plan: PlanId | '';
  role: Role | '';
  onSearch: (value: string) => void;
  onPlan: (value: PlanId | '') => void;
  onRole: (value: Role | '') => void;
  onPage: (page: number) => void;
  status: 'loading' | 'error' | 'ready';
  errorTitle?: string;
  errorText?: string;
  onRetry?: () => void;
  /** True only for a super admin. It only shows the controls: the API decides. */
  canEdit: boolean;
  onChange?: (account: AdminAccount, change: AdminAccountChange) => Promise<ChangeResult>;
}

type Pending = { account: AdminAccount; change: AdminAccountChange };

const personName = (account: AdminAccount) => account.name?.trim() || account.email;

function describe({ account, change }: Pending) {
  const who = `${personName(account)} (${account.email})`;
  if (change.tier) return { title: 'Change this plan?', text: `${who} moves from the ${planLabel(account.tier)} plan to the ${planLabel(change.tier)} plan.`, done: `${personName(account)} is now on the ${planLabel(change.tier)} plan.` };
  const next = change.role ?? account.role;
  return { title: 'Change this role?', text: `${who} changes from ${roleName(account.role)} to ${roleName(next)}.`, done: `${personName(account)} is now ${roleName(next)}.` };
}

/** The people table: search, two filters, pages. It shows what it is given and asks before any change. */
/** A paid plan whose end date has passed. That person uses the site as Free until a super administrator renews the plan. */
const planEnded = (account: AdminAccount) => account.tier !== 'FREE' && Boolean(account.planEndsAt) && new Date(account.planEndsAt as string).getTime() <= Date.now();

export function UsersTable(props: UsersTableProps) {
  const { accounts, total, page, pageSize, search, plan, role, status, canEdit } = props;
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'info' | 'done'; text: string } | null>(null);
  const filtered = Boolean(search || plan || role);

  async function confirm() {
    if (!pending || !props.onChange) return;
    setBusy(true);
    const result = await props.onChange(pending.account, pending.change).catch((): ChangeResult => ({ ok: false, message: 'The change was not saved. Try again.' }));
    setBusy(false);
    setNotice(result.ok ? { tone: 'done', text: describe(pending).done } : { tone: 'info', text: result.message });
    setPending(null);
  }
  function clear() { props.onSearch(''); props.onPlan(''); props.onRole(''); }
  const question = pending ? describe(pending) : null;

  return <Card flush className="ap-users">
    <form className="ap-toolbar" role="search" aria-label="Find people" onSubmit={event => event.preventDefault()}>
      <label className="ap-search">
        <span className="app-visually-hidden">Search by name or email</span>
        <Search size={18} aria-hidden="true"/>
        <TextInput type="search" name="search" placeholder="Search by name or email" value={search} maxLength={120} autoComplete="off" onChange={event => props.onSearch(event.target.value)}/>
      </label>
      <label className="ap-filter"><span>Plan</span>
        <Select name="plan" value={plan} onChange={event => props.onPlan(event.target.value as PlanId | '')}>
          <option value="">All plans</option>{PLAN_IDS.map(id => <option key={id} value={id}>{planLabel(id)}</option>)}
        </Select>
      </label>
      <label className="ap-filter"><span>Role</span>
        <Select name="role" value={role} onChange={event => props.onRole(event.target.value as Role | '')}>
          <option value="">All roles</option>{ROLES.map(id => <option key={id} value={id}>{roleName(id)}</option>)}
        </Select>
      </label>
    </form>

    {notice && <div className="ap-pad"><Notice tone={notice.tone}>{notice.text}</Notice></div>}

    {status === 'loading' && <div className="ap-pad"><LoadingBlock label="Loading people" lines={6}/></div>}
    {status === 'error' && <div className="ap-pad"><ErrorState title={props.errorTitle ?? 'People could not be loaded'} text={props.errorText} onRetry={props.onRetry}/></div>}
    {status === 'ready' && accounts.length === 0 && <div className="ap-pad">
      <EmptyState title={filtered ? 'No one matches this search' : 'No accounts yet'}
        text={filtered ? 'Try a shorter name, or clear the filters.' : 'People appear here after they create an account.'}
        action={filtered ? <Button size="sm" onClick={clear}>Clear search and filters</Button> : undefined}/>
    </div>}
    {status === 'ready' && accounts.length > 0 && <>
      <p className="ap-scroll-hint"><ArrowLeftRight size={14} aria-hidden="true"/>Scroll the table sideways to see every column. The name stays in view.</p>
      <DataTable caption="People with an account" hideCaption minWidth={canEdit ? 860 : 720}>
        <thead><tr>
          <th scope="col">Person</th><th scope="col">Plan</th><th scope="col">Role</th>
          <th scope="col">Email</th><th scope="col">Sign-in</th><th scope="col">Joined</th>
        </tr></thead>
        <tbody>{accounts.map(account => <tr key={account.id}>
          <th scope="row" className="ap-person"><span>{personName(account)}</span><small>{account.email}</small></th>
          <td>{canEdit
            ? <Select className="ap-cell-select" aria-label={`Plan for ${personName(account)}`} value={account.tier}
                onChange={event => setPending({ account, change: { tier: event.target.value as PlanId } })}>
                {PLAN_IDS.map(id => <option key={id} value={id}>{planLabel(id)}</option>)}
              </Select>
            : planLabel(account.tier)}{planEnded(account) && <> <Badge>Ended {formatDate(account.planEndsAt)}</Badge></>}</td>
          <td>{canEdit
            ? <Select className="ap-cell-select" aria-label={`Role for ${personName(account)}`} value={account.role}
                onChange={event => setPending({ account, change: { role: event.target.value as Role } })}>
                {ROLES.map(id => <option key={id} value={id}>{roleName(id)}</option>)}
              </Select>
            : roleName(account.role)}</td>
          <td><Badge tone={account.emailVerifiedAt ? 'accent' : 'neutral'}>{account.emailVerifiedAt ? 'Verified' : 'Not verified'}</Badge></td>
          <td>{account.googleConnected ? 'Google' : 'Email and password'}</td>
          <td>{formatDate(account.createdAt)}</td>
        </tr>)}</tbody>
      </DataTable>
      <div className="ap-pad"><Pagination page={page} pageSize={pageSize} total={total} onPage={props.onPage}/></div>
    </>}
    {!canEdit && status === 'ready' && accounts.length > 0 && <p className="ap-foot app-small app-muted">Only a super administrator can change a plan or a role.</p>}

    <ConfirmDialog open={Boolean(pending)} title={question?.title ?? 'Change this account?'} text={question?.text}
      confirmLabel="Yes, change it" cancelLabel="Cancel" busy={busy} onConfirm={confirm} onCancel={() => setPending(null)}/>
  </Card>;
}
