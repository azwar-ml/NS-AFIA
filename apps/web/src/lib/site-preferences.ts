import { useSyncExternalStore } from 'react';

/** Browser-only settings read by the public header. Storage can be blocked, so every access may fail quietly. */
const THEME = 'nsafia-site-theme';
const SIGNED_IN = 'nsafia-signed-in';
/** The storage key of the signed-in hint, for code that cannot use the hook. */
export const SIGNED_IN_KEY = SIGNED_IN;
const CHANGED = 'nsafia:site-preferences';

function read(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value);
  } catch { /* The choice then lasts for this page only. */ }
}
function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener('storage', onChange);
  return () => { window.removeEventListener(CHANGED, onChange); window.removeEventListener('storage', onChange); };
}

export type SiteTheme = 'dark' | 'light';
const currentTheme = (): SiteTheme => (document.documentElement.dataset.siteTheme ?? read(THEME)) === 'light' ? 'light' : 'dark';

export function useSiteTheme() { return useSyncExternalStore(subscribe, currentTheme, () => 'dark' as SiteTheme); }
export function setSiteTheme(theme: SiteTheme) {
  document.documentElement.dataset.siteTheme = theme;
  write(THEME, theme);
  window.dispatchEvent(new Event(CHANGED));
}
/** Applies the saved theme after moving here from a page that did not run `themeScript`. */
export function applySavedTheme() { if (currentTheme() === 'light') document.documentElement.dataset.siteTheme = 'light'; }
/** The same, inline, so a light-theme visitor never sees the dark page flash first. */
export const themeScript = `try{if(localStorage.getItem('${THEME}')==='light')document.documentElement.dataset.siteTheme='light'}catch(e){}`;

/**
 * Remembers that this browser signed in, so the public header can link to the workspace without asking the API.
 * It grants nothing: the API still checks the real session.
 */
export function setSignedInHint(signedIn: boolean) {
  write(SIGNED_IN, signedIn ? '1' : null);
  window.dispatchEvent(new Event(CHANGED));
}
export function useSignedInHint() { return useSyncExternalStore(subscribe, () => read(SIGNED_IN) === '1', () => false); }
