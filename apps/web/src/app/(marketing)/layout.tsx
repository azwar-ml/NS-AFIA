import { SiteFooter, SiteHeader } from '@/components/public-site/chrome';
import { siteFont } from '@/components/public-site/font';
import { RevealOnScroll } from '@/components/public-site/reveal';
import { ThemeScript } from '@/components/public-site/theme-script';
import '@/styles/public-site.css';
import '@/styles/site-chrome.css';
import '@/styles/home.css';
import '@/styles/top-stocks.css';
import '@/styles/walkthrough.css';
import '@/styles/pricing.css';
import '@/styles/faq.css';
import '@/styles/assistant.css';
// Last, because it adjusts the hero and header rules above.
import '@/styles/hero-video.css';

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return <div className={`public-site ${siteFont.variable}`}><ThemeScript/><a href="#main-content" className="skip-main">Skip to content</a><SiteHeader/><main id="main-content">{children}</main><SiteFooter/><RevealOnScroll/></div>;
}
