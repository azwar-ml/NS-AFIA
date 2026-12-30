export type PlanId = 'FREE' | 'PRO' | 'INSTITUTIONAL';
export type FeatureStatus = 'Available' | 'Preview' | 'Planned';
export type FeatureKey =
  | 'market_table' | 'research_library' | 'company_explorer' | 'shariah_screening' | 'valuation_tool'
  | 'watchlist' | 'alerts' | 'saved_memos' | 'compare' | 'notes' | 'portfolio' | 'exports'
  | 'risk_analytics' | 'backtesting';

export interface Plan {
  id: PlanId;
  name: 'Free' | 'Investor' | 'Professional';
  monthlyPricePkr: number;
  availability: 'Available' | 'Provisional';
  description: string;
  action: string;
  href: string;
  highlight: boolean;
}

export interface EnterpriseOffer {
  name: 'Enterprise';
  availability: 'Provisional';
  description: string;
  action: string;
  href: string;
  extras: string[];
}

export interface Feature {
  key: FeatureKey;
  name: string;
  status: FeatureStatus;
  /** What a numeric limit counts, for example "companies". Null when the number needs no unit or the feature has no limit. */
  unit: string | null;
  /** The unit for a limit of exactly one, when it differs, for example "portfolio". */
  unitOne?: string;
  /** true: included. false: not included. number: included up to that many. */
  plans: Record<PlanId, boolean | number>;
}

export interface FeatureAccess {
  allowed: boolean;
  limit: number | null;
}

export const PLAN_IDS: PlanId[];
export const PLANS: Plan[];
export const ENTERPRISE: EnterpriseOffer;
export const FEATURES: Feature[];
export const FEATURE_KEYS: FeatureKey[];
export function isPlanId(value: unknown): value is PlanId;
/** A plan that has ended falls back to Free. */
export function effectivePlan(planId: unknown, endDate?: Date | string | null, now?: Date): PlanId;
export function planName(planId: PlanId): string;
export function feature(key: FeatureKey): Feature;
export function access(planId: PlanId, key: FeatureKey): FeatureAccess;
/** "Included", "Not included" or the limit in words, for example "5 companies". */
export function limitLabel(planId: PlanId, key: FeatureKey): string;
export function entitlements(planId: PlanId): Record<FeatureKey, FeatureAccess>;
export function firstPlanWith(key: FeatureKey): PlanId | null;
