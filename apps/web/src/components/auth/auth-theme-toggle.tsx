'use client';

import { Moon, Sun } from 'lucide-react';
import { useEffect } from 'react';
import { applySavedTheme, setSiteTheme, useSiteTheme } from '@/lib/site-preferences';

/** The same saved choice as the public header, so a sign-in page opened directly keeps the visitor's theme. */
export function AuthThemeToggle() {
  const light = useSiteTheme() === 'light';
  // Arriving from the signed-in app, the inline script has not run for this page.
  useEffect(() => { applySavedTheme(); }, []);
  return <button type="button" className="auth-icon-button" aria-label={light ? 'Use dark theme' : 'Use light theme'} onClick={() => setSiteTheme(light ? 'dark' : 'light')}>
    {light ? <Moon size={18} aria-hidden="true"/> : <Sun size={18} aria-hidden="true"/>}
  </button>;
}
