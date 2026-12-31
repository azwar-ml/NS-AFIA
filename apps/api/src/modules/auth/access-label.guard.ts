import { applyDecorators, CanActivate, ExecutionContext, ForbiddenException, Injectable, Logger, SetMetadata, UseGuards } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from './jwt-auth.guard';
import { Roles, RolesGuard } from './roles.guard';

const PUBLIC_ROUTE = 'nsafia:public-route';

/** Marks a route that anyone may call without signing in. */
export const Public = () => SetMetadata(PUBLIC_ROUTE, true);

/** Every role: the label of a route that any signed-in person may call. */
export const SIGNED_IN = ['USER', 'ADMIN', 'SUPERADMIN'];

/** A route for any signed-in person: the sign-in check, the role check and the label in one line. */
export const SignedIn = () => applyDecorators(UseGuards(JwtAuthGuard, RolesGuard), Roles(SIGNED_IN));

/**
 * Runs before every route. A route must say who may call it: `@Public()` for everyone, or `@Roles([...])`
 * (or `@SignedIn()`) together with JwtAuthGuard and RolesGuard. A route that says nothing, says both, or names
 * roles without the two guards is refused. So a new route that someone forgets to label is closed, not open.
 */
@Injectable()
export class AccessLabelGuard implements CanActivate {
  private readonly logger = new Logger(AccessLabelGuard.name);
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') return true;
    const handler = context.getHandler();
    const controller = context.getClass();
    const open = this.reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE, [handler, controller]) === true;
    const roles = this.reflector.getAllAndOverride(Roles, [handler, controller]);
    if (open && !roles) return true;
    if (!open && Array.isArray(roles) && roles.length > 0) {
      const guards: unknown[] = [...(Reflect.getMetadata(GUARDS_METADATA, controller) ?? []), ...(Reflect.getMetadata(GUARDS_METADATA, handler) ?? [])];
      if (guards.includes(JwtAuthGuard) && guards.includes(RolesGuard)) return true;
    }
    // The route name helps the developer who forgot the label. It holds no personal data.
    this.logger.error(JSON.stringify({ event: 'access.label.missing', route: `${controller.name}.${handler.name}` }));
    throw new ForbiddenException('This route is not open');
  }
}
