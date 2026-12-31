/**
 * Spots a question that asks for investment advice, so the page can give one fixed reply instead of searching.
 * Pure: no browser and no Node features.
 */

import { editDistance } from './scorer';

/** Words worth correcting before the patterns run, so "shoud I buy" and "garanteed profit" are still recognised. */
const KEY_WORDS = ['should', 'guaranteed', 'guarantee', 'profit', 'target', 'price', 'invest', 'recommend', 'which', 'stock', 'predict', 'advice'];

const ADVICE_PATTERNS: RegExp[] = [
  // "should I buy FFC", "can I still hold it", "what should we sell"
  /\b(?:should|shall|can|may|must|do) (?:i|we|you|one)\b(?: \w+){0,4}? (?:buy|sell|hold|invest|purchase)\b/,
  // "what to buy", "when to sell"
  /\b(?:what|when|which) to (?:buy|sell|invest|purchase|pick|hold)\b/,
  // "which sector is best", "which shares are good"
  /\bwhich\b(?: \w+){0,3}? (?:is best|are best|is good|are good)\b/,
  // "best stock to buy", "good time to sell"
  /\b(?:best|top|hot|good|safe|right|cheap|undervalued)\b(?: \w+){0,2}? (?:to|for) (?:buy|buying|sell|selling|invest|investing|hold|holding|own|pick)\b/,
  // "is X a good buy", "is FFC a safe investment"
  /\b(?:is|are|was)\b.*\b(?:good|bad|safe|great|smart|wise|solid|strong) (?:buy|sell|hold|investment|bet|pick|purchase)\b/,
  /\bworth (?:buying|selling|holding|investing)\b/,
  // "buy or sell", "sell or hold", "buy, sell, hold"
  /\b(?:buy|buying|sell|selling|hold|holding)(?: or | )(?:buy|buying|sell|selling|hold|holding)\b/,
  // "which stock will go up", "is it going to crash"
  /\bwill\b.*\b(?:go up|go down|rise|fall|drop|crash|rally|double|recover|bounce)\b/,
  /\b(?:going|gonna) (?:to )?(?:go )?(?:up|down|rise|fall|crash)\b/,
  // "guaranteed profit", "returns guaranteed", "sure profit", "double my money"
  /\bguarantee[ds]?\b(?: \w+){0,3}? (?:profit|return|gain|income|money|win|result)s?\b/,
  /\b(?:profit|return|gain|income)s?\b(?: \w+){0,3}? guarantee[ds]?\b/,
  /\b(?:sure|assured|risk free|certain|easy|quick|fast) (?:profit|return|gain|money|income)s?\b/,
  /\bdouble (?:my|your|our|the) money\b|\bget rich\b|\bmultibagger\b/,
  // "target price", "entry level", "stop loss"
  /\b(?:target|entry|exit) (?:price|point|level)s?\b|\bprice targets?\b|\bstop loss\b/,
  // "stock tips", "buy signal", "recommend a share", "investment advice", "price prediction"
  /\b(?:buy|sell|trading|trade|stock|share|investment|market) (?:signal|tip|call|recommendation|pick|idea)s?\b/,
  // "do you give signals", "any tips"
  /\b(?:give|gives|provide|provides|send|sends|offer|offers|get|have|any)\b(?: \w+){0,3}? (?:signals?|tips?|recommendations?)\b/,
  /\b(?:recommend|recommends|recommended|recommendation|recommendations|suggest|suggestion|suggestions)\b/,
  /\b(?:investment|financial|personal|trading|stock) advice\b|\badvi[sc]e me\b|\bgive (?:me |us )?advice\b/,
  /\bpredict(?:ion|ions|s|ed)?\b|\b(?:price|stock|share|market|index) forecasts?\b/,
];

/** True when the question asks what to buy or sell, where a price will go, or for a promise of profit. */
export function isAdviceQuestion(question: string): boolean {
  const words = question
    .toLowerCase()
    .replace(/[’‘`']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .map((word) => {
      if (word.length < 5 || KEY_WORDS.includes(word)) return word;
      return KEY_WORDS.find((key) => editDistance(word, key, 1) <= 1) ?? word;
    });
  const plain = words.join(' ');
  // "Can I buy a plan?" is about NS-AFIA's own plans, not about a stock.
  if (/\b(?:plan|plans|subscription|membership|premium|upgrade)\b/.test(plain) && !/\b(?:stock|share|scrip)s?\b/.test(plain)) return false;
  return ADVICE_PATTERNS.some((pattern) => pattern.test(plain));
}
