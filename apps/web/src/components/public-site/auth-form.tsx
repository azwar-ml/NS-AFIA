'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { AlertCircle, Check, CheckCircle2, Circle, Clock, Eye, EyeOff, Mail } from 'lucide-react';
import { isAxiosError } from 'axios';
import api, { BASE_API_URL } from '@/lib/api';
import { authDestination, useAuth, type User } from '@/context/AuthContext';
import { useHydrated } from '@/hooks/useHydrated';
import { rememberAccounts } from '@/components/auth/auth-accounts-script';

type Mode = 'login' | 'register' | 'verify-email' | 'forgot-password' | 'reset-password' | 'passwordless';
const titles: Record<Mode, [string, string]> = {
  login: ['Sign in to NS-AFIA', 'Open your research workspace.'],
  register: ['Create your account', 'We will email you an eight-digit code to confirm your address.'],
  'verify-email': ['Confirm your email', 'Enter the eight-digit code we sent you.'],
  'forgot-password': ['Reset your password', 'Enter your email. If it has an account, we will send a one-time code.'],
  'reset-password': ['Choose a new password', 'Enter the code from your email, then choose a new password.'],
  passwordless: ['Sign in with a code', 'We will email a one-time code to your confirmed address.'],
};

/** What the visitor is told. `soon` is the calm "accounts are not open yet" state, not a fault of theirs. */
type Note = { tone: 'error' | 'soon'; title?: string; text: string };
const SOON_TITLE = 'Accounts are opening soon.';
/**
 * The password and the name typed on the registration page, kept in memory only until the email code is entered.
 * The API saves the password, the name and the acceptance of the terms in the request that carries the code.
 * The API sets the password in the same request that carries the code, so it must be sent again then.
 * A reload forgets it, and the code page then asks for a password itself.
 * It belongs to one address and is dropped after 10 minutes, the life of a code: another address typed on the code page never gets it.
 */
let carriedPassword: { email: string; password: string; name: string; at: number } | null = null;
/** How many digits an email code has. The API uses the same number. */
const CODE_DIGITS = 8;
const CARRIED_MS = 10 * 60_000;
const sameAddress = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** A mistake found in the browser, with wording that is safe to show. */
class FormProblem extends Error {}

/**
 * True when the account service did not answer: no reply at all, a gateway status, or a reply that is not the
 * API's JSON. The site forwards /api to the API, and answers with a bare 500 or its own 404 page while the API is off.
 */
function isUnreachable(error: unknown) {
  if (!isAxiosError(error)) return false;
  const response = error.response;
  if (!response) return true;
  if (response.status === 429) return false;
  if ([502, 503, 504].includes(response.status)) return true;
  return typeof response.data !== 'object' || response.data === null;
}

/** Calm wording for every failure. Never a status code, a stack or the server's raw text. */
function describe(error: unknown, mode: Mode): Note {
  if (error instanceof FormProblem) return { tone: 'error', text: error.message };
  if (!isAxiosError(error)) return { tone: 'error', text: 'That did not work. Please try again.' };
  if (isUnreachable(error)) return { tone: 'soon', title: SOON_TITLE, text: 'The account service is not online yet, so this could not be completed. Please try again later.' };
  const status = error.response?.status;
  const message: unknown = error.response?.data?.message;
  if (status === 429) return { tone: 'error', text: 'Too many attempts. Please wait a few minutes, then try again.' };
  if (status === 401 && mode === 'login') return { tone: 'error', text: 'That email or password is not right. Check both and try again.' };
  if (status === 401) return { tone: 'error', text: 'Your session has ended. Please sign in again.' };
  if (status === 400 && message === 'Code invalid or expired') return { tone: 'error', text: 'That code is wrong or has expired. Ask for a new one.' };
  if (status === 400 && message === 'Accept the terms to continue') return { tone: 'error', text: 'Please accept the terms to continue.' };
  if (status === 400 && typeof message === 'string' && message.startsWith('Use at least 10 characters')) return { tone: 'error', text: 'That password does not meet the rules shown under the password field.' };
  if (status === 400) return { tone: 'error', text: 'Some details were not accepted. Check the form and try again.' };
  if (status === 403) return { tone: 'error', text: 'This request was not accepted. Reload the page and try again.' };
  return { tone: 'error', text: 'Something went wrong on our side. Please try again in a moment.' };
}

/** Exactly what the API enforces: apps/api/src/modules/auth/account-flows.service.ts, validatePassword. */
const passwordRules: { id: string; text: string; met: (password: string) => boolean }[] = [
  { id: 'length', text: 'At least 10 characters', met: password => password.length >= 10 },
  { id: 'letter', text: 'At least one letter (a to z)', met: password => /[a-z]/i.test(password) },
  { id: 'number', text: 'At least one number (0 to 9)', met: password => /[0-9]/.test(password) },
];
/** The API also stops at 72 bytes. Almost nobody reaches it, so it is said only when it is broken. */
const tooLong = (password: string) => new TextEncoder().encode(password).length > 72;

/** `wrong` is a rule that is broken now, not one still waiting: it gets a warning icon and the danger colour. */
function Rule({ met, wrong, children }: { met: boolean; wrong?: boolean; children: ReactNode }) {
  return <>
    {met ? <CheckCircle2 size={16} aria-hidden="true"/> : wrong ? <AlertCircle size={16} aria-hidden="true"/> : <Circle size={16} aria-hidden="true"/>}
    <span><span className="auth-sr">{met ? 'Met: ' : 'Not met yet: '}</span>{children}</span>
  </>;
}

function PasswordRules({ id, password }: { id: string; password: string }) {
  const met = passwordRules.filter(rule => rule.met(password)).length;
  return <>
    <ul className="auth-rules" id={id} aria-label="Password rules">
      {passwordRules.map(rule => <li key={rule.id} className="auth-rule" data-rule={rule.id} data-met={rule.met(password)}><Rule met={rule.met(password)}>{rule.text}</Rule></li>)}
      {tooLong(password) && <li className="auth-rule" data-rule="limit" data-met="wrong"><Rule met={false} wrong>This password is too long. Use fewer characters. Emoji and accented letters count as more than one.</Rule></li>}
    </ul>
    <p className="auth-sr" aria-live="polite">{password ? `${met} of ${passwordRules.length} password rules met.` : ''}</p>
  </>;
}

function PasswordField({ name, label, revealLabel, newPassword, onValue, describedBy, aside, children }: {
  name: string; label: string; revealLabel: string; newPassword: boolean; onValue?: (value: string) => void; describedBy?: string; aside?: ReactNode; children?: ReactNode;
}) {
  const [show, setShow] = useState(false);
  const id = useId();
  return <div className="auth-field auth-field-password">
    <label htmlFor={id}>{label}</label>
    <div className="auth-password">
      <input id={id} name={name} type={show ? 'text' : 'password'} required minLength={newPassword ? 10 : 1} maxLength={72} onChange={event => onValue?.(event.target.value)}
        autoComplete={newPassword ? 'new-password' : 'current-password'} autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-describedby={describedBy}/>
      {/* One name, with pressed or not pressed: the usual pattern for a switch that keeps its meaning. */}
      <button type="button" className="auth-reveal" aria-label={revealLabel} aria-pressed={show} onClick={() => setShow(!show)}>{show ? <EyeOff size={18} aria-hidden="true"/> : <Eye size={18} aria-hidden="true"/>}</button>
    </div>
    {aside}
    {children}
  </div>;
}

function Otp({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: CODE_DIGITS }, (_, i) => value[i] ?? '');
  function set(i: number, text: string) {
    const clean = text.replace(/\D/g, '');
    if (clean.length > 1) { const next = clean.slice(0, CODE_DIGITS); onChange(next); refs.current[Math.min(next.length, CODE_DIGITS - 1)]?.focus(); return; }
    const next = digits.slice(); next[i] = clean; onChange(next.map((char, idx) => char || (idx < next.map(x => x !== '').lastIndexOf(true) ? ' ' : '')).join(''));
    if (clean && i < CODE_DIGITS - 1) refs.current[i + 1]?.focus();
  }
  return <fieldset className="auth-field"><legend>Eight-digit code</legend><div className="auth-otp">
    {digits.map((digit, i) => <input key={i} ref={el => { refs.current[i] = el; }} maxLength={CODE_DIGITS} inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'}
      aria-label={'Code digit ' + (i + 1)} value={digit.trim()} onChange={event => set(i, event.target.value)}
      onPaste={event => { event.preventDefault(); set(i, event.clipboardData.getData('text')); }}
      onKeyDown={event => { if (event.key === 'Backspace' && !digit.trim() && i > 0) refs.current[i - 1]?.focus(); if (event.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus(); if (event.key === 'ArrowRight' && i < CODE_DIGITS - 1) refs.current[i + 1]?.focus(); }}/>)}
  </div></fieldset>;
}

/** The official Google mark. Its four colours are Google's, not ours, and must not be changed. */
function GoogleMark() {
  return <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
    <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"/>
    <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"/>
    <path fill="#FBBC05" d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z"/>
    <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z"/>
  </svg>;
}

export function AuthForm({ mode }: { mode: Mode }) {
  const { login, register, acceptSession } = useAuth(), router = useRouter(), ready = useHydrated();
  const [email, setEmail] = useState(''), [code, setCode] = useState(''), [password, setPassword] = useState(''), [confirmation, setConfirmation] = useState('');
  // Which request is running: the form's own, or "send a code".
  const [busy, setBusy] = useState<'' | 'submit' | 'send'>('');
  const [sent, setSent] = useState(mode === 'verify-email' || mode === 'reset-password'), [terms, setTerms] = useState(false);
  const [problem, setProblem] = useState<Note | null>(null), [message, setMessage] = useState('');
  const [cooldown, setCooldown] = useState(0), [google, setGoogle] = useState(false), [soon, setSoon] = useState(false);
  const notes = useRef<HTMLDivElement>(null), rulesId = useId();
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    if (!['login', 'register'].includes(mode)) setEmail(sessionStorage.getItem('nsafia-challenge-email') ?? '');
    // Every sign-in page asks, so the "opening soon" note is shown before anything is typed. Only two pages offer Google.
    void api.get<{ available: boolean }>('/auth/google/status')
      .then(({ data }) => { rememberAccounts(true); if (['login', 'register'].includes(mode)) setGoogle(data.available); })
      .catch(error => { if (isUnreachable(error)) { rememberAccounts(false); setSoon(true); } });
    if (mode === 'login' && query.get('oauth') === 'failed') setProblem({ tone: 'error', text: 'Google sign-in did not finish. Sign in with your password, then link Google from your Account page.' });
    if (mode === 'login' && query.get('reset') === 'done') setMessage('Your password is updated. Sign in with the new one.');
  }, [mode]);
  useEffect(() => { if (!cooldown) return; const id = setTimeout(() => setCooldown(cooldown - 1), 1000); return () => clearTimeout(id); }, [cooldown]);
  // On a phone the message can be below the screen edge. Bring it into view without moving anything else.
  useEffect(() => { if (problem || message) notes.current?.scrollIntoView({ block: 'nearest' }); }, [problem, message]);
  // The code page asks for a password only when none came along from the registration page.
  const [kept] = useState(() => (mode === 'verify-email' && carriedPassword && Date.now() - carriedPassword.at < CARRIED_MS ? carriedPassword : null));
  const carried = kept && sameAddress(kept.email, email) ? kept.password : '';
  // Without it the code page asks for everything a new account needs: name, password and the terms.
  const asksDetails = mode === 'register' || (mode === 'verify-email' && !carried);
  const isNew = mode === 'register' || mode === 'reset-password' || (mode === 'verify-email' && !carried);
  const purpose = mode === 'verify-email' ? 'VERIFY' : mode === 'passwordless' ? 'SIGN_IN' : 'RESET';
  const hasOtp = mode === 'verify-email' || mode === 'reset-password' || (mode === 'passwordless' && sent);
  const sendsCode = mode === 'forgot-password' || (mode === 'passwordless' && !sent);
  async function sendCode() {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setProblem({ tone: 'error', text: 'Enter a valid email address first.' }); return; }
    setBusy('send'); setProblem(null); setMessage('');
    try {
      await api.post('/auth/challenge/request', { email, purpose });
      sessionStorage.setItem('nsafia-challenge-email', email);
      setMessage('If that email can receive a code, we have sent one. It can take a minute to arrive.'); setCooldown(60); setSent(true);
    } catch (error) { setProblem(describe(error, mode)); } finally { setBusy(''); }
  }
  function go(user: User) { router.replace(authDestination(new URLSearchParams(window.location.search).get('next'), user)); }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sendsCode) { await sendCode(); return; }
    setBusy('submit'); setProblem(null); setMessage('');
    const data = new FormData(event.currentTarget);
    try {
      if (mode === 'login') { go(await login(email, String(data.get('password')))); return; }
      if (isNew && data.get('password') !== data.get('confirmation')) throw new FormProblem('The two passwords do not match. Type them again.');
      if (mode === 'register') {
        await register(email, String(data.get('password')), String(data.get('name')), terms);
        sessionStorage.setItem('nsafia-challenge-email', email);
        carriedPassword = { email, password: String(data.get('password')), name: String(data.get('name')), at: Date.now() };
        router.push('/verify-email'); return;
      }
      if (!/^\d{8}$/.test(code)) throw new FormProblem('Enter all eight digits of the code.');
      const chosen = mode === 'reset-password' ? data.get('password') : mode === 'verify-email' ? carried || data.get('password') : null;
      // A new account is confirmed with its name and the terms: both come from the person who holds the code.
      const details = mode === 'verify-email' ? { name: carried && kept ? kept.name : String(data.get('name') ?? ''), terms: carried ? true : terms } : {};
      const result = await api.post<{ user?: User }>('/auth/challenge/verify', { email, purpose, code, ...(chosen ? { password: chosen } : {}), ...details });
      sessionStorage.removeItem('nsafia-challenge-email');
      carriedPassword = null;
      if (result.data.user) { acceptSession(result.data.user); go(result.data.user); }
      else { router.push('/login?reset=done'); }
    } catch (error) { setProblem(describe(error, mode)); } finally { setBusy(''); }
  }
  const submitting = busy === 'submit' || (busy === 'send' && sendsCode);
  const [idle, working] = mode === 'login' ? ['Sign in', 'Signing in…'] : mode === 'register' ? ['Create account', 'Creating your account…']
    : sendsCode ? ['Send code', 'Sending code…'] : mode === 'reset-password' ? ['Update password', 'Updating password…'] : ['Verify code', 'Checking code…'];
  const matches = confirmation.length > 0 && confirmation === password, differs = confirmation.length > 0 && !matches;
  return <>
    <h1>{titles[mode][0]}</h1><p className="auth-lead">{titles[mode][1]}</p>
    {/* Above the first field, so it is read before anything is typed. Until the check answers it is hidden but keeps its room, so nothing jumps. */}
    <p className="auth-note auth-soon" data-tone="soon" role={soon ? 'status' : undefined} aria-hidden={soon ? undefined : true}><Clock size={18} aria-hidden="true"/><span><strong>{SOON_TITLE}</strong>Sign-in, new accounts and email codes do not work yet. You can still read the public pages.</span></p>
    {/* Without scripts the browser submits this itself. POST keeps the password out of the address, history and logs. */}
    <form className="auth-form" data-mode={mode} method="post" onSubmit={submit} aria-busy={Boolean(busy)}>
      <noscript><p className="auth-note" data-tone="error"><AlertCircle size={18} aria-hidden="true"/><span>This form needs JavaScript. Turn it on in your browser, then reload the page.</span></p></noscript>
      {asksDetails && <div className="auth-field"><label htmlFor="auth-name">Full name</label><input id="auth-name" name="name" minLength={2} maxLength={100} required autoComplete="name"/></div>}
      <div className="auth-field"><label htmlFor="auth-email">Email address</label>
        <input id="auth-email" name="email" type="email" inputMode="email" value={email} onChange={event => { setEmail(event.target.value); setCode(''); }} maxLength={254} required
          autoComplete={mode === 'login' ? 'username' : 'email'} autoCapitalize="none" autoCorrect="off" spellCheck={false}/></div>
      {hasOtp && <><Otp value={code} onChange={setCode}/><button className="auth-text-button" type="button" onClick={sendCode} disabled={Boolean(busy) || cooldown > 0}>{busy === 'send' ? 'Sending a new code…' : cooldown ? 'You can ask for a new code in ' + cooldown + 's' : 'Send another code'}</button></>}
      {(mode === 'login' || isNew) && <PasswordField name="password" label={mode === 'verify-email' ? 'Choose your password' : isNew ? 'New password' : 'Password'} revealLabel={isNew ? 'Show new password' : 'Show password'} newPassword={isNew}
        onValue={isNew ? setPassword : undefined} describedBy={isNew ? rulesId : undefined} aside={mode === 'login' && <Link className="auth-field-aside" href="/forgot-password">Forgot password?</Link>}>
        {isNew && <PasswordRules id={rulesId} password={password}/>}
      </PasswordField>}
      {isNew && <PasswordField name="confirmation" label="Confirm password" revealLabel="Show confirmed password" newPassword onValue={setConfirmation}>
        <p className="auth-rule" data-rule="match" data-met={matches ? 'true' : differs ? 'wrong' : 'false'} aria-live="polite"><Rule met={matches} wrong={differs}>{matches ? 'Both passwords match' : differs ? 'The passwords do not match yet' : 'Type the same password again'}</Rule></p>
      </PasswordField>}
      {asksDetails && <label className="auth-check"><input name="terms" type="checkbox" checked={terms} onChange={event => setTerms(event.target.checked)} required/><span>I accept the <Link href="/terms">terms</Link> and have read the <Link href="/privacy">privacy notice</Link>.</span></label>}
      <button className="site-button auth-submit" disabled={Boolean(busy) || !ready} aria-busy={submitting} type="submit">{submitting ? <><span className="auth-spinner" aria-hidden="true"/>{working}</> : idle}</button>
      <div className="auth-messages" ref={notes}>
        {problem
          ? <p className="auth-note" data-tone={problem.tone} role="alert">{problem.tone === 'soon' ? <Clock size={18} aria-hidden="true"/> : <AlertCircle size={18} aria-hidden="true"/>}<span>{problem.title && <strong>{problem.title}</strong>}{problem.text}</span></p>
          : message && <p className="auth-note" data-tone="ok" role="status"><Check size={18} aria-hidden="true"/><span>{message}</span></p>}
      </div>
    </form>
    {mode === 'login' && <div className="auth-other">
      <p className="auth-divider">or</p>
      {google && <a className="auth-alt" href={BASE_API_URL + '/auth/google/start'}><GoogleMark/>Continue with Google</a>}
      <Link className="auth-alt" href="/passwordless"><Mail size={18} aria-hidden="true"/>Email me a sign-in code</Link>
    </div>}
    {mode === 'register' && google && <div className="auth-other">
      <p className="auth-divider">or</p>
      <a className="auth-alt" aria-disabled={!terms} href={terms ? BASE_API_URL + '/auth/google/start?terms=accepted' : undefined}><GoogleMark/>Continue with Google</a>
      <p className="auth-hint">To use Google, accept the terms above first.</p>
    </div>}
    <div className="auth-links">
      {mode === 'login' && <p>New to NS-AFIA? <Link href="/register">Create an account</Link></p>}
      {mode === 'register' && <><p>Already have an account? <Link href="/login">Sign in</Link></p><p>Already have a code? <Link href="/verify-email">Confirm your email</Link></p></>}
      {mode === 'forgot-password' && sent && <p><Link href="/reset-password">I have a recovery code</Link></p>}
      {!['login', 'register'].includes(mode) && <p><Link href="/login">Back to sign in</Link></p>}
    </div>
  </>;
}
