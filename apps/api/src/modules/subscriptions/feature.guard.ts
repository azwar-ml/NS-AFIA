import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { access, feature, firstPlanWith, planName, type FeatureKey, type PlanId } from '@ns-afia/plan-rules';

/**
 * Plan checks for the API. Every answer comes from @ns-afia/plan-rules; no limit is written here.
 * A plan is what a customer pays for. ADMIN and SUPERADMIN are roles and add no feature.
 */
export const RequiresFeature = Reflector.createDecorator<FeatureKey>();

/** 403: the caller's plan does not include the feature at all. */
export function featureRefused(key: FeatureKey): ForbiddenException {
  const requiredPlan = firstPlanWith(key);
  return new ForbiddenException({
    statusCode: 403,
    code: 'PLAN_FEATURE',
    feature: key,
    requiredPlan,
    message: requiredPlan
      ? `${feature(key).name} is part of the ${planName(requiredPlan)} plan.`
      : `${feature(key).name} is not part of any plan yet.`,
  });
}

/** 403: the feature is included, and the caller has used all of it. */
export function limitRefused(key: FeatureKey, limit: number): ForbiddenException {
  const item = feature(key);
  return new ForbiddenException({
    statusCode: 403,
    code: 'PLAN_LIMIT',
    feature: key,
    limit,
    message: `Your plan allows ${limit} ${item.unit ?? 'items'}. Remove one or change plan to add more.`,
  });
}

/** The caller's limit for a feature, or a PLAN_FEATURE refusal. Null means no stated limit. */
export function allowedLimit(plan: PlanId, key: FeatureKey): number | null {
  const granted = access(plan, key);
  if (!granted.allowed) throw featureRefused(key);
  return granted.limit;
}

/** Use after JwtAuthGuard, with @RequiresFeature('key') on the handler. */
@Injectable()
export class FeatureGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const key = this.reflector.get(RequiresFeature, context.getHandler());
    if (!key) return true;
    const user = context.switchToHttp().getRequest().user as { plan?: PlanId } | undefined;
    // No plan on the request means the strategy did not run: treat as Free rather than trust anything else.
    if (!access(user?.plan ?? 'FREE', key).allowed) throw featureRefused(key);
    return true;
  }
}
