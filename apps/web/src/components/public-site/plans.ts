import type { Status } from './status-label';

export type Plan = {
  name: string;
  /** Proposed monthly price in PKR. null means the price is agreed case by case. */
  price: number | null;
  description: string;
  /** The three features this plan adds. Names match the rows of planFeatures. */
  features: string[];
  action: string;
  href: string;
  /** Provisional: a proposal that cannot be bought, because payments do not exist yet. */
  status: 'Available' | 'Provisional';
  highlight?: boolean;
};

export type PlanFeature = {
  name: string;
  status: Status;
  /** Names of the plans that include this feature. */
  plans: string[];
};

export const plans: Plan[] = [
  {
    name: 'Free',
    price: 0,
    description: 'Explore the platform and available market research.',
    features: ['Company explorer and KMI-30 list', 'Shariah screening with six tests', 'Illustrative valuation tool'],
    action: 'Create an account',
    href: '/register',
    status: 'Available',
    highlight: true,
  },
  {
    name: 'Investor',
    price: 1999,
    description: 'Proposed tier for individual investors.',
    features: ['Advanced company research', 'Multiple portfolios', 'Personalised alerts'],
    action: 'Join early access',
    href: '/contact?type=Investor',
    status: 'Provisional',
  },
  {
    name: 'Professional',
    price: 5999,
    description: 'Proposed tier for professional research.',
    features: ['Portfolio risk analytics', 'Backtesting', 'Advanced reports'],
    action: 'Join early access',
    href: '/contact?type=Professional',
    status: 'Provisional',
  },
  {
    name: 'Enterprise',
    price: null,
    description: 'Planned institutional research workspaces.',
    features: ['Team management', 'Integration support', 'Custom research workflows'],
    action: 'Talk to us',
    href: '/contact?type=Enterprise',
    status: 'Provisional',
  },
];

const everyPlan = ['Free', 'Investor', 'Professional', 'Enterprise'];
const fromInvestor = ['Investor', 'Professional', 'Enterprise'];
const fromProfessional = ['Professional', 'Enterprise'];
const enterpriseOnly = ['Enterprise'];

/** Rows of the plan comparison, in display order. */
export const planFeatures: PlanFeature[] = [
  { name: 'Company explorer and KMI-30 list', status: 'Preview', plans: everyPlan },
  { name: 'Shariah screening with six tests', status: 'Preview', plans: everyPlan },
  { name: 'Illustrative valuation tool', status: 'Preview', plans: everyPlan },
  { name: 'Advanced company research', status: 'Planned', plans: fromInvestor },
  { name: 'Multiple portfolios', status: 'Planned', plans: fromInvestor },
  { name: 'Personalised alerts', status: 'Planned', plans: fromInvestor },
  { name: 'Portfolio risk analytics', status: 'Planned', plans: fromProfessional },
  { name: 'Backtesting', status: 'Planned', plans: fromProfessional },
  { name: 'Advanced reports', status: 'Planned', plans: fromProfessional },
  { name: 'Team management', status: 'Planned', plans: enterpriseOnly },
  { name: 'Integration support', status: 'Planned', plans: enterpriseOnly },
  { name: 'Custom research workflows', status: 'Planned', plans: enterpriseOnly },
];

export function formatPrice(price: number | null): string {
  return price === null ? 'Custom' : new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', maximumFractionDigits: 0 }).format(price);
}
