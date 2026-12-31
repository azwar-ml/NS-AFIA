'use strict';

/*
 * The one list of plans, features and limits.
 * The pricing page, the dashboards and the API all read this file, so they cannot disagree.
 * A plan is what a customer pays for. Admin is a role, not a plan: it adds no feature here.
 *
 * A feature value per plan is:
 *   true    included, no stated limit
 *   false   not included
 *   number  included up to that many (see `unit`)
 */

const PLAN_IDS = ['FREE', 'PRO', 'INSTITUTIONAL'];

const PLANS = [
  {
    id: 'FREE',
    name: 'Free',
    monthlyPricePkr: 0,
    availability: 'Available',
    description: 'Explore the platform and available market research.',
    action: 'Create an account',
    href: '/register',
    highlight: true,
  },
  {
    id: 'PRO',
    name: 'Investor',
    monthlyPricePkr: 1999,
    availability: 'Provisional',
    description: 'Proposed tier for individual investors.',
    action: 'Join early access',
    href: '/contact?type=Investor',
    highlight: false,
  },
  {
    id: 'INSTITUTIONAL',
    name: 'Professional',
    monthlyPricePkr: 5999,
    availability: 'Provisional',
    description: 'Proposed tier for professional research.',
    action: 'Join early access',
    href: '/contact?type=Professional',
    highlight: false,
  },
];

// Enterprise is a conversation, not a plan in the database.
const ENTERPRISE = {
  name: 'Enterprise',
  availability: 'Provisional',
  description: 'Planned institutional research workspaces.',
  action: 'Talk to us',
  href: '/contact?type=Enterprise',
  extras: ['Team management', 'Integration support', 'Custom research workflows'],
};

// status: Available works today, Preview works with sample or incomplete data, Planned is not built yet.
const FEATURES = [
  { key: 'market_table', name: 'Daily PSX market table', status: 'Available', unit: null, plans: { FREE: true, PRO: true, INSTITUTIONAL: true } },
  { key: 'research_library', name: 'Research library', status: 'Available', unit: null, plans: { FREE: true, PRO: true, INSTITUTIONAL: true } },
  { key: 'company_explorer', name: 'PSX company explorer', status: 'Planned', unit: null, plans: { FREE: true, PRO: true, INSTITUTIONAL: true } },
  { key: 'shariah_screening', name: 'Shariah screening with six tests', status: 'Preview', unit: null, plans: { FREE: true, PRO: true, INSTITUTIONAL: true } },
  { key: 'valuation_tool', name: 'Illustrative valuation tool', status: 'Preview', unit: null, plans: { FREE: true, PRO: true, INSTITUTIONAL: true } },
  { key: 'watchlist', name: 'Watchlist', status: 'Available', unit: 'companies', plans: { FREE: 5, PRO: 50, INSTITUTIONAL: 200 } },
  { key: 'alerts', name: 'Alerts', status: 'Planned', unit: null, plans: { FREE: 5, PRO: 25, INSTITUTIONAL: 100 } },
  { key: 'saved_memos', name: 'Saved research memos', status: 'Planned', unit: null, plans: { FREE: 10, PRO: 100, INSTITUTIONAL: 500 } },
  { key: 'compare', name: 'Compare companies', status: 'Planned', unit: 'at once', plans: { FREE: false, PRO: 3, INSTITUTIONAL: 5 } },
  { key: 'notes', name: 'Private notes', status: 'Available', unit: 'notes', plans: { FREE: false, PRO: 100, INSTITUTIONAL: 1000 } },
  { key: 'portfolio', name: 'Portfolio tracking', status: 'Planned', unit: 'portfolios', unitOne: 'portfolio', plans: { FREE: false, PRO: 1, INSTITUTIONAL: 5 } },
  { key: 'exports', name: 'Exports', status: 'Planned', unit: 'a month', plans: { FREE: false, PRO: 10, INSTITUTIONAL: 100 } },
  { key: 'risk_analytics', name: 'Portfolio risk analytics', status: 'Planned', unit: null, plans: { FREE: false, PRO: false, INSTITUTIONAL: true } },
  { key: 'backtesting', name: 'Backtesting', status: 'Planned', unit: null, plans: { FREE: false, PRO: false, INSTITUTIONAL: true } },
];

const FEATURE_KEYS = FEATURES.map(feature => feature.key);

function isPlanId(value) {
  return PLAN_IDS.includes(value);
}

/**
 * The plan that applies now. A plan that has ended falls back to Free; nothing is deleted.
 * `endDate` is the subscription's end, or null/undefined when it has none.
 */
function effectivePlan(planId, endDate, now) {
  if (!isPlanId(planId)) return 'FREE';
  if (planId === 'FREE' || endDate === null || endDate === undefined) return planId;
  const end = endDate instanceof Date ? endDate.getTime() : new Date(endDate).getTime();
  const current = now instanceof Date ? now.getTime() : Date.now();
  return Number.isFinite(end) && end <= current ? 'FREE' : planId;
}

function planName(planId) {
  const plan = PLANS.find(item => item.id === planId);
  return plan ? plan.name : 'Free';
}

function feature(key) {
  const found = FEATURES.find(item => item.key === key);
  if (!found) throw new Error(`Unknown feature "${key}"`);
  return found;
}

/** { allowed, limit }: limit is a number when the plan has a stated limit, otherwise null. */
function access(planId, key) {
  const value = feature(key).plans[isPlanId(planId) ? planId : 'FREE'];
  if (value === false) return { allowed: false, limit: null };
  if (value === true) return { allowed: true, limit: null };
  return { allowed: value > 0, limit: value };
}

/** What a plan gets of a feature, in words: "Included", "Not included" or the limit, for example "5 companies". */
function limitLabel(planId, key) {
  const item = feature(key);
  const { allowed, limit } = access(planId, key);
  if (!allowed) return 'Not included';
  if (limit === null) return 'Included';
  const unit = limit === 1 && item.unitOne ? item.unitOne : item.unit;
  const amount = limit.toLocaleString('en-US');
  return unit ? `${amount} ${unit}` : amount;
}

/** Every feature for one plan, keyed by feature key. */
function entitlements(planId) {
  const result = {};
  for (const key of FEATURE_KEYS) result[key] = access(planId, key);
  return result;
}

/** The cheapest plan that includes the feature, or null. */
function firstPlanWith(key) {
  const found = PLAN_IDS.find(planId => access(planId, key).allowed);
  return found || null;
}

module.exports = { PLAN_IDS, PLANS, ENTERPRISE, FEATURES, FEATURE_KEYS, isPlanId, effectivePlan, planName, feature, access, limitLabel, entitlements, firstPlanWith };
