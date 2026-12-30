'use client';

import { useState } from 'react';
import { Check, CircleHelp } from 'lucide-react';

// Limits and the missing-evidence rule match shariah.service.ts in the API. Change them together.
const tests = [
  { name: 'Business', compares: 'What the company mainly does', limit: 'Permitted' },
  { name: 'Debt', compares: 'Interest-bearing debt ÷ total assets', limit: 'Under 33%' },
  { name: 'Investments', compares: 'Non-compliant investments ÷ total assets', limit: 'Under 33%' },
  { name: 'Non-compliant income', compares: 'Non-compliant income ÷ total revenue', limit: 'Under 5%' },
  { name: 'Illiquid assets', compares: 'Illiquid assets ÷ total assets', limit: '25% or more' },
  { name: 'Share price', compares: 'Price against net liquid assets per share', limit: 'At least equal' },
];
const missingTest = 3;

export function ScreeningExample() {
  const [missing, setMissing] = useState(false);
  return <div className="screen-panel">
    <div className="screen-choice" role="group" aria-label="Choose an example"><span>Example, not a real company. What if its accounts are:</span>
      <button type="button" aria-pressed={!missing} onClick={() => setMissing(false)}>Complete</button>
      <button type="button" aria-pressed={missing} onClick={() => setMissing(true)}>Missing one figure</button>
    </div>
    <table className="screen-table">
      <caption className="sr-only">The six screening tests, their limits and the example result</caption>
      <thead><tr><th scope="col">Test</th><th scope="col">Limit</th><th scope="col">Example</th></tr></thead>
      <tbody>{tests.map(({ name, compares, limit }, index) => {
        const unknown = missing && index === missingTest;
        return <tr key={name}><th scope="row">{name}<small>{compares}</small></th><td>{limit}</td>
          <td><span className={unknown ? 'screen-state is-missing' : 'screen-state'}>{unknown ? <CircleHelp size={16} aria-hidden="true"/> : <Check size={16} aria-hidden="true"/>}{unknown ? 'Missing' : 'Met'}</span></td></tr>;
      })}</tbody>
    </table>
    <p className="screen-outcome" aria-live="polite"><strong>{missing ? 'Insufficient evidence' : 'Meets all six tests'}</strong><span>{missing ? 'Five tests are met, but the result is still not a pass.' : 'Every figure was present and within its limit.'}</span></p>
  </div>;
}
