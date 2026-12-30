import type { MetadataRoute } from 'next';
import { publicContent } from '@/components/public-site/content';
import { getAllArticles, getCategories } from '@/lib/research';

// Empty until the public address is set, so no build ever lists a wrong host.
export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL;
  if (!base) return [];
  const address = (path: string) => new URL(path, base).href;
  const articles = getAllArticles();
  const lastChange = (article: (typeof articles)[number]) => article.updated ?? article.date;
  // A list page changed when its most recently published or updated article did.
  const newest = (list: typeof articles) => (list.length ? lastChange(list.reduce((latest, article) => (lastChange(article) > lastChange(latest) ? article : latest))) : undefined);
  return [
    ...['', ...Object.keys(publicContent)].map(path => ({ url: address('/' + path) })),
    { url: address('/research'), lastModified: newest(articles) },
    { url: address('/research/methodology') },
    ...getCategories().map(category => ({ url: address(`/research/${category.slug}`), lastModified: newest(articles.filter(article => article.category === category.slug)) })),
    ...articles.map(article => ({ url: address(article.href), lastModified: lastChange(article) })),
  ];
}
