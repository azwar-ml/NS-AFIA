import type { FaqItem } from './faq-list';

/**
 * schema.org FAQPage data for search engines. Render it on one page only: /faq.
 * The answers must be the same text a visitor can read on that page.
 */
export function FaqStructuredData({ items }: { items: FaqItem[] }) {
  // A FAQPage with no questions is invalid markup, so publish nothing.
  if (items.length === 0) return null;

  const data = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map(([question, answer]) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: { '@type': 'Answer', text: answer },
    })),
  };

  // Escaping "<" means no question or answer can close the script tag.
  const json = JSON.stringify(data).replace(/</g, '\\u003c');

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
