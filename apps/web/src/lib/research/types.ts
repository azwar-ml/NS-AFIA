/** Shared types for the research section. The loader fills them at build time from apps/web/content/research. */

export type ResearchCategorySlug =
  | 'macro-policy'
  | 'market-structure'
  | 'sector-deep-dives'
  | 'institutional-flows'
  | 'company-analysis'
  | 'educational';

export interface ResearchCategory {
  slug: ResearchCategorySlug;
  /** Short name shown to readers, for example "Macro & Policy". */
  label: string;
  description: string;
  /** Number of published articles in the category. */
  count: number;
}

export interface ResearchSource {
  name: string;
  publisher?: string;
  note?: string;
  /** Web address of the source, http or https only. */
  url?: string;
  /** When the source was published, as the article states it. */
  publishedDate?: string;
}

/** Everything a card, a list or a search box needs. Safe to pass to a client component. */
export interface ResearchArticleMeta {
  category: ResearchCategorySlug;
  categoryLabel: string;
  slug: string;
  /** Site path, always /research/<category>/<slug>. */
  href: string;
  title: string;
  summary: string;
  /** Publish date, ISO yyyy-mm-dd. */
  date: string;
  /** Last update, ISO yyyy-mm-dd, when the article gives one. */
  updated: string | null;
  /** The date the figures refer to, as the article states it, when present. */
  dataAsOf: string | null;
  readingMinutes: number;
  tags: string[];
  tickers: string[];
  sector: string | null;
}

export interface ResearchHeading {
  id: string;
  text: string;
  /** 2 for h2, 3 for h3. */
  level: 2 | 3;
}

export interface ResearchArticle extends ResearchArticleMeta {
  /** The MDX body without the front matter. */
  body: string;
  /** Number of lines above the body in the file, so error messages can name the real line. */
  bodyLineOffset: number;
  sources: ResearchSource[];
  disclaimer: string | null;
  headings: ResearchHeading[];
  /** True when the body already contains a <SourceBox>. */
  hasSourceBox: boolean;
}
