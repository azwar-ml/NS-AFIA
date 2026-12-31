import 'server-only';

import { publicContent, questions } from '@/components/public-site/content';
import { glossaryTerms } from '@/components/public-site/glossary';
import { getAllArticles, getArticle, getMethodology } from '@/lib/research';
import { slugifyHeading } from '@/lib/research/headings';
import { preparedAnswers } from './prepared';
import { tokenise } from './scorer';
import type { SearchEntry, SearchIndex } from './types';

/**
 * Builds the search index from the published pages: the FAQ, the public pages, the research methodology and the
 * research articles. It runs when the site is built. An article gives its title, summary, tags, tickers and sector,
 * never its full text.
 */

/**
 * Other words a visitor may use for an FAQ question. They help the search find the answer and are never shown.
 * Keep them true to what the answer says. A question that is renamed in content.ts simply loses its extra words.
 */
const FAQ_SEARCH_WORDS: Record<string, string[]> = {
  'What is NS-AFIA?': ['about', 'platform', 'website'],
  'Who is it for?': ['audience', 'users', 'investors'],
  'Does it support Pakistan equities?': ['coverage', 'covered', 'KSE-100'],
  'Does it execute trades?': ['trading', 'broker', 'orders', 'brokerage'],
  'What is neuro-symbolic AI?': ['artificial intelligence', 'neurosymbolic', 'machine learning'],
  'How is data verified?': ['accuracy', 'accurate', 'checked', 'reliable', 'updated', 'source'],
  'Who writes the research?': ['author', 'writer', 'analyst', 'byline'],
  'Is it free, and how do plans work?': ['cost', 'price', 'pricing', 'fee', 'subscription', 'paid', 'payment', 'charge'],
  'How are accounts secured?': ['password', 'security', 'safe', 'login', 'sign in'],
  'Can I manage portfolios?': ['holdings', 'watchlist'],
  'What works today?': ['features', 'available', 'ready', 'built'],
  'How can institutions request a demo?': ['enterprise', 'demonstration', 'institutional'],
};

/** Short forms a visitor may type. An article that uses one at least this often gets it as a keyword. */
const SHORT_FORM_MENTIONS = 3;
const SHORT_FORMS: Record<string, string> = {
  psx: 'PSX',
  kse100: 'KSE-100',
  kmi30: 'KMI-30',
  sbp: 'SBP',
  eps: 'EPS',
  pe: 'P/E',
  nav: 'NAV',
  etf: 'ETF',
  reit: 'REIT',
  ipo: 'IPO',
  tbill: 'T-bill',
};

/** Markdown to plain lines: bold marks and list dashes removed, each table row written as one sentence. */
function plainLines(markdown: string): string {
  const lines: string[] = [];
  let tableHead = true;
  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('|')) {
      const cells = line.split('|').map((cell) => cell.trim()).filter(Boolean);
      // The first row names the columns and the second draws the rule under it.
      if (cells.every((cell) => /^:?-+:?$/.test(cell))) {
        tableHead = false;
        continue;
      }
      if (tableHead) continue;
      const [first, ...rest] = cells;
      lines.push(`${first}: ${rest.join('. ')}.`);
      continue;
    }
    tableHead = true;
    lines.push(line.replace(/^[-*]\s+/, '').replace(/\*\*|__|`/g, ''));
  }
  return lines.join('\n');
}

/**
 * One entry for the opening of each public page, and one for each feature a page describes with a status label.
 * Cards without a status only point to another page, so they are left out.
 */
function pageEntries(): SearchEntry[] {
  const entries: SearchEntry[] = [];
  for (const [slug, page] of Object.entries(publicContent)) {
    const href = `/${slug}`;
    const text = [page.note ? `${page.note}.` : '', page.intro, ...(page.points ?? [])].filter(Boolean).join('\n');
    entries.push({ kind: 'page', title: page.title.replace(/\.$/, ''), text, href, keywords: [slug.replace(/[/-]/g, ' ')] });
    for (const [title, cardText, cardHref, , status] of page.cards ?? []) {
      if (!status) continue;
      // "2. Check" says little away from its page, so a numbered step carries the page title with it.
      const step = /^(\d+)\.\s*(.+)$/.exec(title);
      const pageTitle = page.title.replace(/\.$/, '');
      entries.push({
        kind: 'page',
        title: step ? `${pageTitle}, step ${step[1]}: ${step[2]}` : title,
        text: `${cardText}\nStatus: ${status}.`,
        href: cardHref ?? href,
      });
    }
  }
  return entries;
}

/** One entry for the opening of the methodology page and one for each of its sections. */
function methodologyEntries(): SearchEntry[] {
  const { title, body } = getMethodology();
  const href = '/research/methodology';
  const [opening, ...sections] = body.split(/^##\s+/m);
  const entries: SearchEntry[] = [];
  if (opening.trim()) entries.push({ kind: 'methodology', title, text: plainLines(opening), href });

  const used = new Map<string, number>();
  for (const section of sections) {
    const lineEnd = section.indexOf('\n');
    const heading = (lineEnd === -1 ? section : section.slice(0, lineEnd)).trim();
    const text = lineEnd === -1 ? '' : plainLines(section.slice(lineEnd + 1));
    if (!heading || !text) continue;
    // The same rule as extractHeadings, so the link lands on the heading.
    const base = slugifyHeading(heading);
    const seen = used.get(base) ?? 0;
    used.set(base, seen + 1);
    entries.push({ kind: 'methodology', title: heading, text, href: `${href}#${seen === 0 ? base : `${base}-${seen + 1}`}` });
  }
  return entries;
}

function articleEntries(): SearchEntry[] {
  return getAllArticles().map((article) => {
    const body = getArticle(article.category, article.slug)?.body ?? '';
    const mentions = new Map<string, number>();
    for (const word of tokenise(body)) {
      if (word in SHORT_FORMS) mentions.set(word, (mentions.get(word) ?? 0) + 1);
    }
    const shortForms = Object.keys(SHORT_FORMS)
      .filter((word) => (mentions.get(word) ?? 0) >= SHORT_FORM_MENTIONS)
      .map((word) => SHORT_FORMS[word]);

    const keywords: string[] = [];
    for (const keyword of [...article.tickers, ...article.tags, article.sector ?? '', article.categoryLabel, ...shortForms]) {
      if (keyword && !keywords.some((kept) => kept.toLowerCase() === keyword.toLowerCase())) keywords.push(keyword);
    }
    return { kind: 'article', title: article.title, text: article.summary, href: article.href, category: article.category, keywords };
  });
}

/** One prepared answer for each glossary term: the meaning and the limit, word for word as /glossary shows them. */
function glossaryEntries(): SearchEntry[] {
  return glossaryTerms.map((item) => ({
    kind: 'answer',
    title: item.question,
    text: `${item.meaning}\nLimit: ${item.limit}`,
    href: `/glossary#${item.slug}`,
    linkText: 'Open the glossary',
    keywords: item.keywords,
  }));
}

export function buildSearchIndex(): SearchIndex {
  return {
    version: 1,
    entries: [
      ...preparedAnswers,
      ...glossaryEntries(),
      ...questions.map(([question, answer]): SearchEntry => {
        const keywords = FAQ_SEARCH_WORDS[question];
        return { kind: 'faq', title: question, text: answer, href: '/faq', ...(keywords && { keywords }) };
      }),
      ...pageEntries(),
      ...methodologyEntries(),
      ...articleEntries(),
    ],
  };
}
