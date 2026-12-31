/** Shapes shared by the index builder (server), the scorer (anywhere) and the search box (browser). */

/**
 * Where an entry comes from. "answer" is a short prepared answer that the owner approved for the homepage.
 * "page" is the opening of a public page, or one feature described on it.
 */
export type SearchKind = 'answer' | 'faq' | 'page' | 'methodology' | 'article';

export interface SearchEntry {
  kind: SearchKind;
  /** The question, the section heading or the article title. */
  title: string;
  /** The text shown to the visitor: an FAQ answer, a page opening, a methodology section or an article summary. Never a full article. */
  text: string;
  /** The page the text comes from. */
  href: string;
  /** Extra words the search may match but the page does not show: tags, tickers, sector, short forms used in the article. */
  keywords?: string[];
  /** Research category slug, for articles only. */
  category?: string;
  /** Words of the link, when the default for the kind does not fit. */
  linkText?: string;
}

export interface SearchIndex {
  version: 1;
  entries: SearchEntry[];
}

export interface SearchHit {
  entry: SearchEntry;
  /** Ranking value. Only meaningful when compared with other hits of the same search. */
  score: number;
  /** Share of the question's words found in the entry, from 0 to 1, with rare words counting more. */
  coverage: number;
}
