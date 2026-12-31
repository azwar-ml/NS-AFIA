import { Body, Controller, Get, NotFoundException, Param, Patch, Query, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import type { Role, SubscriptionTier } from '@prisma/client';
import { PLAN_IDS } from '@ns-afia/plan-rules';
import { AdminAccountsService, ROLES } from '../auth/admin-accounts.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthUser } from '../auth/jwt.strategy';
import { Roles, RolesGuard } from '../auth/roles.guard';

class AccountChangeBody {
  @IsOptional() @IsIn(ROLES) role?: Role;
  @IsOptional() @IsIn(PLAN_IDS) tier?: SubscriptionTier;
}

class ChangesQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100_000) page: number = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) pageSize: number = 20;
}

/**
 * Administration. The role is checked here, on every call, from the database.
 * The list of people (GET admin/accounts) and contact messages (GET admin/inquiries) live in the auth module.
 * Nothing here reads a customer's notes or watchlist.
 */
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AdminController {
  constructor(private readonly accounts: AdminAccountsService) {}

  @Get('overview')
  @Roles(['ADMIN', 'SUPERADMIN'])
  overview() {
    return this.accounts.overview();
  }

  /** The record of role and plan changes. Read only: this controller has no route that edits or deletes it. */
  @Get('changes')
  @Roles(['ADMIN', 'SUPERADMIN'])
  changes(@Query() query: ChangesQuery) {
    return this.accounts.changes(query.page, query.pageSize);
  }

  @Patch('accounts/:id')
  @Roles(['SUPERADMIN'])
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  update(@Req() request: { user: AuthUser }, @Param('id') id: string, @Body() body: AccountChangeBody) {
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) throw new NotFoundException('Account not found');
    return this.accounts.update(request.user.id, id, { role: body.role ?? undefined, tier: body.tier ?? undefined });
  }
}
