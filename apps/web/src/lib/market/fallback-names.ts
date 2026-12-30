import { psxCompanyUrl } from './parse';
import type { MarketName } from './types';

/*
 * Shown when no checked reading of PSX exists: names and PSX links only, never a number.
 * The names are written as PSX lists them. The order is not a ranking.
 */
const companies: [symbol: string, name: string][] = [
  ['FFC', 'Fauji Fertilizer Company Limited'],
  ['ENGROH', 'Engro Holdings Limited'],
  ['UBL', 'United Bank Limited'],
  ['MEBL', 'Meezan Bank Limited'],
  ['HUBC', 'The Hub Power Company Limited'],
  ['OGDC', 'Oil & Gas Development Company Limited'],
  ['LUCK', 'Lucky Cement Limited'],
  ['HBL', 'Habib Bank Limited'],
  ['MARI', 'Mari Energies Limited'],
  ['MCB', 'MCB Bank Limited'],
  ['PPL', 'Pakistan Petroleum Limited'],
  ['BAHL', 'Bank AL Habib Limited'],
  ['EFERT', 'Engro Fertilizers Limited'],
  ['SYS', 'Systems Limited'],
  ['NBP', 'National Bank of Pakistan'],
];

export const fallbackNames: MarketName[] = companies.map(([symbol, name]) => ({ symbol, name, psxUrl: psxCompanyUrl(symbol) }));
