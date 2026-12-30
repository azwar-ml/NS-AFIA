import localFont from 'next/font/local';

// Inter (SIL Open Font License, see styles/fonts/inter-OFL.txt). Kept in the repository so builds need no network,
// and applied only to public pages: the signed-in app keeps its current look until its own step.
export const siteFont = localFont({
  src: '../../styles/fonts/inter-latin.woff2',
  weight: '400 800',
  display: 'swap',
  variable: '--font-site',
});
