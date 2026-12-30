'use client';

import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { ArrowDown, ArrowUp, ExternalLink, Minus, X } from 'lucide-react';
import type { MarketRow } from '@/lib/market/types';

/*
 * The table of companies and the facts view that opens from it. Every figure comes from the rows it is given:
 * nothing is calculated or invented here. Styles are in styles/top-stocks.css and use the --site-* tokens.
 */

// A fixed locale, so the server and the browser write the same digits.
const twoDecimals = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const wholeNumber = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

const directions = {
  up: { Icon: ArrowUp, word: 'Up', sign: '+' },
  down: { Icon: ArrowDown, word: 'Down', sign: '−' },
  flat: { Icon: Minus, word: 'No change', sign: '' },
};

function directionOf(change: number): keyof typeof directions {
  const cents = Math.round(change * 100);
  return cents > 0 ? 'up' : cents < 0 ? 'down' : 'flat';
}

/** "+1.20" with an arrow and a hidden word, so direction never depends on colour. */
function Change({ row }: { row: MarketRow }) {
  const direction = directionOf(row.change);
  const { Icon, word, sign } = directions[direction];
  return (
    <span className="top-stocks-change" data-direction={direction}>
      <Icon size={14} aria-hidden="true" />
      <span className="sr-only">{word}: </span>
      {sign}{twoDecimals.format(Math.abs(row.change))}
    </span>
  );
}

/** "+1.16%". The sign follows the rupee change, so the two figures never disagree. */
function ChangePercent({ row }: { row: MarketRow }) {
  const direction = directionOf(row.change);
  return (
    <span className="top-stocks-change" data-direction={direction}>
      {directions[direction].sign}{twoDecimals.format(Math.abs(row.changePercent))}%
    </span>
  );
}

function NewTabNote() {
  return <span className="sr-only"> (opens in a new tab)</span>;
}

export function MarketTable({ rows, readAtLabel, caption }: { rows: MarketRow[]; readAtLabel: string; caption: string }) {
  const dialogTitleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const pressedOnBackdrop = useRef(false);
  const [selected, setSelected] = useState<MarketRow | null>(null);

  // A layout effect, so the dialog opens in the same frame as its content and focus lands on the close button.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (selected && dialog && !dialog.open) dialog.showModal();
  }, [selected]);

  function openDetail(row: MarketRow, opener: HTMLElement | null) {
    openerRef.current = opener;
    setSelected(row);
  }

  function handleClose() {
    setSelected(null);
    // Safari does not focus a button on click, so the browser cannot be relied on to return focus.
    openerRef.current?.focus();
    openerRef.current = null;
  }

  // The dialog has no padding, so a press that lands on the dialog itself is a press on the backdrop.
  function notePress(event: MouseEvent<HTMLDialogElement>) {
    pressedOnBackdrop.current = event.target === event.currentTarget;
  }

  // The press must start on the backdrop too: dragging out of the dialog to select text must not close it.
  function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget && pressedOnBackdrop.current) event.currentTarget.close();
    pressedOnBackdrop.current = false;
  }

  return (
    <>
      <div className="top-stocks-panel">
        <table className="top-stocks-table">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              <th scope="col" className="top-stocks-col-rank">
                <span aria-hidden="true">#</span>
                <span className="sr-only">Rank</span>
              </th>
              <th scope="col" className="top-stocks-col-symbol">Symbol</th>
              <th scope="col" className="top-stocks-col-name">Company</th>
              <th scope="col" className="top-stocks-col-price top-stocks-number">Price (PKR)</th>
              <th scope="col" className="top-stocks-col-change top-stocks-number">Change</th>
              <th scope="col" className="top-stocks-col-percent top-stocks-number">Change %</th>
              <th scope="col" className="top-stocks-col-weight top-stocks-number">Index weight</th>
              <th scope="col" className="top-stocks-col-volume top-stocks-number">Volume</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={row.symbol} onClick={(event) => openDetail(row, event.currentTarget.querySelector('button'))}>
                <td className="top-stocks-col-rank">{index + 1}</td>
                <th scope="row" className="top-stocks-col-symbol">
                  <button
                    type="button"
                    className="top-stocks-symbol"
                    aria-haspopup="dialog"
                    aria-label={`${row.symbol}, ${row.name}: show details`}
                    onClick={(event) => {
                      event.stopPropagation();
                      openDetail(row, event.currentTarget);
                    }}
                  >
                    {row.symbol}
                  </button>
                </th>
                <td className="top-stocks-col-name">
                  <a
                    className="top-stocks-company"
                    href={row.psxUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <span className="top-stocks-company-name">{row.name}</span>
                    <ExternalLink size={12} aria-hidden="true" />
                    <NewTabNote />
                  </a>
                </td>
                <td className="top-stocks-col-price top-stocks-number">{twoDecimals.format(row.price)}</td>
                <td className="top-stocks-col-change top-stocks-number"><Change row={row} /></td>
                <td className="top-stocks-col-percent top-stocks-number"><ChangePercent row={row} /></td>
                <td className="top-stocks-col-weight top-stocks-number">{twoDecimals.format(row.indexWeight)}%</td>
                <td className="top-stocks-col-volume top-stocks-number">{wholeNumber.format(row.volume)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Phones get a compact list. The role is stated because Safari drops list semantics from a list without bullets. */}
      <ul className="top-stocks-list" role="list">
        {rows.map((row) => (
          <li key={row.symbol}>
            <button type="button" className="top-stocks-item" aria-haspopup="dialog" onClick={(event) => openDetail(row, event.currentTarget)}>
              <span className="top-stocks-item-company">
                <span className="top-stocks-item-symbol">{row.symbol}</span>
                <span className="top-stocks-item-name">{row.name}</span>
              </span>
              <span className="top-stocks-item-figures">
                <span className="top-stocks-item-price">
                  <span className="sr-only">Price in rupees: </span>
                  {twoDecimals.format(row.price)}
                </span>
                <span className="top-stocks-item-change">
                  <Change row={row} />
                  <ChangePercent row={row} />
                </span>
              </span>
              <span className="sr-only">Show details</span>
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialogRef}
        className="top-stocks-dialog"
        aria-labelledby={dialogTitleId}
        onClose={handleClose}
        onMouseDown={notePress}
        onClick={closeOnBackdrop}
      >
        {selected && (
          <div className="top-stocks-dialog-body">
            <div className="top-stocks-dialog-head">
              <h3 id={dialogTitleId} className="top-stocks-dialog-title">
                <span className="top-stocks-dialog-symbol">{selected.symbol}</span>{' '}
                <span className="top-stocks-dialog-name">{selected.name}</span>
              </h3>
              <button type="button" className="top-stocks-close" aria-label="Close details" onClick={() => dialogRef.current?.close()}>
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <dl className="top-stocks-facts">
              <div>
                <dt>Price (PKR)</dt>
                <dd>{twoDecimals.format(selected.price)}</dd>
              </div>
              <div>
                <dt>Previous close (PKR)</dt>
                <dd>{twoDecimals.format(selected.previousClose)}</dd>
              </div>
              <div>
                <dt>Change (PKR)</dt>
                <dd><Change row={selected} /></dd>
              </div>
              <div>
                <dt>Change %</dt>
                <dd><ChangePercent row={selected} /></dd>
              </div>
              <div>
                <dt>Index weight</dt>
                <dd>{twoDecimals.format(selected.indexWeight)}%</dd>
              </div>
              <div>
                <dt>Volume (shares)</dt>
                <dd>{wholeNumber.format(selected.volume)}</dd>
              </div>
              <div>
                <dt>Market value (PKR million)</dt>
                <dd>{wholeNumber.format(selected.marketCapMillions)}</dd>
              </div>
            </dl>

            <p className="top-stocks-dialog-read">Source: PSX. Read on {readAtLabel}.</p>

            <p className="top-stocks-dialog-foot">
              <a className="text-link" href={selected.psxUrl} target="_blank" rel="noopener noreferrer">
                See the chart on PSX
                <ExternalLink size={14} aria-hidden="true" />
                <NewTabNote />
              </a>
            </p>
          </div>
        )}
      </dialog>
    </>
  );
}
