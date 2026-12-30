import { SiteFooter, SiteHeader } from '@/components/public-site/chrome';
import { siteFont } from '@/components/public-site/font';
import { ThemeScript } from '@/components/public-site/theme-script';
import '@/styles/public-site.css';
import '@/styles/site-chrome.css';
import '@/styles/home.css';

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return <div className={`public-site ${siteFont.variable}`}><ThemeScript/><a href="#main-content" className="skip-main">Skip to content</a><SiteHeader/><main id="main-content">{children}</main><SiteFooter/></div>;
}
