import type { Metadata } from 'next';
import { PlanGate } from '@/components/app-pages/plan-gate';
import { ValuationTool } from '@/components/app-pages/valuation-tool';

export const metadata: Metadata = { title: 'Valuation tool' };

/**
 * /valuation: a discounted cash flow worked on an example cash flow. It reads no company, no stored price and no API.
 * The plan rules include it on every plan today; the gate is here so the page follows the rules if they change.
 */
export default function ValuationPage() {
  return <PlanGate featureKey="valuation_tool"><ValuationTool/></PlanGate>;
}
