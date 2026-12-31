import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { FEATURES, access, planName, type FeatureKey, type FeatureStatus, type PlanId } from '@ns-afia/plan-rules';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthUser } from '../auth/jwt.strategy';

export interface FeatureEntitlement {
  name: string;
  status: FeatureStatus;
  unit: string | null;
  allowed: boolean;
  limit: number | null;
}

export interface Entitlements {
  role: string;
  plan: PlanId;
  planName: string;
  planEndsAt: Date | null;
  planEnded: boolean;
  features: Record<FeatureKey, FeatureEntitlement>;
}

/** What one plan includes, straight from the shared list. */
export function featuresFor(plan: PlanId): Record<FeatureKey, FeatureEntitlement> {
  return Object.fromEntries(
    FEATURES.map(({ key, name, status, unit }) => [key, { name, status, unit, ...access(plan, key) }]),
  ) as Record<FeatureKey, FeatureEntitlement>;
}

@Controller('account')
export class EntitlementsController {
  /** What the signed-in customer may use right now. The web app shows this; the API enforces it. */
  @Get('entitlements')
  @UseGuards(JwtAuthGuard)
  entitlements(@Req() request: { user: AuthUser }): Entitlements {
    const { role, plan, tier, planEndsAt } = request.user;
    return {
      role,
      plan,
      planName: planName(plan),
      planEndsAt,
      // A paid tier that now counts as Free has ended. Nothing was deleted.
      planEnded: tier !== 'FREE' && plan === 'FREE',
      features: featuresFor(plan),
    };
  }
}
