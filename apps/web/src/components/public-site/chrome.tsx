'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, Menu, Moon, Sun, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Brand } from './brand';
import { applySavedTheme, setSiteTheme, useSignedInHint, useSiteTheme } from '@/lib/site-preferences';

type LinkItem = [label: string, href: string];
// Demo is in the footer: with Research added, the header had no room for it at 1024px.
const navigation: LinkItem[] = [['Product','/product'], ['Research','/research'], ['Solutions','/solutions'], ['Markets','/markets'], ['Technology','/technology'], ['Pricing','/pricing'], ['Resources','/resources']];
const groups: [title: string, links: LinkItem[]][] = [
  ['Platform', [['Product','/product'], ['Features','/features'], ['Technology','/technology'], ['Pricing','/pricing'], ['Demo','/demo']]],
  ['Solutions', [['Investors','/solutions/investors'], ['Analysts','/solutions/analysts'], ['Institutions','/solutions/institutions'], ['Researchers','/solutions/researchers']]],
  ['Company', [['About','/about'], ['Research','/research'], ['Methodology','/research/methodology'], ['Resources','/resources'], ['FAQ','/faq'], ['Contact','/contact']]],
  ['Legal', [['Privacy','/privacy'], ['Terms','/terms'], ['Risk disclosure','/risk-disclosure']]],
];

export function SiteHeader() {
  const path = usePathname();
  const signedIn = useSignedInHint();
  const light = useSiteTheme() === 'light';
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    applySavedTheme();
    const update = () => setScrolled(window.scrollY > 20);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  useEffect(() => {
    if (!open) return;
    // The menu comes before its button in the page, so move focus into it.
    document.querySelector<HTMLElement>('#site-navigation a')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        document.getElementById('site-menu-toggle')?.focus();
      }
    };
    const onPointer = (event: PointerEvent) => { if (!(event.target as Element).closest('.site-header')) setOpen(false); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onPointer); };
  }, [open]);
  const close = () => setOpen(false);
  return <header className={'site-header' + (scrolled ? ' is-scrolled' : '')}>
    <div className="site-width site-nav">
      <Brand />
      <nav id="site-navigation" aria-label="Main navigation" className={open ? 'nav-links open' : 'nav-links'}>
        {navigation.map(([label, href]) => <Link aria-current={path === href ? 'page' : path.startsWith(href + '/') ? 'true' : undefined} key={href} href={href} onClick={close}>{label}</Link>)}
        {!signedIn && <Link className="nav-mobile-signin" href="/login" onClick={close}>Sign in</Link>}
      </nav>
      <div className="nav-actions">
        <button type="button" className="icon-action theme-action" aria-label={light ? 'Use dark theme' : 'Use light theme'} onClick={() => setSiteTheme(light ? 'dark' : 'light')}>{light ? <Moon size={18}/> : <Sun size={18}/>}</button>
        {!signedIn && <Link className="sign-in-link" href="/login">Sign in</Link>}
        <Link className="site-button nav-cta" href={signedIn ? '/dashboard' : '/register'}>{signedIn ? 'Workspace' : 'Get started'} <ArrowUpRight size={15} aria-hidden="true"/></Link>
        <button type="button" id="site-menu-toggle" className="icon-action menu-toggle" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="site-navigation" onClick={() => setOpen(!open)}>{open ? <X/> : <Menu/>}</button>
      </div>
    </div>
  </header>;
}

export function SiteFooter() {
  return <footer className="site-footer"><div className="site-width">
    <div className="footer-grid">
      <div><Brand/><p>Research for the Pakistan Stock Exchange, with the evidence in view.</p></div>
      {groups.map(([title, links]) => <div key={title}><h2>{title}</h2><ul>{links.map(([label, href]) => <li key={href}><Link href={href}>{label}</Link></li>)}</ul></div>)}
    </div>
    <div className="footer-end"><p>For research and education. NS-AFIA does not execute trades. Market information can be late, incomplete or wrong, and investments can lose value.</p><span>© NS-AFIA</span></div>
  </div></footer>;
}
