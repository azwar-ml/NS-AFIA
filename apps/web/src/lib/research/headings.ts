/** Heading ids for the contents list. Shared by the loader and the renderer so both give the same id. */

import type { ResearchHeading } from './types';

/** "The 20-second view" becomes "the-20-second-view". */
export function slugifyHeading(text: string): string {
  const slug = text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'section';
}

/** Removes simple inline markdown so the contents list shows plain text. */
function plainText(markdown: string): string {
  return markdown
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`~]/g, '')
    .replace(/\s+#+\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Lists the h2 and h3 headings of a markdown body, in order, with unique ids. Code blocks are skipped. */
export function extractHeadings(body: string): ResearchHeading[] {
  const headings: ResearchHeading[] = [];
  const used = new Map<string, number>();
  let fence: string | null = null;

  for (const line of body.split(/\r?\n/)) {
    const fenceMatch = /^\s{0,3}(`{3,}|~{3,})/.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      if (fence === null) fence = marker;
      else if (fence === marker) fence = null;
      continue;
    }
    if (fence !== null) continue;

    const match = /^\s{0,3}(#{2,3})\s+(.+?)\s*$/.exec(line);
    if (!match) continue;
    const text = plainText(match[2]);
    if (!text) continue;

    const base = slugifyHeading(text);
    const seen = used.get(base) ?? 0;
    used.set(base, seen + 1);
    headings.push({
      id: seen === 0 ? base : `${base}-${seen + 1}`,
      text,
      level: match[1].length === 2 ? 2 : 3,
    });
  }
  return headings;
}
