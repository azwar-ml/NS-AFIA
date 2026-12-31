'use client';

import type { ReactNode } from 'react';
import { access, feature, firstPlanWith, planName, type FeatureKey } from '@ns-afia/plan-rules';
import { LockedState } from '@/components/app/kit';
import { useAuth } from '@/context/AuthContext';

/**
 * Shows its children only when the signed-in person's plan includes the feature, by the shared plan rules.
 * This only hides the screen. The API makes the real decision on every request.
 */
export function PlanGate({ featureKey, children }: { featureKey: FeatureKey; children: ReactNode }) {
  const { user } = useAuth();
  if (!user || access(user.tier, featureKey).allowed) return <>{children}</>;
  const needed = firstPlanWith(featureKey);
  return <LockedState featureName={feature(featureKey).name} planName={needed ? planName(needed) : null}/>;
}
