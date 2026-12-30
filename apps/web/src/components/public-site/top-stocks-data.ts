/*
 * INVENTED SAMPLE VALUES, FOR LAYOUT ONLY.
 * The company names and symbols are real KMI-30 members. Every price, change, weight and
 * history point is generated below and means nothing. No real PSX figure may be placed in
 * this file. Phase 4 replaces the fixture with licensed data through the same TopStock type.
 */

export type TopStock = {
  rank: number; // 1-based position in the list
  symbol: string; // PSX symbol, e.g. "LUCK"
  name: string; // company name
  price: number; // PKR per share
  change: number; // PKR against the previous close; may be negative or 0
  changePercent: number; // percent against the previous close
  weight: number; // percent of the index
  history: { date: string; close: number }[]; // oldest first, ISO yyyy-mm-dd, one point per trading day
};

// Alphabetical on purpose: a real ranking would be a real PSX figure.
const companies: [symbol: string, name: string][] = [
  ['AIRLINK', 'Air Link Communication Limited'],
  ['ATRL', 'Attock Refinery Limited'],
  ['CNERGY', 'Cnergyico PK Limited'],
  ['DGKC', 'D.G. Khan Cement Company Limited'],
  ['EFERT', 'Engro Fertilizers Limited'],
  ['ENGROH', 'Engro Holdings Limited'],
  ['FATIMA', 'Fatima Fertilizer Company Limited'],
  ['FCCL', 'Fauji Cement Company Limited'],
  ['FFC', 'Fauji Fertilizer Company Limited'],
  ['FFL', 'Fauji Foods Limited'],
  ['GHNI', 'Ghandhara Industries Limited'],
  ['HUBC', 'The Hub Power Company Limited'],
  ['LUCK', 'Lucky Cement Limited'],
  ['MARI', 'Mari Energies Limited'],
  ['MEBL', 'Meezan Bank Limited'],
];

const HISTORY_POINTS = 30;
const START_CLOSE = 100;
const LOWEST_CLOSE = 88;
const HIGHEST_CLOSE = 116;
const LARGEST_STEP = 1.2;
const DAY_MS = 86_400_000;

const roundTo2 = (value: number) => Math.round(value * 100) / 100;

/** FNV-1a: turns a symbol into a fixed 32-bit seed. */
function seedFrom(text: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193);
  }
  return hash >>> 0;
}

/** mulberry32: the same seed always gives the same series, on the server and in the browser. */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** The given number of weekdays, oldest first, ending on a fixed date. Never reads the clock. */
function weekdaysEnding(year: number, month: number, day: number, count: number): string[] {
  const dates: string[] = [];
  for (let time = Date.UTC(year, month - 1, day); dates.length < count; time -= DAY_MS) {
    const date = new Date(time);
    const weekday = date.getUTCDay();
    if (weekday !== 0 && weekday !== 6) dates.unshift(date.toISOString().slice(0, 10));
  }
  return dates;
}

const sampleDates = weekdaysEnding(2026, 12, 30, HISTORY_POINTS);

/** A gentle random walk that starts at exactly 100.00 and turns back at the band edges. */
function sampleHistory(symbol: string): TopStock['history'] {
  const random = seededRandom(seedFrom(symbol));
  let close = START_CLOSE;
  return sampleDates.map((date, index) => {
    if (index > 0) {
      let next = close + (random() * 2 - 1) * LARGEST_STEP;
      if (next > HIGHEST_CLOSE) next = 2 * HIGHEST_CLOSE - next;
      if (next < LOWEST_CLOSE) next = 2 * LOWEST_CLOSE - next;
      close = roundTo2(next);
    }
    return { date, close };
  });
}

export const sampleTopStocks: TopStock[] = companies.map(([symbol, name], index) => {
  const history = sampleHistory(symbol);
  const last = history[history.length - 1].close;
  const previous = history[history.length - 2].close;
  const change = roundTo2(last - previous);
  return {
    rank: index + 1,
    symbol,
    name,
    price: last,
    change,
    changePercent: roundTo2((change / previous) * 100),
    weight: 10 - index * 0.5,
    history,
  };
});
