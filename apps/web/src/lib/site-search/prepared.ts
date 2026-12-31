/**
 * Wording that is written in advance and fixed. Nothing here is generated when a visitor asks.
 * The owner approves this wording: change it only with the owner's agreement.
 */

import type { SearchEntry } from './types';

/**
 * Short answers that the homepage has shown since the section was a preview. They join the search index
 * beside the FAQ, the research methodology and the research articles.
 */
export const preparedAnswers: SearchEntry[] = [
  {
    kind: 'answer',
    title: 'What is the KSE-100?',
    text: 'The KSE-100 is the main index of the Pakistan Stock Exchange. It follows 100 large listed companies, picked by PSX to cover the market’s sectors, and is the usual measure of how the market as a whole is moving.',
    href: '/markets',
    linkText: 'Open the price table',
    keywords: ['index', 'benchmark'],
  },
  {
    kind: 'answer',
    title: 'How do I read a P/E ratio?',
    text: 'The price-to-earnings ratio is the share price divided by the company’s earnings per share. It shows how many rupees investors pay for each rupee of yearly profit. On its own it says little: compare it with the company’s own past and with similar companies. It has no meaning when earnings are zero or negative.',
    href: '/research/educational',
    linkText: 'Open the Learn articles',
    keywords: ['valuation', 'multiple'],
  },
  {
    kind: 'answer',
    title: 'Where do the prices come from?',
    text: 'Prices in the homepage table come from the Pakistan Stock Exchange (PSX) website. They are read once every trading day and checked before they are shown. The table gives the date and time of the reading and links to PSX.',
    href: '/markets',
    linkText: 'Open the price table',
    keywords: ['source', 'data'],
  },
];

/** Shortcuts under the search box. Each one runs the same search as a typed question. */
export const exampleQuestions = [
  'What is the KSE-100?',
  'How do I read a P/E ratio?',
  'Where do the prices come from?',
  'Will NS-AFIA tell me what to buy?',
];

/** The one reply to every question that asks for investment advice. It is given before any search runs. */
export const adviceAnswer = {
  title: 'NS-AFIA does not give buy or sell advice.',
  text: 'It gives no signals, no target prices and no promise of profit, and it places no orders. What it publishes is education and analysis with sources, so that you can check the evidence and reach your own conclusion. Investments can lose value.',
  learnHref: '/research/educational',
  learnText: 'All Learn articles',
  riskHref: '/risk-disclosure',
  riskText: 'Risk disclosure',
};

/** Learning articles are in this research category. */
export const LEARN_CATEGORY = 'educational';
