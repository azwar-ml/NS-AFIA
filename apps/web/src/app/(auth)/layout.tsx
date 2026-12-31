import Image from 'next/image';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { AppProviders } from '@/components/app-providers';
import { AuthAccountsScript } from '@/components/auth/auth-accounts-script';
import { AuthThemeToggle } from '@/components/auth/auth-theme-toggle';
import { Brand } from '@/components/public-site/brand';
import { siteFont } from '@/components/public-site/font';
import { ThemeScript } from '@/components/public-site/theme-script';
import '@/styles/public-site.css';
import '@/components/auth/auth.css';

export const metadata = { robots: { index: false, follow: false } };

// Only what is true today. Keep these in step with the homepage and the FAQ.
const points: [title: string, text: string][] = [
  ['Pakistan Stock Exchange companies', 'Research on companies listed on the PSX, in one place.'],
  ['Missing evidence is stated', 'When a figure is not there, the result says so and does not guess.'],
  ['No buy or sell signals', 'NS-AFIA is for research. It places no trades.'],
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <AppProviders>
    <div className={`auth-page public-site ${siteFont.variable}`}>
      {/* Applies the saved theme before the page is painted, as the public pages do. */}
      <ThemeScript/>
      <AuthAccountsScript/>
      <aside className="auth-panel" aria-label="About NS-AFIA">
        <Image fill src="/images/psx-research.webp" alt="" sizes="(max-width: 959px) 1px, 42vw"/>
        <Brand/>
        <div className="auth-panel-body">
          <p className="auth-panel-title">PSX research with the evidence in view.</p>
          <ul className="auth-points">
            {points.map(([title, text]) => <li key={title}><Check size={18} aria-hidden="true"/><div><strong>{title}</strong><span>{text}</span></div></li>)}
          </ul>
        </div>
        <p className="auth-panel-foot">For research and education. Market information can be late, incomplete or wrong, and investments can lose value.</p>
      </aside>
      <div className="auth-column">
        <header className="auth-top"><Brand/><AuthThemeToggle/></header>
        <main className="auth-main">{children}</main>
        <footer className="auth-foot">
          <span>© NS-AFIA</span>
          <ul>
            <li><Link href="/privacy">Privacy</Link></li>
            <li><Link href="/terms">Terms</Link></li>
            <li><Link href="/risk-disclosure">Risk disclosure</Link></li>
          </ul>
        </footer>
      </div>
    </div>
  </AppProviders>;
}
