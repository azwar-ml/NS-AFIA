import type { Metadata } from 'next';
import { Card, DataTable, PageHeader, PlannedState, StatusPill } from '@/components/app/kit';
import { PlanGate } from '@/components/app-pages/plan-gate';
import '@/components/app-pages/app-pages.css';

export const metadata: Metadata = { title: 'Shariah screening' };

// Limits and the missing-evidence rule match shariah.service.ts in the API and screening-example.tsx on the public site. Change them together.
const TESTS = [
  { name: 'Business', compares: 'What the company mainly does', limit: 'Permitted' },
  { name: 'Debt', compares: 'Interest-bearing debt ÷ total assets', limit: 'Under 33%' },
  { name: 'Investments', compares: 'Non-compliant investments ÷ total assets', limit: 'Under 33%' },
  { name: 'Non-compliant income', compares: 'Non-compliant income ÷ total revenue', limit: 'Under 5%' },
  { name: 'Illiquid assets', compares: 'Illiquid assets ÷ total assets', limit: '25% or more' },
  { name: 'Share price', compares: 'Price against net liquid assets per share', limit: 'At least equal' },
];

/**
 * /shariah: the rules and the method. It shows no result for a real company: company accounts are not loaded,
 * so the stored results were made from test figures and are no longer read here.
 */
export default function ShariahPage() {
  return <div className="app-stack">
    <PageHeader title="Shariah screening" eyebrow={<StatusPill status="Preview"/>}
      description="Six tests decide whether a company passes. This page shows the rules and the method. Results for real companies are not shown yet."/>
    <PlanGate featureKey="shariah_screening">
      <Card flush title="The six tests" description="A company passes only when all six are met.">
        <DataTable caption="The six screening tests and their limits" hideCaption minWidth={520}
          note="The tests follow the method PSX publishes for its KMI-30 index (brochure of September 2026).">
          <thead><tr><th scope="col">Test</th><th scope="col">What is compared</th><th scope="col">Limit</th></tr></thead>
          <tbody>{TESTS.map(test => <tr key={test.name}>
            <th scope="row" className="ap-test">{test.name}</th><td>{test.compares}</td><td>{test.limit}</td>
          </tr>)}</tbody>
        </DataTable>
      </Card>
      <Card title="How a result is reached">
        <ol className="ap-steps">
          <li><strong>Figures come from the company’s accounts</strong>Each figure keeps its source and its date, so it can be checked.</li>
          <li><strong>Code runs the six tests</strong>No AI model takes part in the result.</li>
          <li><strong>A missing figure is never a pass</strong>If even one figure is missing, the result is “Insufficient evidence”, even when the other five tests are met.</li>
          <li><strong>A person reviews it</strong>Shariah content is approved by a person before it is published. The result is a summary of the tests, not a religious ruling.</li>
        </ol>
      </Card>
      <PlannedState title="Results for PSX companies" text="Company accounts are not loaded yet, so no company is screened here. Results appear once each one can point to the accounts it was worked out from."/>
    </PlanGate>
  </div>;
}
