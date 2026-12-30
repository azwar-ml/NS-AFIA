import { access, feature, firstPlanWith, limitLabel, planName, type PlanId } from '@ns-afia/plan-rules';
import { Card, LockedState, PageHeader, PlannedState, StatusPill } from '@/components/app/kit';
import './app-pages.css';

/** /portfolio. The plan rule decides what is shown here; the API decides what is allowed. */
export function PortfolioView({ plan }: { plan: PlanId }) {
  const rule = feature('portfolio');
  const allowed = access(plan, 'portfolio').allowed;
  const needed = firstPlanWith('portfolio');
  return <div className="app-stack">
    <PageHeader title="Portfolio" eyebrow={<StatusPill status={rule.status}/>}
      description="A place to record the shares you own and see them together. NS-AFIA never places trades and never connects to a broker account."/>
    {allowed
      ? <PlannedState title={rule.name} text={`Your ${planName(plan)} plan includes ${limitLabel(plan, 'portfolio')}. Portfolio tracking is not built yet, so there is nothing to open here. No balance or holding is shown until it is real.`}/>
      : <LockedState featureName={rule.name} planName={needed ? planName(needed) : null}
          text={needed ? `It is included from the ${planName(needed)} plan, and it is not built yet. Paid plans cannot be bought today.` : undefined}/>}
    <Card title="What it will do">
      <div className="ap-prose">
        <p>You will type in what you own. The page will show its value from the daily PSX reading and how it is spread across sectors.</p>
        <p>It will not tell you what to do with any share.</p>
      </div>
    </Card>
  </div>;
}
