'use client';

import { useState } from 'react';
import { Check, CircleHelp } from 'lucide-react';

// Limits and the missing-evidence rule match shariah.service.ts in the API. Change them together.
const tests = [
  { name: 'Debt', compares: 'Total debt ÷ total assets', limit: '33% or less' },
  { name: 'Non-halal income', compares: 'Non-halal income ÷ revenue', limit: '5% or less' },
  { name: 'Illiquid assets', compares: 'Illiquid assets ÷ total assets', limit: '25% or more' },
];

export function ScreeningExample() {
  const [missing, setMissing] = useState(false);
  return <div className="screen-panel">
    <div className="screen-choice" role="group" aria-label="Choose an example"><span>Example, not a real company. What if its accounts are:</span>
      <button type="button" aria-pressed={!missing} onClick={() => setMissing(false)}>Complete</button>
      <button type="button" aria-pressed={missing} onClick={() => setMissing(true)}>Missing one figure</button>
    </div>
    <table className="screen-table">
      <caption className="sr-only">The three screening tests, their limits and the example result</caption>
      <thead><tr><th scope="col">Test</th><th scope="col">Limit</th><th scope="col">Example</th></tr></thead>
      <tbody>{tests.map(({ name, compares, limit }, index) => {
        const unknown = missing && index === 1;
        return <tr key={name}><th scope="row">{name}<small>{compares}</small></th><td>{limit}</td>
          <td><span className={unknown ? 'screen-state is-missing' : 'screen-state'}>{unknown ? <CircleHelp size={16} aria-hidden="true"/> : <Check size={16} aria-hidden="true"/>}{unknown ? 'Missing' : 'Met'}</span></td></tr>;
      })}</tbody>
    </table>
    <p className="screen-outcome" aria-live="polite"><strong>{missing ? 'Insufficient evidence' : 'Meets all three tests'}</strong><span>{missing ? 'Two tests are met, but the result is still not a pass.' : 'Every figure was present and within its limit.'}</span></p>
  </div>;
}
