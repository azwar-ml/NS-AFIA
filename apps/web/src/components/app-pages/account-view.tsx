'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { ChevronRight } from 'lucide-react';
import { planName } from '@ns-afia/plan-rules';
import { Badge, Button, Card, ConfirmDialog, Field, Grid, LoadingBlock, PageHeader, Select, TextInput } from '@/components/app/kit';
import { useAuth } from '@/context/AuthContext';
import api, { BASE_API_URL } from '@/lib/api';
import { Notice } from './notice';
import { roleName } from './labels';
import './app-pages.css';

/** /account: who is signed in, their plan, saved preferences and sign-out. Same API calls and field names as before. */
export function AccountView() {
  const { user, profile, refreshSession, logout } = useAuth();
  const [message, setMessage] = useState<{ tone: 'info' | 'done'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [google, setGoogle] = useState<boolean | null>(null);
  const [asking, setAsking] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    void refreshSession();
    void api.get<{ available: boolean }>('/auth/google/status').then(({ data }) => setGoogle(data.available)).catch(() => setGoogle(false));
  }, [refreshSession]);

  if (!user) return <LoadingBlock label="Loading your account"/>;

  async function logoutAll() {
    setSigningOut(true);
    try { await api.post('/auth/logout-all'); await logout(); }
    catch { setMessage({ tone: 'info', text: 'Could not sign out all devices. You are still signed in here.' }); }
    finally { setSigningOut(false); setAsking(false); }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(null);
    const data = new FormData(event.currentTarget);
    try {
      await api.patch('/auth/preferences', { theme: data.get('theme'), market: data.get('market'), notifications: data.get('notifications') === 'on' });
      await refreshSession();
      setMessage({ tone: 'done', text: 'Preferences saved.' });
    } catch { setMessage({ tone: 'info', text: 'Preferences could not be saved. Nothing was changed.' }); }
    finally { setBusy(false); }
  }

  return <div className="app-stack">
    <PageHeader title="Your account" description="Your details, your plan and what this browser remembers about you."/>
    <Grid columns={2}>
      <Card title="Details">
        <dl className="ap-facts">
          <div><dt>Name</dt><dd>{user.name || 'Not given'}</dd></div>
          <div><dt>Email</dt><dd>{user.email}</dd></div>
          <div><dt>Email check</dt><dd>{profile?.emailVerifiedAt ? 'Verified' : 'No verified email on record'}</dd></div>
          {user.role !== 'USER' && <div><dt>Role</dt><dd>{roleName(user.role)}</dd></div>}
          <div><dt>Google sign-in</dt><dd>{profile?.googleConnected ? 'Connected'
            : google ? <a className="ap-inline-link" href={BASE_API_URL + '/auth/google/link'}>Link a Google account</a>
            : google === null ? 'Checking' : 'Not available'}</dd></div>
        </dl>
      </Card>
      <Card title="Plan" action={<Badge tone="accent">{planName(user.tier)}</Badge>}>
        <div className="ap-prose">
          <p>You are on the <strong>{planName(user.tier)}</strong> plan. Paid plans cannot be bought yet, so a plan cannot be changed from here.</p>
          <p><Link className="ap-inline-link" href="/pricing">See what each plan includes</Link></p>
        </div>
      </Card>
    </Grid>

    <Card title="Preferences" description="Saved to your account.">
      <form className="ap-form" onSubmit={save} key={JSON.stringify(profile?.preferences ?? {})}>
        <Field label="Theme preference">
          <Select name="theme" defaultValue={String(profile?.preferences?.theme ?? 'System')}>{['System', 'Dark', 'Light'].map(value => <option key={value}>{value}</option>)}</Select>
        </Field>
        <Field label="Market preference" hint="For example a sector or an index you follow.">
          <TextInput name="market" maxLength={160} defaultValue={String(profile?.preferences?.market ?? '')}/>
        </Field>
        <label className="ap-check-field"><input type="checkbox" name="notifications" defaultChecked={Boolean(profile?.preferences?.notifications)}/><span>Save a preference for future notifications. Nothing is sent today.</span></label>
        <div className="ap-actions"><Button type="submit" variant="primary" disabled={busy}>{busy ? 'Saving' : 'Save preferences'}</Button></div>
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
      </form>
    </Card>

    <Grid columns={2}>
      <Card title="Sign out">
        <div className="ap-actions">
          <Button onClick={() => { void logout(); }}>Sign out of this browser</Button>
          <Button variant="danger" onClick={() => setAsking(true)}>Sign out all devices</Button>
        </div>
      </Card>
      <Card title="More">
        <ul className="ap-link-list">
          <li><Link href="/forgot-password">Reset your password<ChevronRight size={16} aria-hidden="true"/></Link></li>
          <li><Link href="/contact">Ask us to delete your account<ChevronRight size={16} aria-hidden="true"/></Link></li>
        </ul>
      </Card>
    </Grid>

    <ConfirmDialog open={asking} title="Sign out of all devices?" text="Every browser and device signed in to this account is signed out, including this one."
      confirmLabel="Sign out everywhere" danger busy={signingOut} onConfirm={() => { void logoutAll(); }} onCancel={() => setAsking(false)}/>
  </div>;
}
