import { ArrowDown, ArrowUp, Minus } from 'lucide-react';
import type { MarketRow } from '@/lib/market/types';

/*
 * How a figure from the PSX reading is written. Shared by the stock table and the company page, so the same
 * company never reads differently in two places. Nothing is calculated here: every figure comes from the row.
 */

// A fixed locale, so the server and the browser write the same digits.
export const twoDecimals = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const wholeNumber = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

const directions = {
  up: { Icon: ArrowUp, word: 'Up', sign: '+' },
  down: { Icon: ArrowDown, word: 'Down', sign: '−' },
  flat: { Icon: Minus, word: 'No change', sign: '' },
};

function directionOf(change: number): keyof typeof directions {
  const cents = Math.round(change * 100);
  return cents > 0 ? 'up' : cents < 0 ? 'down' : 'flat';
}

type ChangeFigures = Pick<MarketRow, 'change' | 'changePercent'>;

/** "+1.20" with an arrow and a hidden word, so direction never depends on colour. */
export function Change({ row, iconSize = 14 }: { row: ChangeFigures; iconSize?: number }) {
  const direction = directionOf(row.change);
  const { Icon, word, sign } = directions[direction];
  return (
    <span className="top-stocks-change" data-direction={direction}>
      <Icon size={iconSize} aria-hidden="true" />
      <span className="sr-only">{word}: </span>
      {sign}{twoDecimals.format(Math.abs(row.change))}
    </span>
  );
}

/** "+1.16%". The sign follows the rupee change, so the two figures never disagree. */
export function ChangePercent({ row }: { row: ChangeFigures }) {
  const direction = directionOf(row.change);
  return (
    <span className="top-stocks-change" data-direction={direction}>
      {directions[direction].sign}{twoDecimals.format(Math.abs(row.changePercent))}%
    </span>
  );
}

export function NewTabNote() {
  return <span className="sr-only"> (opens in a new tab)</span>;
}
