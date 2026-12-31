import { useQuery } from '@tanstack/react-query';
import { FEATURES, access, isPlanId, planName } from '@ns-afia/plan-rules';
import type { FeatureKey, FeatureStatus, PlanId } from '@ns-afia/plan-rules';
import api from '@/lib/api';

export type AccountRole = 'USER' | 'ADMIN' | 'SUPERADMIN';

export interface FeatureEntitlement {
  name: string;
  status: FeatureStatus;
  /** What a limit counts, for example "companies". */
  unit: string | null;
  allowed: boolean;
  limit: number | null;
}

/** The answer of GET /api/account/entitlements. */
export interface Entitlements {
  role: AccountRole;
  plan: PlanId;
  planName: string;
  planEndsAt: string | null;
  planEnded: boolean;
  features: Record<FeatureKey, FeatureEntitlement>;
}

/** What a plan includes, read from the shared plan rules. Used for the Free fallback and for the previews. */
export function planEntitlements(plan: PlanId, role: AccountRole = 'USER'): Entitlements {
  const features = {} as Record<FeatureKey, FeatureEntitlement>;
  for (const item of FEATURES) features[item.key] = { name: item.name, status: item.status, unit: item.unit, ...access(plan, item.key) };
  return { role, plan, planName: planName(plan), planEndsAt: null, planEnded: false, features };
}

const ROLES: AccountRole[] = ['USER', 'ADMIN', 'SUPERADMIN'];

/** Keeps only an answer of the expected shape. Anything else counts as no answer. */
function readEntitlements(data: unknown): Entitlements | null {
  if (!data || typeof data !== 'object') return null;
  const raw = data as Partial<Entitlements>;
  if (!isPlanId(raw.plan) || !ROLES.includes(raw.role as AccountRole) || !raw.features || typeof raw.features !== 'object') return null;
  // Start from Free, so a feature the API left out stays locked.
  const features = planEntitlements('FREE').features;
  for (const item of FEATURES) {
    const sent = (raw.features as Record<string, Partial<FeatureEntitlement> | undefined>)[item.key];
    if (!sent || typeof sent.allowed !== 'boolean') continue;
    features[item.key] = {
      name: typeof sent.name === 'string' ? sent.name : item.name,
      status: sent.status === 'Available' || sent.status === 'Preview' || sent.status === 'Planned' ? sent.status : item.status,
      unit: typeof sent.unit === 'string' ? sent.unit : null,
      allowed: sent.allowed,
      limit: typeof sent.limit === 'number' ? sent.limit : null,
    };
  }
  return {
    role: raw.role as AccountRole,
    plan: raw.plan,
    planName: typeof raw.planName === 'string' ? raw.planName : planName(raw.plan),
    planEndsAt: typeof raw.planEndsAt === 'string' ? raw.planEndsAt : null,
    planEnded: raw.planEnded === true,
    features,
  };
}

export const ENTITLEMENTS_KEY = ['account', 'entitlements'] as const;

/**
 * Role, plan and limits as the API states them.
 * Until the API answers, and when it fails, this gives the Free plan from the shared rules with `confirmed: false`.
 * Nothing is unlocked here that the API did not confirm, and the API still checks every request itself.
 */
export function useEntitlements(enabled = true) {
  const query = useQuery({
    queryKey: ENTITLEMENTS_KEY,
    enabled,
    staleTime: 60_000,
    retry: 1,
    queryFn: async () => {
      const { data } = await api.get('/account/entitlements');
      const parsed = readEntitlements(data);
      if (!parsed) throw new Error('The entitlements answer was not understood');
      return parsed;
    },
  });
  return {
    entitlements: query.data ?? planEntitlements('FREE'),
    /** True only when the values came from the API. */
    confirmed: query.isSuccess,
    isLoading: query.isPending && enabled,
    isError: query.isError,
    refetch: query.refetch,
  };
}
