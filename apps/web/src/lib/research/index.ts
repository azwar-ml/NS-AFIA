import 'server-only';

import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';

import { extractHeadings } from './headings';
import type {
  ResearchArticle,
  ResearchArticleMeta,
  ResearchCategory,
  ResearchCategorySlug,
  ResearchSource,
} from './types';

/**
 * Research loader. Reads apps/web/content/research at build time.
 * Any problem in an article stops the build with a message that names the file.
 */

const CONTENT_DIR = path.join(process.cwd(), 'content', 'research');
const ARTICLES_DIR = path.join(CONTENT_DIR, 'articles');
const WORDS_PER_MINUTE = 220;

interface Library {
  categories: ResearchCategory[];
  articles: ResearchArticle[];
}

let library: Library | null = null;
let methodology: { title: string; body: string } | null = null;

function fail(file: string, message: string): never {
  throw new Error(`Research content error in ${file}: ${message}`);
}

/** Accepts "2026-08-06" (or a YAML date) and returns "2026-08-06". Anything else stops the build. */
function readDate(value: unknown, field: string, file: string): string {
  const text = value instanceof Date ? value.toISOString().slice(0, 10) : String(value ?? '').trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) fail(file, `"${field}" must be a date written as yyyy-mm-dd, found "${text}".`);
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    fail(file, `"${field}" is not a real calendar date: "${text}".`);
  }
  return text;
}

function readText(value: unknown, field: string, file: string): string {
  if (typeof value !== 'string' || !value.trim()) fail(file, `"${field}" is missing.`);
  return value.trim();
}

function readOptionalText(value: unknown): string | null {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'number') return String(value);
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function readList(value: unknown, field: string, file: string): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) fail(file, `"${field}" must be a list.`);
  return value.map((item) => String(item).trim()).filter(Boolean);
}

function readSources(value: unknown, file: string): ResearchSource[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) fail(file, '"sources" must be a list.');
  return value.map((item, index) => {
    if (typeof item === 'string' && item.trim()) return { name: item.trim() };
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      const record = item as Record<string, unknown>;
      const name = readOptionalText(record.name) ?? readOptionalText(record.title);
      if (!name) fail(file, `source ${index + 1} has no name.`);
      const source: ResearchSource = { name };
      const publisher = readOptionalText(record.publisher);
      const note = readOptionalText(record.note);
      const url = readOptionalText(record.url);
      const publishedDate = readOptionalText(record.published_date);
      if (publisher) source.publisher = publisher;
      if (note) source.note = note;
      if (publishedDate) source.publishedDate = publishedDate;
      if (url) {
        if (!/^https?:\/\/[^\s]+$/i.test(url)) fail(file, `source ${index + 1} has an address that is not http or https: "${url}".`);
        source.url = url;
      }
      return source;
    }
    return fail(file, `source ${index + 1} is not text or a named entry.`);
  });
}

/** Counts words in the body, leaving out component tags, links' addresses and markdown marks. */
function countWords(body: string): number {
  const text = body
    .replace(/<\/?[A-Za-z][^>]*>/g, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[|#*_`>~-]+/g, ' ');
  return text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
}

function readCategories(): Omit<ResearchCategory, 'count'>[] {
  const file = 'content/research/categories.json';
  const raw: unknown = JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, 'categories.json'), 'utf8'));
  if (!Array.isArray(raw) || raw.length === 0) fail(file, 'expected a list of categories.');
  return raw.map((item) => {
    const record = item as Record<string, unknown>;
    return {
      slug: readText(record.slug, 'slug', file) as ResearchCategorySlug,
      label: readText(record.label, 'label', file),
      description: readText(record.description, 'description', file),
    };
  });
}

function readArticle(
  folder: ResearchCategorySlug,
  fileName: string,
  labels: Map<string, string>,
): ResearchArticle {
  const file = `content/research/articles/${folder}/${fileName}`;
  let raw: string;
  let parsed: matter.GrayMatterFile<string>;
  try {
    raw = fs.readFileSync(path.join(ARTICLES_DIR, folder, fileName), 'utf8');
    parsed = matter(raw);
  } catch (error) {
    fail(file, `the front matter could not be read (${error instanceof Error ? error.message : String(error)}).`);
  }
  const data = parsed.data as Record<string, unknown>;

  const slug = fileName.replace(/\.mdx$/, '').replace(/^\d{4}-\d{2}-\d{2}[-_]/, '');
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) fail(file, `the file name gives a slug that is not lower-case words joined by hyphens: "${slug}".`);

  const category = readText(data.category, 'category', file);
  if (category !== folder) fail(file, `category "${category}" does not match its folder "${folder}".`);

  const body = parsed.content.trim();
  if (!body) fail(file, 'the article has no text.');

  const date = readDate(data.date, 'date', file);
  const updated = data.updated === undefined || data.updated === null ? null : readDate(data.updated, 'updated', file);

  return {
    category: folder,
    categoryLabel: labels.get(folder) ?? folder,
    slug,
    href: `/research/${folder}/${slug}`,
    title: readText(data.title, 'title', file),
    summary: readText(data.summary, 'summary', file),
    date,
    updated,
    dataAsOf: readOptionalText(data.dataAsOf),
    readingMinutes: Math.max(1, Math.ceil(countWords(body) / WORDS_PER_MINUTE)),
    tags: readList(data.tags, 'tags', file),
    tickers: readList(data.tickers, 'tickers', file),
    sector: readOptionalText(data.sector),
    body,
    bodyLineOffset: raw.slice(0, Math.max(0, raw.indexOf(body))).split('\n').length - 1,
    sources: readSources(data.sources, file),
    disclaimer: readOptionalText(data.disclaimer),
    headings: extractHeadings(body),
    hasSourceBox: /<SourceBox[\s>]/.test(body),
  };
}

function loadLibrary(): Library {
  // Cached for the whole build. In development the files are read again so edits show up.
  if (library && process.env.NODE_ENV === 'production') return library;

  const categoryList = readCategories();
  const labels = new Map<string, string>(categoryList.map((category) => [category.slug, category.label]));

  const folders = fs
    .readdirSync(ARTICLES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  for (const folder of folders) {
    if (!labels.has(folder)) fail(`content/research/articles/${folder}`, 'this folder is not a category in categories.json.');
  }

  const articles: ResearchArticle[] = [];
  const seen = new Map<string, string>();
  for (const folder of folders) {
    const files = fs.readdirSync(path.join(ARTICLES_DIR, folder)).filter((name) => name.endsWith('.mdx')).sort();
    for (const fileName of files) {
      const article = readArticle(folder as ResearchCategorySlug, fileName, labels);
      const earlier = seen.get(article.slug);
      if (earlier) fail(`content/research/articles/${folder}/${fileName}`, `duplicate slug "${article.slug}", already used by ${earlier}.`);
      seen.set(article.slug, `content/research/articles/${folder}/${fileName}`);
      articles.push(article);
    }
  }

  articles.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, 'en'));

  const categories = categoryList.map((category) => ({
    ...category,
    count: articles.filter((article) => article.category === category.slug).length,
  }));

  library = { categories, articles };
  return library;
}

/** Drops the heavy fields so the result is safe and small enough to pass to a client component. */
function toMeta(article: ResearchArticle): ResearchArticleMeta {
  return {
    category: article.category,
    categoryLabel: article.categoryLabel,
    slug: article.slug,
    href: article.href,
    title: article.title,
    summary: article.summary,
    date: article.date,
    updated: article.updated,
    dataAsOf: article.dataAsOf,
    readingMinutes: article.readingMinutes,
    tags: article.tags,
    tickers: article.tickers,
    sector: article.sector,
  };
}

/** Categories in the order of categories.json, each with its number of articles. */
export function getCategories(): ResearchCategory[] {
  return loadLibrary().categories;
}

/** Every article, newest first by date, then by title. */
export function getAllArticles(): ResearchArticleMeta[] {
  return loadLibrary().articles.map(toMeta);
}

export function getArticlesByCategory(slug: string): ResearchArticleMeta[] {
  return loadLibrary()
    .articles.filter((article) => article.category === slug)
    .map(toMeta);
}

export function getArticle(category: string, slug: string): ResearchArticle | null {
  return loadLibrary().articles.find((article) => article.category === category && article.slug === slug) ?? null;
}

/**
 * Related reading: the same category first, then other articles that share a tag or a ticker,
 * then the newest of the rest so the list is always full. Never the article itself.
 */
export function getRelatedArticles(article: ResearchArticleMeta, count = 3): ResearchArticleMeta[] {
  const keys = new Set([...article.tags, ...article.tickers].map((key) => key.toLowerCase()));
  const shared = (other: ResearchArticleMeta) =>
    [...other.tags, ...other.tickers].filter((key) => keys.has(key.toLowerCase())).length;

  // Articles arrive newest first and the sort is stable, so ties stay newest first.
  const others = loadLibrary()
    .articles.filter((other) => !(other.category === article.category && other.slug === article.slug))
    .map((other) => ({
      other,
      sameCategory: other.category === article.category ? 1 : 0,
      overlap: shared(other),
    }))
    .sort((a, b) => b.sameCategory - a.sameCategory || b.overlap - a.overlap);

  return others.slice(0, Math.max(0, count)).map((entry) => toMeta(entry.other));
}

/** The research methodology page: the first "# " line is the title, the rest is the body. */
export function getMethodology(): { title: string; body: string } {
  if (methodology && process.env.NODE_ENV === 'production') return methodology;
  const file = 'content/research/methodology.md';
  const raw = fs.readFileSync(path.join(CONTENT_DIR, 'methodology.md'), 'utf8').replace(/^\uFEFF/, '');
  const match = /^\s*#\s+(.+?)\s*\r?\n([\s\S]*)$/.exec(raw);
  if (!match) fail(file, 'the file must start with a "# Title" line.');
  methodology = { title: match[1].trim(), body: match[2].trim() };
  return methodology;
}

export type { ResearchArticle, ResearchArticleMeta, ResearchCategory, ResearchCategorySlug } from './types';
