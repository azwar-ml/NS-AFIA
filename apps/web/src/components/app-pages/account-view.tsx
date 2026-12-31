'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { planName } from '@ns-afia/plan-rules';
import { Badge, Button, Card, ConfirmDialog, Field, Grid, LoadingBlock, PageHeader, Select, TextInput } from '@/components/app/kit';
import { useAuth } from '@/context/AuthContext';
import api, { apiErrorMessage, apiErrorStatus, BASE_API_URL } from '@/lib/api';
import { Notice } from './notice';
import { formatDate, roleName } from './labels';
import './app-pages.css';

type Note = { tone: 'info' | 'done'; text: string } | null;
type ActiveSession = { id: string; device: string; createdAt: string; lastUsedAt: string; current: boolean };
const when = (value: string) => formatDate(value, true);

/** Change the name shown on the account. */
function NameForm({ name, onSaved }: { name: string; onSaved: () => Promise<void> }) {
  const [busy, setBusy] = useState(false), [note, setNote] = useState<Note>(null);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setNote(null);
    try {
      await api.patch('/account', { name: String(new FormData(event.currentTarget).get('name') ?? '') });
      await onSaved();
      setNote({ tone: 'done', text: 'Name saved.' });
    } catch { setNote({ tone: 'info', text: 'The name could not be saved. Use 2 to 100 characters.' }); }
    finally { setBusy(false); }
  }
  return <form className="ap-form" onSubmit={save} data-form="name">
    <Field label="Name"><TextInput name="name" defaultValue={name} minLength={2} maxLength={100} required autoComplete="name"/></Field>
    <div className="ap-actions"><Button type="submit" disabled={busy}>{busy ? 'Saving' : 'Save name'}</Button></div>
    {note && <Notice tone={note.tone}>{note.text}</Notice>}
  </form>;
}

/** Change the password. The API asks for the current one and signs every other device out. */
function PasswordForm({ onChanged }: { onChanged: () => void }) {
  const [busy, setBusy] = useState(false), [note, setNote] = useState<Note>(null);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setNote(null);
    const form = event.currentTarget, data = new FormData(form);
    if (data.get('newPassword') !== data.get('confirmation')) { setNote({ tone: 'info', text: 'The two new passwords do not match.' }); return; }
    setBusy(true);
    try {
      await api.post('/account/password', { currentPassword: data.get('currentPassword'), newPassword: data.get('newPassword') });
      form.reset(); onChanged();
      setNote({ tone: 'done', text: 'Password changed. Every other device was signed out.' });
    } catch (error) {
      const status = apiErrorStatus(error);
      setNote({ tone: 'info', text: status === 403 ? 'The current password is not right. Nothing was changed.'
        : status === 400 ? apiErrorMessage(error, 'The new password was not accepted.')
        : status === 429 ? 'Too many attempts. Please wait a minute, then try again.'
        : 'The password could not be changed. Nothing was changed.' });
    } finally { setBusy(false); }
  }
  return <form className="ap-form" onSubmit={save} data-form="password">
    <Field label="Current password"><TextInput name="currentPassword" type="password" required maxLength={72} autoComplete="current-password"/></Field>
    <Field label="New password" hint="At least 10 characters, with a letter and a number."><TextInput name="newPassword" type="password" required minLength={10} maxLength={72} autoComplete="new-password"/></Field>
    <Field label="Confirm new password"><TextInput name="confirmation" type="password" required minLength={10} maxLength={72} autoComplete="new-password"/></Field>
    <div className="ap-actions"><Button type="submit" disabled={busy}>{busy ? 'Changing' : 'Change password'}</Button></div>
    {note && <Notice tone={note.tone}>{note.text}</Notice>}
  </form>;
}

/** Deleting needs the password and the typed word DELETE, so it cannot happen by one wrong click. */
function DeleteForm({ onDeleted }: { onDeleted: () => void }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [note, setNote] = useState<Note>(null), [word, setWord] = useState('');
  async function remove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setNote(null);
    try {
      await api.post('/account/delete', { password: new FormData(event.currentTarget).get('password'), confirm: 'DELETE' });
      onDeleted();
    } catch (error) {
      const status = apiErrorStatus(error);
      setNote({ tone: 'info', text: status === 403 ? 'The password is not right. Nothing was deleted.'
        : status === 409 ? 'This is the only super admin account, so it cannot be deleted.'
        : status === 429 ? 'Too many attempts. Please wait a minute, then try again.'
        : 'The account could not be deleted. Nothing was changed.' });
    } finally { setBusy(false); }
  }
  if (!open) return <div className="ap-prose">
    <p>Deleting removes your account, watchlist, notes and sign-in sessions. It cannot be undone.</p>
    <div className="ap-actions"><Button variant="danger" onClick={() => setOpen(true)}>Delete my account</Button></div>
  </div>;
  return <form className="ap-form" onSubmit={remove} data-form="delete">
    <Field label="Your password"><TextInput name="password" type="password" required maxLength={72} autoComplete="current-password"/></Field>
    <Field label="Type DELETE to confirm"><TextInput name="confirm" value={word} onChange={event => setWord(event.target.value)} required autoComplete="off" autoCapitalize="characters"/></Field>
    <div className="ap-actions">
      <Button type="submit" variant="danger" disabled={busy || word !== 'DELETE'}>{busy ? 'Deleting' : 'Delete my account for good'}</Button>
      <Button onClick={() => { setOpen(false); setWord(''); setNote(null); }}>Cancel</Button>
    </div>
    {note && <Notice tone={note.tone}>{note.text}</Notice>}
  </form>;
}

/** Where this account is signed in. Only the device name and times are shown: no address, no token. */
const SESSIONS_SHOWN = 5;

function Sessions({ version, onCurrentEnded }: { version: number; onCurrentEnded: () => void }) {
  const [rows, setRows] = useState<ActiveSession[] | null>(null), [failed, setFailed] = useState(false), [ending, setEnding] = useState('');
  const [notEnded, setNotEnded] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const load = useCallback(() => {
    void api.get<ActiveSession[]>('/account/sessions').then(({ data }) => { setRows(data); setFailed(false); }).catch(() => setFailed(true));
  }, []);
  useEffect(() => { load(); }, [load, version]);
  async function end(session: ActiveSession) {
    setEnding(session.id); setNotEnded(false);
    try { await api.delete('/account/sessions/' + encodeURIComponent(session.id)); if (session.current) onCurrentEnded(); else load(); }
    catch { setNotEnded(true); }
    finally { setEnding(''); }
  }
  if (failed) return <Notice tone="info">The list of sessions could not be loaded. Nothing was changed.</Notice>;
  if (!rows) return <LoadingBlock label="Loading sessions" lines={2}/>;
  // This device first, then the most recently used. A long list starts folded so the password and delete parts stay near.
  const ordered = [...rows].sort((a, b) => Number(b.current) - Number(a.current));
  const shown = showAll ? ordered : ordered.slice(0, SESSIONS_SHOWN);
  return <>
  {notEnded && <Notice tone="info">That session could not be signed out. Nothing was changed. Please try again.</Notice>}
  <ul className="ap-sessions" aria-label="Active sessions">
    {shown.map(session => <li key={session.id} data-current={session.current}>
      <div>
        <p className="ap-session-device">{session.device}{session.current && <> <Badge tone="accent">This device</Badge></>}</p>
        <p className="ap-session-times">Signed in {when(session.createdAt)}. Last used {when(session.lastUsedAt)}.</p>
      </div>
      <Button size="sm" disabled={ending === session.id} onClick={() => { void end(session); }} aria-label={'Sign out ' + session.device + (session.current ? ' (this device)' : '') + ', signed in ' + when(session.createdAt)}>Sign out</Button>
    </li>)}
  </ul>
  {rows.length > SESSIONS_SHOWN && <p style={{ marginTop: 'var(--space-3)' }}><Button size="sm" aria-expanded={showAll} onClick={() => setShowAll(value => !value)}>{showAll ? 'Show fewer sessions' : `Show all ${rows.length} sessions`}</Button></p>}
  </>;
}

/** /account: who is signed in, their plan, saved preferences and sign-out. Same API calls and field names as before. */
export function AccountView() {
  const { user, profile, refreshSession, logout } = useAuth();
  const [message, setMessage] = useState<{ tone: 'info' | 'done'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [google, setGoogle] = useState<boolean | null>(null);
  const [asking, setAsking] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [sessionsVersion, setSessionsVersion] = useState(0);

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
          <div><dt>Email</dt><dd>{user.email}</dd></div>
          <div><dt>Email check</dt><dd>{profile?.emailVerifiedAt ? 'Verified' : 'No verified email on record'}</dd></div>
          {user.role !== 'USER' && <div><dt>Role</dt><dd>{roleName(user.role)}</dd></div>}
          <div><dt>Google sign-in</dt><dd>{profile?.googleConnected ? 'Connected'
            : google ? <a className="ap-inline-link" href={BASE_API_URL + '/auth/google/link'}>Link a Google account</a>
            : google === null ? 'Checking' : 'Not available'}</dd></div>
        </dl>
        <div className="ap-gap-above"><NameForm name={user.name ?? ''} onSaved={refreshSession}/></div>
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

    <Card title="Active sessions" description="Each browser or device where this account is signed in. A session ends by itself after 30 days without use, and always 90 days after sign-in."
      action={<Button variant="danger" size="sm" onClick={() => setAsking(true)}>Sign out everywhere</Button>}>
      <Sessions version={sessionsVersion} onCurrentEnded={() => { void logout(); }}/>
      <div className="ap-actions ap-gap-above"><Button onClick={() => { void logout(); }}>Sign out of this browser</Button></div>
    </Card>

    <Grid columns={2}>
      <Card title="Password" description="Changing it signs every other device out.">
        <PasswordForm onChanged={() => setSessionsVersion(value => value + 1)}/>
      </Card>
      <Card title="Delete account">
        <DeleteForm onDeleted={() => { void logout(); }}/>
      </Card>
    </Grid>

    <ConfirmDialog open={asking} title="Sign out everywhere?" text="Every browser and device signed in to this account is signed out, including this one."
      confirmLabel="Sign out everywhere" danger busy={signingOut} onConfirm={() => { void logoutAll(); }} onCancel={() => setAsking(false)}/>
  </div>;
}
