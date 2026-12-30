/**
 * Discounted cash flow on an EXAMPLE cash flow. Pure code: no company, no stored price, no network call.
 * It exists to show how the method works. It is not a valuation of any company.
 *
 * UNITS    Cash flows and values are in PKR million. Shares are in million. Value per share is in PKR.
 *          Rates are in percent per year: 8 means 8%.
 * PERIOD   Year 1 is one year from today. Cash flows are counted at the end of each year.
 *
 * FORMULA  cash flow in year t       = starting cash flow × (1 + growth) ^ t            for t = 1 … N
 *          value today of year t     = cash flow in year t ÷ (1 + discount) ^ t
 *          terminal value (year N)   = cash flow in year N × (1 + terminal growth) ÷ (discount − terminal growth)
 *          terminal value today      = terminal value ÷ (1 + discount) ^ N
 *          total                     = sum of the yearly values today + terminal value today
 *          value per share           = total ÷ shares
 *
 * BAD INPUTS give { ok: false } with a plain message and no numbers:
 *          anything that is not a finite number · starting cash flow or shares at or below zero ·
 *          years other than 5 or 10 · growth at or below −100% · discount rate at or below zero ·
 *          terminal growth at or below −100% · discount rate not above terminal growth (the division would be by zero
 *          or give a negative value) · a result too large to hold as a number.
 * The numbers returned are not rounded. Round them only where they are shown.
 */

export const VALUATION_YEARS = [5, 10] as const;
export type ValuationYears = (typeof VALUATION_YEARS)[number];

export interface ValuationInputs {
  /** Example free cash flow this year, in PKR million. Above zero. */
  startingCashFlow: number;
  /** Growth of the cash flow in each forecast year, in percent. Above −100. */
  growthPercent: number;
  /** Discount rate, in percent per year. Above zero and above the terminal growth rate. */
  discountPercent: number;
  /** Growth assumed for every year after the forecast, in percent. Above −100 and below the discount rate. */
  terminalGrowthPercent: number;
  /** Number of forecast years: 5 or 10. */
  years: number;
  /** Example shares outstanding, in million. Above zero. */
  sharesMillion: number;
}

export interface ValuationYearRow {
  year: number;
  /** PKR million, at the end of this year. */
  cashFlow: number;
  /** 1 ÷ (1 + discount) ^ year. */
  discountFactor: number;
  /** PKR million, in today's money. */
  presentValue: number;
}

export type ValuationProblem =
  | 'not-a-number' | 'cash-flow' | 'shares' | 'years' | 'growth' | 'discount' | 'terminal-growth'
  | 'discount-not-above-terminal' | 'too-large';

export interface ValuationOutcome {
  ok: true;
  rows: ValuationYearRow[];
  /** Sum of the yearly values today, PKR million. */
  presentValueOfCashFlows: number;
  /** Value at the end of the last forecast year of all later cash flows, PKR million, before discounting. */
  terminalValue: number;
  /** The terminal value in today's money, PKR million. */
  presentValueOfTerminal: number;
  /** presentValueOfCashFlows + presentValueOfTerminal, PKR million. */
  total: number;
  /** total ÷ shares, in PKR. */
  perShare: number;
}
export interface ValuationRefusal { ok: false; problem: ValuationProblem; message: string }
export type ValuationResult = ValuationOutcome | ValuationRefusal;

const MESSAGES: Record<ValuationProblem, string> = {
  'not-a-number': 'Enter a number in every box to see a result.',
  'cash-flow': 'The example cash flow must be above zero.',
  'shares': 'The example number of shares must be above zero.',
  'years': 'Choose 5 or 10 years.',
  'growth': 'The growth rate must be above −100%.',
  'discount': 'The discount rate must be above zero.',
  'terminal-growth': 'The terminal growth rate must be above −100%.',
  'discount-not-above-terminal': 'The discount rate must be higher than the terminal growth rate. Raise the discount rate or lower the terminal growth rate to see a result.',
  'too-large': 'These numbers are too large to work out. Try smaller ones.',
};

const refuse = (problem: ValuationProblem): ValuationRefusal => ({ ok: false, problem, message: MESSAGES[problem] });

export function exampleValuation(inputs: ValuationInputs): ValuationResult {
  const { startingCashFlow, growthPercent, discountPercent, terminalGrowthPercent, years, sharesMillion } = inputs;
  const all = [startingCashFlow, growthPercent, discountPercent, terminalGrowthPercent, years, sharesMillion];
  if (all.some(value => typeof value !== 'number' || !Number.isFinite(value))) return refuse('not-a-number');
  if (startingCashFlow <= 0) return refuse('cash-flow');
  if (sharesMillion <= 0) return refuse('shares');
  if (!VALUATION_YEARS.some(allowed => allowed === years)) return refuse('years');
  if (growthPercent <= -100) return refuse('growth');
  if (discountPercent <= 0) return refuse('discount');
  if (terminalGrowthPercent <= -100) return refuse('terminal-growth');
  // Compared as typed, in percent, so 5 against 5 is refused exactly and never slips through as a tiny difference.
  if (discountPercent <= terminalGrowthPercent) return refuse('discount-not-above-terminal');

  const growth = growthPercent / 100;
  const discount = discountPercent / 100;
  const terminalGrowth = terminalGrowthPercent / 100;

  const rows: ValuationYearRow[] = [];
  let presentValueOfCashFlows = 0;
  for (let year = 1; year <= years; year += 1) {
    const cashFlow = startingCashFlow * Math.pow(1 + growth, year);
    const discountFactor = 1 / Math.pow(1 + discount, year);
    const presentValue = cashFlow * discountFactor;
    rows.push({ year, cashFlow, discountFactor, presentValue });
    presentValueOfCashFlows += presentValue;
  }

  const last = rows[rows.length - 1];
  const terminalValue = (last.cashFlow * (1 + terminalGrowth)) / (discount - terminalGrowth);
  const presentValueOfTerminal = terminalValue * last.discountFactor;
  const total = presentValueOfCashFlows + presentValueOfTerminal;
  const perShare = total / sharesMillion;

  const results = [presentValueOfCashFlows, terminalValue, presentValueOfTerminal, total, perShare, ...rows.flatMap(row => [row.cashFlow, row.discountFactor, row.presentValue])];
  if (results.some(value => !Number.isFinite(value))) return refuse('too-large');

  return { ok: true, rows, presentValueOfCashFlows, terminalValue, presentValueOfTerminal, total, perShare };
}
