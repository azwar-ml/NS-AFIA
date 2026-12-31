/**
 * Search over the published pages, without AI and without a package.
 * Pure functions: no browser and no Node features, so they can be tested alone.
 *
 * How a question is matched:
 * 1. Text is put in one plain form: lower case, short forms joined ("KSE-100", "kse 100" and "KSE100" become one
 *    word, "earnings per share" becomes "eps"), question words dropped, plurals cut.
 * 2. Each word of the question looks for the same word in an entry, then a word with the same start,
 *    then (5 letters or more) a word one letter away, then (8 letters or more) two letters away.
 * 3. A word found in the title counts most, then keywords, then the text. Rare words count more than common ones.
 * 4. An entry is only returned when most of the question was found in it. Otherwise the search returns nothing,
 *    and the page says so instead of showing a weak match.
 */

import type { SearchEntry, SearchHit, SearchIndex } from './types';

/** Long forms and spellings, replaced by one short word before the text is split. Order matters: longer first. */
const SHORT_FORMS: [RegExp, string][] = [
  [/\bns[\s-]?afia\b/g, 'nsafia'],
  [/\bpakistan stock exchange\b/g, 'psx'],
  [/\bkse[\s-]?100\b/g, 'kse100'],
  [/\bkse[\s-]?30\b/g, 'kse30'],
  [/\bkmi[\s-]?30\b/g, 'kmi30'],
  [/\bstate bank of pakistan\b|\bstate bank\b/g, 'sbp'],
  [/\bearnings?[\s-]per[\s-]share\b/g, 'eps'],
  [/\bp\s?\/\s?e\b|\bprice[\s-](?:to[\s-])?earnings?\b/g, 'pe'],
  [/\bnet asset values?\b/g, 'nav'],
  [/\bexchange[\s-]traded funds?\b/g, 'etf'],
  [/\breal[\s-]estate investment trusts?\b/g, 'reit'],
  [/\binitial public offer(?:ing)?s?\b/g, 'ipo'],
  [/\btreasury[\s-]bills?\b|\bt[\s-]?bills?\b/g, 'tbill'],
  [/\bexploration and production\b|\be\s?&\s?p\b/g, 'ep'],
  [/\bmarket[\s-]cap(?:itali[sz]ation)?\b/g, 'marketcap'],
  [/\busd\s?\/\s?pkr\b/g, 'usdpkr'],
];

/** Single words that mean the same thing here. Applied after plurals are cut. */
const SAME_WORD: Record<string, string> = {
  share: 'stock',
  equity: 'stock',
  scrip: 'stock',
  kse: 'kse100',
  kmi: 'kmi30',
  sharia: 'shariah',
  shariat: 'shariah',
  islamic: 'shariah',
  halal: 'shariah',
  indice: 'index',
  firm: 'company',
  tbil: 'tbill',
  // Past forms that the plural rule cannot reach.
  fell: 'fall',
  fallen: 'fall',
  rose: 'rise',
  risen: 'rise',
  bought: 'buy',
  sold: 'sell',
  grew: 'grow',
  held: 'hold',
  paid: 'pay',
};

/** Words that carry no topic: question words, helpers and their common misspellings. */
const SKIPPED = new Set(
  (
    'a an the and or of in on at to for from by with about as into than then so if ' +
    'is are was were be been am do does did has have had can could would will shall should may might must ' +
    'i me my we us our you your it its this that these those there here they them their he she ' +
    'what whats which who whom whose when where why how ' +
    'wat wats wht waht hw hwo wich whch wher wen ' +
    'please pls plz tell explain define definition meaning mean means show give get know want need ' +
    'come comes any some just also vs versus not no yes ' +
    'much many more most very really use used using between during while because but too each every other another such via ' +
    'good bad high low through within'
  ).split(' '),
);

const QUALITY_SAME = 1;
const QUALITY_SAME_START = 0.8;
const QUALITY_ONE_LETTER = 0.75;
const QUALITY_TWO_LETTERS = 0.62;

const WEIGHT_TITLE = 1;
const WEIGHT_KEYWORD = 0.85;
const WEIGHT_TEXT = 0.6;

/** Below these an entry is not shown at all. */
const MIN_COVERAGE = 0.66;
const MIN_RELEVANCE = 0.45;
/** A further match must come this close to the best one. */
const MIN_SHARE_OF_BEST = 0.55;

/** Lower case, accents removed, short forms joined, everything else that is not a letter or digit turned into a space. */
export function normalise(text: string): string {
  let plain = text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’‘`']s\b/g, '')
    .replace(/[’‘`']/g, '')
    .replace(/(\d),(?=\d{3}(?!\d))/g, '$1');
  for (const [pattern, short] of SHORT_FORMS) plain = plain.replace(pattern, ` ${short} `);
  return plain.replace(/[^a-z0-9]+/g, ' ').trim();
}

/** "companies" becomes "company", "prices" becomes "price". Short forms such as "eps" are left alone. */
function cutPlural(word: string): string {
  if (word.length <= 3 || /\d/.test(word)) return word;
  if (word.endsWith('ies') && word.length > 4) return `${word.slice(0, -3)}y`;
  if (/(?:sses|xes|ches|shes)$/.test(word)) return word.slice(0, -2);
  if (word.endsWith('s') && !/(?:ss|us|is)$/.test(word)) return word.slice(0, -1);
  return word;
}

/** The words of a text that the search compares, in order. */
export function tokenise(text: string): string[] {
  const words: string[] = [];
  for (const raw of normalise(text).split(' ')) {
    if (raw.length < 2 || SKIPPED.has(raw)) continue;
    const word = cutPlural(raw);
    words.push(SAME_WORD[word] ?? word);
  }
  return words;
}

/**
 * Number of single-letter changes between two words: a letter added, removed, replaced or swapped with its neighbour.
 * Stops early and returns max + 1 when the answer would be larger than max.
 */
export function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let beforePrevious: number[] = [];
  let previous: number[] = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const current: number[] = [i];
    let smallest = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let value = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        value = Math.min(value, beforePrevious[j - 2] + 1);
      }
      current[j] = value;
      if (value < smallest) smallest = value;
    }
    if (smallest > max) return max + 1;
    beforePrevious = previous;
    previous = current;
  }
  return previous[b.length];
}

const ENDINGS = new Set(
  's es d ed ing r er ers or ors ly ion ions ment ments ation ations ity ive e y ies ied n en ten'.split(' '),
);
/** Endings that only count after a longer start: "institution" and "institutional", but not "sign" and "signal". */
const LONG_WORD_ENDINGS = new Set(['al', 'ally']);

function isEnding(rest: string, startLength: number): boolean {
  return rest === '' || ENDINGS.has(rest) || (startLength >= 6 && LONG_WORD_ENDINGS.has(rest));
}

/** How well a word of the question matches a word of the index: 1 for the same word, 0 for no match. */
export function wordMatch(asked: string, known: string): number {
  if (asked === known) return QUALITY_SAME;
  // A number is only ever matched exactly: 2025 is not a misspelling of 2026.
  if (/^\d+$/.test(asked) || /^\d+$/.test(known)) return 0;

  const shorter = Math.min(asked.length, known.length);
  let shared = 0;
  while (shared < shorter && asked[shared] === known[shared]) shared += 1;
  // "verify" and "verified", "invest" and "investor", "price" and "pricing": the same start, and what is left of
  // each word is a common ending. "sign" and "signal", or "plan" and "plant", are different words and do not pass.
  if (shared >= 4 && shared >= shorter - 1 && isEnding(asked.slice(shared), shorter) && isEnding(known.slice(shared), shorter)) {
    return QUALITY_SAME_START;
  }

  if (asked.length >= 5 && editDistance(asked, known, 1) <= 1) return QUALITY_ONE_LETTER;
  if (asked.length >= 8 && asked[0] === known[0] && editDistance(asked, known, 2) <= 2) return QUALITY_TWO_LETTERS;
  return 0;
}

interface ReadyEntry {
  entry: SearchEntry;
  /** The title in plain form, to recognise a question that is the title itself. */
  plainTitle: string;
  title: Set<string>;
  keywords: Set<string>;
  text: Set<string>;
}

/** The index with its words already split, so a search does not repeat that work. */
export interface ReadyIndex {
  entries: ReadyEntry[];
  /** For each word, the number of entries that contain it. */
  entriesWithWord: Map<string, number>;
}

export function prepareIndex(index: SearchIndex): ReadyIndex {
  const entriesWithWord = new Map<string, number>();
  const entries = index.entries.map((entry) => {
    const ready: ReadyEntry = {
      entry,
      plainTitle: normalise(entry.title),
      title: new Set(tokenise(entry.title)),
      keywords: new Set((entry.keywords ?? []).flatMap((keyword) => tokenise(keyword))),
      text: new Set(tokenise(entry.text)),
    };
    for (const word of new Set([...ready.title, ...ready.keywords, ...ready.text])) {
      entriesWithWord.set(word, (entriesWithWord.get(word) ?? 0) + 1);
    }
    return ready;
  });
  return { entries, entriesWithWord };
}

/** A question about NS-AFIA itself ("is it free", "can you place orders") is best answered by the site's own pages. */
const ABOUT_THE_SERVICE = /\b(?:it|you|your|nsafia|site|website|platform|account|plan|plans)\b/;
const SERVICE_BONUS = 1.3;

/** A prepared answer or an FAQ answer is a direct reply, so it wins a tie with an article. */
function kindBonus(entry: SearchEntry, aboutTheService: boolean): number {
  if (entry.kind === 'article') return entry.category === 'educational' ? 1.04 : 1;
  const direct = entry.kind === 'answer' ? 1.1 : entry.kind === 'faq' ? 1.08 : 1;
  return aboutTheService && entry.kind !== 'methodology' ? direct * SERVICE_BONUS : direct;
}

/**
 * The entries that match a question, best first. Empty when nothing matches well enough to show.
 * The first hit is the best match; the rest are further reading that came close to it.
 */
export function search(index: ReadyIndex, question: string, limit = 4): SearchHit[] {
  const asked = Array.from(new Set(tokenise(question)));
  if (asked.length === 0) {
    // "Who is it for?" is made of question words only. It can still be a published question, word for word.
    const plain = normalise(question);
    const same = plain ? index.entries.find((ready) => ready.plainTitle === plain) : undefined;
    return same ? [{ entry: same.entry, coverage: 1, score: 1 }] : [];
  }

  const aboutTheService = ABOUT_THE_SERVICE.test(normalise(question));
  const rarest = Math.log(1 + index.entries.length);
  const words = asked.map((word) => {
    // A word that the index knows is taken as spelled correctly, so it is not also treated as a misspelling.
    const isKnown = index.entriesWithWord.has(word);
    const candidates = new Map<string, number>();
    for (const known of index.entriesWithWord.keys()) {
      const quality = wordMatch(word, known);
      if (quality === 0 || (isKnown && quality < QUALITY_SAME_START)) continue;
      candidates.set(known, quality);
    }
    let closest: string | null = isKnown ? word : null;
    if (closest === null) {
      let best = 0;
      for (const [known, quality] of candidates) {
        if (quality > best) {
          best = quality;
          closest = known;
        }
      }
    }
    // A word found nowhere weighs as much as the rarest word, so an entry cannot match by ignoring it.
    const weight = closest === null ? rarest : Math.log(1 + index.entries.length / (index.entriesWithWord.get(closest) ?? 1));
    return { word, candidates, weight };
  });
  const totalWeight = words.reduce((sum, item) => sum + item.weight, 0);

  const hits: SearchHit[] = [];
  for (const ready of index.entries) {
    let found = 0;
    let relevance = 0;
    let titleWordsAsked = 0;
    for (const { word, candidates, weight } of words) {
      let bestQuality = 0;
      let bestPlaced = 0;
      for (const [known, quality] of candidates) {
        const place = ready.title.has(known)
          ? WEIGHT_TITLE
          : ready.keywords.has(known)
            ? WEIGHT_KEYWORD
            : ready.text.has(known)
              ? WEIGHT_TEXT
              : 0;
        if (place === 0) continue;
        if (quality > bestQuality) bestQuality = quality;
        if (quality * place > bestPlaced) bestPlaced = quality * place;
      }
      found += weight * bestQuality;
      relevance += weight * bestPlaced;
      if (ready.title.has(word)) titleWordsAsked += 1;
    }
    const coverage = found / totalWeight;
    relevance /= totalWeight;
    if (coverage < MIN_COVERAGE || relevance < MIN_RELEVANCE) continue;

    // A question that is the title itself, or close to it, should find that title first.
    const titleShare = ready.title.size > 0 ? titleWordsAsked / ready.title.size : 0;
    hits.push({ entry: ready.entry, coverage, score: relevance * kindBonus(ready.entry, aboutTheService) * (1 + 0.25 * titleShare) });
  }

  // The sort is stable, so equal scores keep the order of the index (articles: newest first).
  hits.sort((a, b) => b.score - a.score);
  const best = hits[0]?.score ?? 0;
  return hits.filter((hit) => hit.score >= best * MIN_SHARE_OF_BEST).slice(0, Math.max(1, limit));
}
