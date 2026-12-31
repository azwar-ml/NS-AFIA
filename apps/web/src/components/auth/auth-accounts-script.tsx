'use client';

/** Set in this browser once the account service has answered. Holds no personal data. */
export const ACCOUNTS_OPEN_KEY = 'nsafia-accounts-open';

/** Tells the page, and the next sign-in page, whether the account service answered. */
export function rememberAccounts(open: boolean) {
  try {
    // The room kept for the note closes as soon as the service answers, also on a first visit.
    if (open) { document.documentElement.dataset.authAccounts = 'open'; localStorage.setItem(ACCOUNTS_OPEN_KEY, '1'); return; }
    localStorage.removeItem(ACCOUNTS_OPEN_KEY);
    delete document.documentElement.dataset.authAccounts;
  } catch { /* Storage can be blocked. The page then keeps the space for the note, which is safe. */ }
}

const script = `try{if(localStorage.getItem('${ACCOUNTS_OPEN_KEY}')==='1')document.documentElement.dataset.authAccounts='open'}catch(e){}`;

/**
 * The sign-in pages keep room for the "Accounts are opening soon" note so nothing jumps when it appears.
 * Where the service answered last time, this drops that room before the first paint.
 * React never runs scripts it renders in the browser, so mark those inert, as ThemeScript does.
 */
export function AuthAccountsScript() {
  return <script type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: script }}/>;
}
