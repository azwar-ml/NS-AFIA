'use client';

import { useId, useState } from 'react';
import type { CSSProperties } from 'react';
import { Info, RotateCcw } from 'lucide-react';
import { feature } from '@ns-afia/plan-rules';
import { Button, Card, DataTable, Field, Grid, PageHeader, StatTile, StatusPill, TextInput } from '@/components/app/kit';
import { exampleValuation, VALUATION_YEARS, type ValuationYears } from '@/lib/valuation';
import './valuation.css';

/** Made-up round figures. They belong to no company. */
const EXAMPLE = { cashFlow: '100', growth: 8, discount: 15, terminalGrowth: 4, years: 5 as ValuationYears, shares: '100' };

// One fixed locale, so the server and the browser write the same digits.
const oneDecimal = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const twoDecimals = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fourDecimals = new Intl.NumberFormat('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 4 });
const asTyped = new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 });
/** A number that cannot be shown is written as a dash, never as "NaN". */
const write = (value: number, format: Intl.NumberFormat) => (Number.isFinite(value) ? format.format(value) : '–');
const million = (value: number) => write(value, oneDecimal);
const percent = (value: number) => `${write(value, oneDecimal)}%`;
/** An empty box is "not a number", not zero. */
const read = (text: string) => (text.trim() === '' ? Number.NaN : Number(text));

function RateSlider({ label, hint, value, min, max, step, onChange }: {
  label: string; hint: string; value: number; min: number; max: number; step: number; onChange: (value: number) => void;
}) {
  const id = useId();
  const fill = max > min ? Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100)) : 0;
  return <div className="vt-slider">
    <div className="vt-slider-head">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id} className="vt-slider-value">{percent(value)}</output>
    </div>
    <input id={id} className="vt-range" type="range" min={min} max={max} step={step} value={value}
      aria-valuetext={`${write(value, oneDecimal)} percent`} aria-describedby={`${id}-hint`}
      style={{ '--vt-fill': `${fill}%` } as CSSProperties}
      onChange={event => onChange(Number(event.target.value))}/>
    <div className="vt-slider-scale" aria-hidden="true"><span>{min}%</span><span>{max}%</span></div>
    <p className="vt-hint" id={`${id}-hint`}>{hint}</p>
  </div>;
}

/**
 * /valuation: a discounted cash flow worked on an example cash flow. Every figure is calculated by lib/valuation.ts
 * from the numbers typed here. No company, no stored price and no request to the API.
 */
export function ValuationTool() {
  const [cashFlow, setCashFlow] = useState(EXAMPLE.cashFlow);
  const [growth, setGrowth] = useState(EXAMPLE.growth);
  const [discount, setDiscount] = useState(EXAMPLE.discount);
  const [terminalGrowth, setTerminalGrowth] = useState(EXAMPLE.terminalGrowth);
  const [years, setYears] = useState<ValuationYears>(EXAMPLE.years);
  const [shares, setShares] = useState(EXAMPLE.shares);
  const yearsName = useId();

  const result = exampleValuation({
    startingCashFlow: read(cashFlow), growthPercent: growth, discountPercent: discount, terminalGrowthPercent: terminalGrowth, years, sharesMillion: read(shares),
  });
  const cashFlowError = Number.isFinite(read(cashFlow)) && read(cashFlow) > 0 ? undefined : 'Enter a number above zero.';
  const sharesError = Number.isFinite(read(shares)) && read(shares) > 0 ? undefined : 'Enter a number above zero.';

  const reset = () => {
    setCashFlow(EXAMPLE.cashFlow); setGrowth(EXAMPLE.growth); setDiscount(EXAMPLE.discount);
    setTerminalGrowth(EXAMPLE.terminalGrowth); setYears(EXAMPLE.years); setShares(EXAMPLE.shares);
  };

  return <div className="app-stack">
    <PageHeader title="Valuation tool" eyebrow={<StatusPill status={feature('valuation_tool').status}/>}
      description="Change growth and discount rates and watch the result move. It uses an example cash flow, not company accounts."/>

    <p className="vt-note" role="note">
      <Info size={18} aria-hidden="true"/>
      <span>This is an example to show how the method works. It is not a valuation of any company and not investment advice.</span>
    </p>

    <div className="vt-layout">
      <Card title="Example inputs" description="Every number here is made up. Change any of them."
        action={<Button size="sm" onClick={reset}><RotateCcw size={15} aria-hidden="true"/>Reset the example</Button>}>
        <div className="vt-inputs">
          <Field label="Example free cash flow this year (PKR million)" hint="A made-up round figure. It is not taken from any company." error={cashFlowError}>
            <TextInput type="number" inputMode="decimal" min={0} step="any" value={cashFlow} onChange={event => setCashFlow(event.target.value)}/>
          </Field>

          <RateSlider label="Growth rate" hint="How fast the cash flow grows in each forecast year."
            value={growth} min={0} max={30} step={0.5} onChange={setGrowth}/>
          <RateSlider label="Discount rate" hint="The yearly return asked for. A higher rate makes future cash worth less today."
            value={discount} min={5} max={30} step={0.5} onChange={setDiscount}/>
          <RateSlider label="Terminal growth rate" hint="Growth assumed for every year after the forecast. It must stay below the discount rate."
            value={terminalGrowth} min={0} max={10} step={0.5} onChange={setTerminalGrowth}/>

          <fieldset className="vt-years">
            <legend>Number of forecast years</legend>
            <div className="vt-years-options">
              {VALUATION_YEARS.map(option => <label key={option} className="vt-year">
                <input type="radio" name={yearsName} value={option} checked={years === option} onChange={() => setYears(option)}/>
                <span>{option} years</span>
              </label>)}
            </div>
          </fieldset>

          <Field label="Example shares outstanding (million)" hint="Also made up. It turns the total into a value per share." error={sharesError}>
            <TextInput type="number" inputMode="decimal" min={0} step="any" value={shares} onChange={event => setShares(event.target.value)}/>
          </Field>
        </div>
      </Card>

      <div className="app-stack">
        <Card title="Result of the example" description="Amounts are in PKR million. The value per share is in rupees.">
          {result.ok
            ? <Grid columns={2} className="vt-results">
                <StatTile label="Present value of the cash flows" value={million(result.presentValueOfCashFlows)}
                  note={`PKR million. The ${years} yearly values added up.`}/>
                <StatTile label="Present value of the terminal value" value={million(result.presentValueOfTerminal)}
                  note={`PKR million. The terminal value is ${million(result.terminalValue)} at the end of year ${years}, before discounting.`}/>
                <StatTile label="Total" value={million(result.total)} note="PKR million. The two figures above added together."/>
                <StatTile label="Value per example share" value={`Rs ${write(result.perShare, twoDecimals)}`}
                  note={`The total divided by ${write(read(shares), asTyped)} million example shares.`}/>
              </Grid>
            : <p className="vt-refusal" role="status">
                <Info size={18} aria-hidden="true"/>
                <span><strong>No result to show.</strong> {result.message}</span>
              </p>}
        </Card>

        <Card title="The formula in words" description="Code does every step. No AI model takes part.">
          <ol className="vt-steps">
            <li><strong>Grow the cash flow</strong>Each year’s cash flow is last year’s cash flow × (1 + growth rate).</li>
            <li><strong>Bring each year back to today</strong>Value today = that year’s cash flow ÷ (1 + discount rate), once for each year that passes.</li>
            <li><strong>Add the years after the forecast</strong>Terminal value = last forecast cash flow × (1 + terminal growth rate) ÷ (discount rate − terminal growth rate). Then bring it back to today in the same way.</li>
            <li><strong>Add it up</strong>Total = the yearly values today + the terminal value today.</li>
            <li><strong>Divide by the shares</strong>Value per example share = total ÷ example shares.</li>
          </ol>
        </Card>
      </div>
    </div>

    {result.ok && <Card flush title="Year by year" description="Amounts are in PKR million. Cash flows are counted at the end of each year.">
      <DataTable caption="Each forecast year of the example: cash flow, discount factor and value today" hideCaption fit
        note="Discount factor = 1 ÷ (1 + discount rate), once for each year that passes. Figures are rounded for display, so a column can differ from its sum by 0.1.">
        <thead><tr>
          <th scope="col">Year</th>
          <th scope="col" className="app-num">Cash flow</th>
          <th scope="col" className="app-num app-wide-only">Discount factor</th>
          <th scope="col" className="app-num">Value today</th>
        </tr></thead>
        <tbody>
          {result.rows.map(row => <tr key={row.year}>
            <th scope="row">Year {row.year}</th>
            <td className="app-num">{million(row.cashFlow)}</td>
            <td className="app-num app-wide-only">{write(row.discountFactor, fourDecimals)}</td>
            <td className="app-num">{million(row.presentValue)}</td>
          </tr>)}
          <tr className="vt-sum">
            <th scope="row">Years 1 to {years} added up</th>
            <td/><td className="app-wide-only"/>
            <td className="app-num">{million(result.presentValueOfCashFlows)}</td>
          </tr>
          <tr>
            <th scope="row">Terminal value, for the years after year {years}</th>
            <td className="app-num">{million(result.terminalValue)}</td>
            <td className="app-num app-wide-only">{write(result.rows[result.rows.length - 1].discountFactor, fourDecimals)}</td>
            <td className="app-num">{million(result.presentValueOfTerminal)}</td>
          </tr>
          <tr className="vt-sum">
            <th scope="row">Total</th>
            <td/><td className="app-wide-only"/>
            <td className="app-num">{million(result.total)}</td>
          </tr>
        </tbody>
      </DataTable>
    </Card>}
  </div>;
}
