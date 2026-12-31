'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Activity, BookOpen, Briefcase, Calculator, ChevronDown, Clock, FileText, History, Home, Inbox, LayoutDashboard, LifeBuoy, LineChart, LogOut,
  Menu, Moon, Newspaper, NotebookPen, Search, Settings, ShieldCheck, Star, Sun, UserRound, Users, X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { feature } from '@ns-afia/plan-rules';
import type { FeatureKey, PlanId } from '@ns-afia/plan-rules';
import { siteFont } from '@/components/public-site/font';
import { ThemeScript } from '@/components/public-site/theme-script';
import { applySavedTheme, setSiteTheme, useSiteTheme } from '@/lib/site-preferences';
import { Badge, StatusPill } from './kit';
import '@/styles/public-site.css';
import './app.css';

export type ShellRole = 'USER' | 'ADMIN' | 'SUPERADMIN';
export interface ShellUser { name: string; email: string; role: ShellRole; plan: PlanId; planName: string }

export interface AppShellProps {
  user: ShellUser;
  /** 'admin' puts the Admin group first. Customers never see that group. */
  variant: 'customer' | 'admin';
  /** For people, for example "31 Dec 2026, 10:02 PKT". Null when no checked prices are saved. */
  lastPriceUpdate: string | null;
  /** Shows the "Preview with sample data" bar and turns sign-out into a way back to the site. */
  preview?: boolean;
  /** Previews use this to keep links inside the preview. Return null to show a link as plain text. */
  resolveHref?: (href: string) => string | null;
  onSignOut?: () => void;
  children: ReactNode;
}

interface NavItem { label: string; href: string; icon: LucideIcon; featureKey?: FeatureKey }

const CUSTOMER_NAV: NavItem[] = [
  { label: 'Home', href: '/dashboard', icon: Home },
  { label: 'Market', href: '/market-overview', icon: LineChart, featureKey: 'market_table' },
  { label: 'Research', href: '/research', icon: BookOpen, featureKey: 'research_library' },
  { label: 'Watchlist', href: '/watchlist', icon: Star, featureKey: 'watchlist' },
  { label: 'Notes', href: '/notes', icon: NotebookPen, featureKey: 'notes' },
  { label: 'Shariah screening', href: '/shariah', icon: ShieldCheck, featureKey: 'shariah_screening' },
  { label: 'Valuation tool', href: '/valuation', icon: Calculator, featureKey: 'valuation_tool' },
  { label: 'Portfolio', href: '/portfolio', icon: Briefcase, featureKey: 'portfolio' },
  { label: 'News', href: '/news', icon: Newspaper },
  { label: 'Research memos', href: '/ai-committee', icon: FileText },
  { label: 'Support', href: '/support', icon: LifeBuoy },
];
const ADMIN_NAV: NavItem[] = [
  { label: 'Overview', href: '/admin', icon: LayoutDashboard },
  { label: 'Users', href: '/admin/users', icon: Users },
  { label: 'Inquiries', href: '/admin/inquiries', icon: Inbox },
  { label: 'System', href: '/admin/system', icon: Activity },
  { label: 'Record of changes', href: '/admin/changes', icon: History },
];

/** The same mark as the public site (components/public-site/brand.tsx), with a link that suits the app. */
function AppBrand({ href }: { href: string }) {
  return <Link className="brand-lockup" href={href} aria-label="NS-AFIA home">
    <span className="brand-mark" aria-hidden="true"><svg viewBox="0 0 36 36" fill="none"><path d="M7 25V11l11 14V11l11 14V11" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M8 26 28 10" stroke="currentColor" strokeOpacity=".35" strokeWidth="1.4"/></svg></span>
    <span>NS<span className="brand-dash">–</span>AFIA</span>
  </Link>;
}

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase() ?? '').join('') || 'N';
const roleLabel = (role: ShellRole) => (role === 'SUPERADMIN' ? 'Super administrator' : role === 'ADMIN' ? 'Administrator' : null);

/** Closes a small panel on Escape, on a click outside it and when focus leaves it. */
function useDismiss(open: boolean, close: () => void, box: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      close();
      box.current?.querySelector<HTMLElement>('input, button')?.focus();
    };
    const onPointer = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) close(); };
    const onFocus = (event: FocusEvent) => { if (!box.current?.contains(event.target as Node)) close(); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer);
    window.addEventListener('focusin', onFocus);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onPointer); window.removeEventListener('focusin', onFocus); };
  }, [open, close, box]);
}

export function AppShell({ user, variant, lastPriceUpdate, preview, resolveHref, onSignOut, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const light = useSiteTheme() === 'light';
  const [drawer, setDrawer] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [query, setQuery] = useState('');
  const sidebar = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const searchBox = useRef<HTMLDivElement>(null);
  const accountBox = useRef<HTMLDivElement>(null);
  const searchPanelId = useId();
  const accountPanelId = useId();

  const resolve = (href: string) => (resolveHref ? resolveHref(href) : href);
  const isAdmin = user.role === 'ADMIN' || user.role === 'SUPERADMIN';
  const groups: { title: string | null; items: NavItem[] }[] = [{ title: isAdmin ? 'Research' : null, items: CUSTOMER_NAV }];
  // Hiding the links is for tidiness only. The API is what refuses an account without the role.
  if (isAdmin) groups[variant === 'admin' ? 'unshift' : 'push']({ title: 'Admin', items: ADMIN_NAV });
  const homeHref = resolve(variant === 'admin' ? '/admin' : '/dashboard') ?? '/';

  useEffect(() => { applySavedTheme(); }, []);
  useDismiss(searchOpen, () => setSearchOpen(false), searchBox);
  useDismiss(accountOpen, () => setAccountOpen(false), accountBox);

  // The drawer (phones and tablets): focus stays inside while it is open, Escape closes it.
  useEffect(() => {
    if (!drawer) return;
    const panel = sidebar.current;
    const toggle = menuButton.current;
    const focusable = () => Array.from(panel?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') ?? []);
    focusable()[0]?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setDrawer(false); return; }
      if (event.key !== 'Tab') return;
      const items = focusable();
      const first = items[0], last = items[items.length - 1];
      if (!first || !last) return;
      if (!panel?.contains(document.activeElement)) { event.preventDefault(); first.focus(); }
      else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    const wide = window.matchMedia('(min-width: 1024px)');
    const onWide = () => { if (wide.matches) setDrawer(false); };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    wide.addEventListener('change', onWide);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', onKey);
      wide.removeEventListener('change', onWide);
      toggle?.focus();
    };
  }, [drawer]);

  // A section's home ("/admin", or "/preview/admin" in a preview) is current only on its own address; other links also on their sub-pages.
  const sectionRoots = [resolve('/dashboard'), resolve('/admin')];
  const isCurrent = (href: string) => pathname === href || (!sectionRoots.includes(href) && pathname.startsWith(href + '/'));
  const allItems = groups.flatMap(group => group.items);
  const term = query.trim().toLowerCase();
  const matches = allItems
    .map(item => ({ item, href: resolve(item.href) }))
    .filter((entry): entry is { item: NavItem; href: string } => entry.href !== null && (term === '' || entry.item.label.toLowerCase().includes(term)));

  return <div className={`public-site app-root ${siteFont.variable}${preview ? ' has-bar' : ''}`}>
    <ThemeScript/>
    <a className="app-skip" href="#app-main">Skip to content</a>
    {preview && <p className="app-preview-bar" role="note"><strong>Preview with sample data</strong><span>The people, lists and records are examples. Nothing here is a real account.</span></p>}

    {drawer && <div className="app-backdrop" onClick={() => setDrawer(false)} aria-hidden="true"/>}
    <aside ref={sidebar} id="app-sidebar" className={'app-sidebar' + (drawer ? ' is-open' : '')} aria-label="App navigation">
      <div className="app-sidebar-head">
        <AppBrand href={homeHref}/>
        <button type="button" className="app-icon-button app-sidebar-close" aria-label="Close menu" onClick={() => setDrawer(false)}><X size={20} aria-hidden="true"/></button>
      </div>
      <nav className="app-nav" aria-label="Main">
        {groups.map(group => <div className="app-nav-group" key={group.title ?? 'main'}>
          {group.title && <p className="app-nav-heading">{group.title}</p>}
          <ul>
            {group.items.map(item => {
              const href = resolve(item.href);
              const status = item.featureKey ? feature(item.featureKey).status : 'Available';
              const Icon = item.icon;
              const inner = <><Icon size={18} aria-hidden="true"/><span>{item.label}</span>{status === 'Planned' ? <StatusPill status="Planned"/> : !href && <span className="app-nav-tag">Not in preview</span>}</>;
              return <li key={item.href}>
                {href
                  ? <Link className="app-nav-item" href={href} aria-current={isCurrent(href) ? 'page' : undefined} onClick={() => setDrawer(false)}>{inner}</Link>
                  : <span className="app-nav-item">{inner}</span>}
              </li>;
            })}
          </ul>
        </div>)}
      </nav>
      <div className="app-sidebar-foot">
        <strong>{user.planName} plan</strong>
        {preview ? 'Preview: only some pages open here.' : roleLabel(user.role) ?? 'For research and education.'}
      </div>
    </aside>

    <div className="app-column">
      <header className="app-topbar">
        <button ref={menuButton} type="button" className="app-icon-button app-menu-button" aria-label="Open menu" aria-expanded={drawer} aria-controls="app-sidebar" onClick={() => setDrawer(true)}><Menu size={22} aria-hidden="true"/></button>
        <div className="app-topbar-brand"><AppBrand href={homeHref}/></div>

        <div className="app-search" ref={searchBox} role="search">
          <Search size={17} aria-hidden="true"/>
          <input className="app-input" type="search" placeholder="Find a page" aria-label="Find a page in the app" autoComplete="off"
            aria-describedby={searchOpen ? searchPanelId + '-note' : undefined} value={query}
            onChange={event => { setQuery(event.target.value); setSearchOpen(true); }}
            onFocus={() => setSearchOpen(true)}
            onKeyDown={event => { if (event.key === 'Enter' && matches[0]) { setSearchOpen(false); setQuery(''); router.push(matches[0].href); } }}/>
          {searchOpen && <div className="app-popover" id={searchPanelId}>
            <p className="app-popover-note" id={searchPanelId + '-note'}>Company search is planned. For now this finds pages of the app.</p>
            {matches.length > 0
              ? <ul aria-label="Pages">{matches.map(({ item, href }) => <li key={item.href}><Link className="app-popover-item" href={href} onClick={() => { setSearchOpen(false); setQuery(''); }}><item.icon size={17} aria-hidden="true"/>{item.label}</Link></li>)}</ul>
              : <p className="app-popover-note" role="status">No page matches “{query.trim()}”.</p>}
          </div>}
        </div>

        <p className="app-stamp"><Clock size={15} aria-hidden="true"/>{lastPriceUpdate ? <>Prices read on {lastPriceUpdate}</> : 'Prices not available'}</p>

        <button type="button" className="app-icon-button" aria-label={light ? 'Use dark theme' : 'Use light theme'} onClick={() => setSiteTheme(light ? 'dark' : 'light')}>{light ? <Moon size={19} aria-hidden="true"/> : <Sun size={19} aria-hidden="true"/>}</button>

        <div className="app-account" ref={accountBox}>
          <button type="button" className="app-account-button" aria-expanded={accountOpen} aria-controls={accountPanelId} aria-label={`Account: ${user.name}`} onClick={() => setAccountOpen(!accountOpen)}>
            <span className="app-avatar" aria-hidden="true">{initials(user.name)}</span>
            <span className="app-account-name">{user.name}</span>
            <ChevronDown size={16} aria-hidden="true"/>
          </button>
          {accountOpen && <div className="app-popover" id={accountPanelId}>
            <div className="app-account-who">
              <strong>{user.name}</strong>
              <span>{user.email}</span>
              <Badge tone="accent">{user.planName} plan{roleLabel(user.role) ? ` · ${roleLabel(user.role)}` : ''}</Badge>
            </div>
            <ul>
              {([['Account', '/account', UserRound], ['Settings', '/settings', Settings]] as const).map(([label, path, Icon]) => {
                const href = resolve(path);
                return href && <li key={path}><Link className="app-popover-item" href={href} onClick={() => setAccountOpen(false)}><Icon size={17} aria-hidden="true"/>{label}</Link></li>;
              })}
            </ul>
            {preview && <p className="app-popover-note">Account and settings pages are not part of this preview.</p>}
            <hr/>
            {preview
              ? <Link className="app-popover-item" href="/"><LogOut size={17} aria-hidden="true"/>Leave the preview</Link>
              : <button type="button" className="app-popover-item" onClick={() => { setAccountOpen(false); onSignOut?.(); }}><LogOut size={17} aria-hidden="true"/>Sign out</button>}
          </div>}
        </div>
      </header>

      <main id="app-main" className="app-content" tabIndex={-1}>{children}</main>
      <p className="app-footnote">For research and education. NS-AFIA does not place trades and does not tell you what to buy or sell. Market information can be late, incomplete or wrong.</p>
    </div>
  </div>;
}
