/**
 * The glossary of market terms, shown on /glossary and used by the homepage question box.
 * Fixed wording, written in advance: nothing here is generated when a visitor asks, and nothing is advice.
 * Each term says what it means and names one limit. No figure from a company and no limit set by a regulator
 * is written here, because those change: the text points to the source for them.
 * The owner approves this wording: change it only with the owner's agreement.
 */

export interface GlossaryTerm {
  /** The anchor on the page: /glossary#slug. Lower-case letters, digits and dashes only. */
  slug: string;
  /** The term as the page heading shows it. */
  term: string;
  /** The question the search box shows for this term. */
  question: string;
  /** What the term means, in one or two sentences. */
  meaning: string;
  /** One limit of the term: what it does not tell you. */
  limit: string;
  /** Other words a visitor may type. They help the search and are not shown. */
  keywords: string[];
}

export const glossaryTerms: GlossaryTerm[] = [
  {
    slug: 'eps',
    term: 'EPS (earnings per share)',
    question: 'What is EPS (earnings per share)?',
    meaning: 'EPS is a company’s profit after tax for a period, divided by the number of its shares. It shows how much of the profit belongs to one share.',
    limit: 'One period says little on its own. EPS can jump or fall because of a one-off item or a change in the number of shares.',
    keywords: ['EPS', 'earnings per share', 'profit per share', 'earnings'],
  },
  {
    slug: 'pe-ratio',
    term: 'P/E (price-to-earnings ratio)',
    question: 'What is the P/E ratio (price to earnings)?',
    meaning: 'The P/E ratio is the share price divided by earnings per share. It shows how many rupees the market pays for one rupee of yearly profit.',
    limit: 'It has no meaning when earnings are zero or negative, and it changes with the year of earnings that is used.',
    keywords: ['P/E', 'PE', 'price to earnings', 'price earnings', 'multiple', 'PER'],
  },
  {
    slug: 'dividend',
    term: 'Dividend',
    question: 'What is a dividend?',
    meaning: 'A dividend is a part of a company’s profit that it pays to its shareholders, usually as cash for each share. The board proposes it and the company announces it.',
    limit: 'A company can cut or stop its dividend at any time. A past dividend is not a promise of a future one.',
    keywords: ['dividend', 'payout', 'cash dividend', 'DPS', 'dividend per share'],
  },
  {
    slug: 'dividend-yield',
    term: 'Dividend yield',
    question: 'What is dividend yield?',
    meaning: 'Dividend yield is the dividend for each share over a year, divided by the share price, written as a percentage.',
    limit: 'It is built from past dividends. The yield also rises when the price falls, so a high yield can come from a falling price.',
    keywords: ['dividend yield', 'yield'],
  },
  {
    slug: 'market-capitalisation',
    term: 'Market capitalisation',
    question: 'What is market capitalisation?',
    meaning: 'Market capitalisation is the share price times all the shares of a company. It is the price the market puts on the whole company.',
    limit: 'It moves with the share price and says nothing about the company’s debt or cash. The PSX index table shows a smaller figure, the free-float market value.',
    keywords: ['market cap', 'market capitalization', 'market value', 'company size', 'capitalisation'],
  },
  {
    slug: 'free-float',
    term: 'Free float',
    question: 'What is free float?',
    meaning: 'Free float is the part of a company’s shares that the public can trade. Shares held by sponsors, the government and other long-term holders are left out. Free-float market value is the price times these shares.',
    limit: 'PSX updates the free float from time to time, not every day, so it can be behind a change in who holds the shares.',
    keywords: ['free float', 'freefloat', 'float', 'free-float market value', 'tradable shares'],
  },
  {
    slug: 'index-weight',
    term: 'Index weight',
    question: 'What is index weight?',
    meaning: 'Index weight is the part of an index that one company makes up, in percent. In the KSE-100 a company’s weight comes from its free-float market value.',
    limit: 'A large weight means the company moves the index more. It says nothing about the quality of the company.',
    keywords: ['index weight', 'weight', 'weightage', 'weighting'],
  },
  {
    slug: 'book-value',
    term: 'Book value',
    question: 'What is book value?',
    meaning: 'Book value is what a company’s accounts show as its assets minus its liabilities. Divided by the number of shares, it gives the book value per share.',
    limit: 'Accounts record many assets at old prices, so book value can be far from what the assets are worth today.',
    keywords: ['book value', 'net assets', 'equity', 'P/B', 'price to book', 'BVPS'],
  },
  {
    slug: 'volume',
    term: 'Volume',
    question: 'What is volume?',
    meaning: 'Volume is the number of shares traded in a period, usually one trading day.',
    limit: 'It shows how many shares changed hands. It does not say why, or where the price goes next.',
    keywords: ['volume', 'shares traded', 'turnover', 'trading volume'],
  },
  {
    slug: 'ldcp',
    term: 'LDCP (last day closing price)',
    question: 'What is LDCP (last day closing price)?',
    meaning: 'LDCP is the closing price of a share on the previous trading day. PSX measures the change of the day against it.',
    limit: 'It is one price from the end of one day. It is not the price at which the share trades now.',
    keywords: ['LDCP', 'last day closing price', 'previous close', 'closing price', 'last close'],
  },
  {
    slug: 'circuit-breaker',
    term: 'Circuit breaker',
    question: 'What is a circuit breaker?',
    meaning: 'A circuit breaker is a limit on how far a share price may move up or down in one trading day. When the price reaches the limit, trades beyond it are not accepted that day.',
    limit: 'PSX sets the limits and changes them from time to time, so read the current PSX rules for the numbers. A limit slows a move. It does not stop the price from moving again the next day.',
    keywords: ['circuit breaker', 'circuit', 'upper lock', 'lower lock', 'upper cap', 'lower cap', 'price limit', 'halt'],
  },
  {
    slug: 'kse-100',
    term: 'KSE-100',
    question: 'What is the KSE-100 index?',
    meaning: 'The KSE-100 is the main index of the Pakistan Stock Exchange. It follows 100 large listed companies, picked by PSX to cover the market’s sectors.',
    limit: 'It follows 100 companies, not the whole market, and a few large companies make up a big part of it.',
    keywords: ['KSE-100', 'KSE100', 'index', 'benchmark', 'hundred index'],
  },
  {
    slug: 'kse-30',
    term: 'KSE-30',
    question: 'What is the KSE-30?',
    meaning: 'The KSE-30 is a PSX index of 30 large companies whose shares trade often. The weights come from free-float market value.',
    limit: 'Thirty companies are a narrow view of the market, and the list changes when PSX reviews the index.',
    keywords: ['KSE-30', 'KSE30', 'index', 'thirty index'],
  },
  {
    slug: 'kmi-30',
    term: 'KMI-30',
    question: 'What is the KMI-30?',
    meaning: 'The KMI-30 is the KSE-Meezan Index: 30 companies that passed the Shariah screening of the index provider at its last review.',
    limit: 'The list is the index provider’s result on its review date and it changes at each review. It is not a screening result from NS-AFIA.',
    keywords: ['KMI-30', 'KMI30', 'KSE Meezan Index', 'Meezan', 'Shariah index', 'Islamic index'],
  },
];
