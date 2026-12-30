'use client';

import { themeScript } from '@/lib/site-preferences';

/** Runs while the server's HTML is being read. React never runs scripts it renders in the browser, so mark those inert. */
export function ThemeScript() {
  return <script type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: themeScript }}/>;
}
