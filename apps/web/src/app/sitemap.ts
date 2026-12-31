import type { MetadataRoute } from 'next';
import { publicContent } from '@/components/public-site/content';
import { getMarketSnapshot } from '@/lib/market';
import { companySymbols } from '@/lib/market/company';
import { companyPath } from '@/lib/market/paths';
import { getAllArticles, getCategories } from '@/lib/research';

// Rebuilt as often as the homepage, so the company pages listed follow the stock table.
export const revalidate = 900;

// Empty until the public address is set, so no build ever lists a wrong host.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL;
  if (!base) return [];
  const address = (path: string) => new URL(path, base).href;
  const articles = getAllArticles();
  // The company pages that exist now, from the one PSX reading saved for the trading day. This never asks PSX again.
  const companies = companySymbols(await getMarketSnapshot());
  const lastChange = (article: (typeof articles)[number]) => article.updated ?? article.date;
  // A list page changed when its most recently published or updated article did.
  const newest = (list: typeof articles) => (list.length ? lastChange(list.reduce((latest, article) => (lastChange(article) > lastChange(latest) ? article : latest))) : undefined);
  return [
    ...['', ...Object.keys(publicContent)].map(path => ({ url: address('/' + path) })),
    ...companies.map(symbol => ({ url: address(companyPath(symbol)) })),
    { url: address('/research'), lastModified: newest(articles) },
    { url: address('/research/methodology') },
    ...getCategories().map(category => ({ url: address(`/research/${category.slug}`), lastModified: newest(articles.filter(article => article.category === category.slug)) })),
    ...articles.map(article => ({ url: address(article.href), lastModified: lastChange(article) })),
  ];
}
