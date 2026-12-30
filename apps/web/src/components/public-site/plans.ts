import { ENTERPRISE, FEATURES, PLANS, access, limitLabel, type PlanId } from '@ns-afia/plan-rules';
import type { Status } from './status-label';

// Everything here is derived from the shared rules in packages/plan-rules.
// The API and the dashboards read the same list, so the pricing page cannot promise something the API refuses.

export type Plan = {
  name: string;
  /** Proposed monthly price in PKR. null means the price is agreed case by case. */
  price: number | null;
  description: string;
  /** What this plan adds, for the plan card. */
  features: { name: string; status: Status }[];
  action: string;
  href: string;
  /** Provisional: a proposal that cannot be bought, because payments do not exist yet. */
  status: 'Available' | 'Provisional';
  highlight?: boolean;
};

export type PlanFeature = {
  name: string;
  status: Status;
  /** One entry per plan, in the order of `plans`: "Included", "Not included" or a limit such as "5 companies". */
  cells: string[];
};

/** How many lines a plan card shows. The comparison table has every feature. */
const cardLines = 6;

/** What a plan adds to the one before it: newly included features first, then larger limits. */
function addedBy(planId: PlanId, previous: PlanId | undefined): Plan['features'] {
  const unlocked = FEATURES.filter(({ key }) => access(planId, key).allowed && !(previous && access(previous, key).allowed));
  const raised = FEATURES.filter(({ key }) => {
    if (!previous || !access(previous, key).allowed) return false;
    const now = access(planId, key).limit;
    const before = access(previous, key).limit;
    return now !== null && before !== null && now > before;
  });
  return [...unlocked, ...raised].slice(0, cardLines).map(({ key, name, status }) => {
    const limit = access(planId, key).limit;
    return { name: limit === null ? name : `${name}: ${limitLabel(planId, key)}`, status };
  });
}

export const plans: Plan[] = [
  ...PLANS.map((plan, index) => ({
    name: plan.name,
    price: plan.monthlyPricePkr,
    description: plan.description,
    features: addedBy(plan.id, PLANS[index - 1]?.id),
    action: plan.action,
    href: plan.href,
    status: plan.availability,
    highlight: plan.highlight,
  })),
  {
    name: ENTERPRISE.name,
    price: null,
    description: ENTERPRISE.description,
    features: ENTERPRISE.extras.map((name) => ({ name, status: 'Planned' as const })),
    action: ENTERPRISE.action,
    href: ENTERPRISE.href,
    status: ENTERPRISE.availability,
  },
];

/** Rows of the plan comparison, in display order. Enterprise includes everything, with limits agreed case by case. */
export const planFeatures: PlanFeature[] = [
  ...FEATURES.map(({ key, name, status }) => ({
    name,
    status,
    cells: [...PLANS.map((plan) => limitLabel(plan.id, key)), access('INSTITUTIONAL', key).limit === null ? 'Included' : 'By agreement'],
  })),
  ...ENTERPRISE.extras.map((name) => ({
    name,
    status: 'Planned' as const,
    cells: [...PLANS.map(() => 'Not included'), 'Included'],
  })),
];

export function formatPrice(price: number | null): string {
  return price === null ? 'Custom' : new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', maximumFractionDigits: 0 }).format(price);
}
