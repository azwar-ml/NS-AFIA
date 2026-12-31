import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

export const Roles = Reflector.createDecorator<string[]>();

/**
 * Use after JwtAuthGuard. The roles come from `@Roles([...])` on the route, or on its controller when the route has none.
 * A route with no roles is refused: this guard never lets a request through by default.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride(Roles, [context.getHandler(), context.getClass()]);
    const user = context.switchToHttp().getRequest().user;
    // The answer names no role: it does not tell a stranger what the route needs.
    if (!Array.isArray(requiredRoles) || !user || !requiredRoles.includes(user.role)) {
      throw new ForbiddenException('You do not have access to this');
    }
    return true;
  }
}
