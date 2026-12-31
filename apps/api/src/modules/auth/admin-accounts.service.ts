import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma, type Role, type SubscriptionTier } from '@prisma/client';
import { PLAN_IDS } from '@ns-afia/plan-rules';
import { PrismaService } from '../../integrations/prisma/prisma.service';
import { accountFlowsEnabled } from './account-flows.service';

export const ROLES: Role[] = ['USER', 'ADMIN', 'SUPERADMIN'];
const RANK: Record<Role, number> = { USER: 0, ADMIN: 1, SUPERADMIN: 2 };
const DAY = 24 * 60 * 60 * 1000;

export interface AdminAccount {
  id: string;
  name: string | null;
  email: string;
  role: Role;
  tier: SubscriptionTier;
  createdAt: Date;
  emailVerifiedAt: Date | null;
  googleConnected: boolean;
}

export interface AdminAccountsPage {
  items: AdminAccount[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AdminOverview {
  totalUsers: number;
  /** Counted by the tier stored on the account. A paid tier that has ended is still counted under that tier. */
  usersByPlan: Record<SubscriptionTier, number>;
  usersByRole: Record<Role, number>;
  newSignups7d: number;
  newSignups30d: number;
  /** Null when contact-form storage is switched off (AUTH_V2_ENABLED is not "true"): not counted, not zero. */
  inquiriesTotal: number | null;
  inquiries30d: number | null;
  generatedAt: string;
}

export interface AccountsFilter {
  search?: string;
  plan?: SubscriptionTier;
  role?: Role;
  page: number;
  pageSize: number;
}

const accountFields = { id: true, name: true, email: true, role: true, tier: true, createdAt: true } as const;
const withProfile = { ...accountFields, authProfile: { select: { emailVerifiedAt: true, googleSubject: true } } } as const;
type ProfileRow = Prisma.UserGetPayload<{ select: typeof withProfile }>;
const withSignIn = ({ authProfile, ...user }: ProfileRow): AdminAccount => ({
  ...user,
  emailVerifiedAt: authProfile?.emailVerifiedAt ?? null,
  googleConnected: Boolean(authProfile?.googleSubject),
});

/**
 * Account administration. It reads and changes accounts only: role and plan.
 * It never reads a customer's notes or watchlist, and there is no method here that could.
 */
@Injectable()
export class AdminAccountsService {
  private readonly logger = new Logger('AdminAudit');

  constructor(private readonly prisma: PrismaService) {}

  async overview(now = new Date()): Promise<AdminOverview> {
    const since = (days: number) => new Date(now.getTime() - days * DAY);
    const inquiries = accountFlowsEnabled();
    const [totalUsers, byTier, byRole, newSignups7d, newSignups30d, inquiriesTotal, inquiries30d] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.groupBy({ by: ['tier'], _count: { _all: true } }),
      this.prisma.user.groupBy({ by: ['role'], _count: { _all: true } }),
      this.prisma.user.count({ where: { createdAt: { gte: since(7) } } }),
      this.prisma.user.count({ where: { createdAt: { gte: since(30) } } }),
      inquiries ? this.prisma.contactInquiry.count() : null,
      inquiries ? this.prisma.contactInquiry.count({ where: { createdAt: { gte: since(30) } } }) : null,
    ]);
    const usersByPlan = Object.fromEntries(PLAN_IDS.map(id => [id, 0])) as Record<SubscriptionTier, number>;
    for (const row of byTier) usersByPlan[row.tier] = row._count._all;
    const usersByRole = Object.fromEntries(ROLES.map(role => [role, 0])) as Record<Role, number>;
    for (const row of byRole) usersByRole[row.role] = row._count._all;
    return { totalUsers, usersByPlan, usersByRole, newSignups7d, newSignups30d, inquiriesTotal, inquiries30d, generatedAt: now.toISOString() };
  }

  async list({ search, plan, role, page, pageSize }: AccountsFilter): Promise<AdminAccountsPage> {
    const text = search?.trim();
    const where: Prisma.UserWhereInput = {
      ...(plan && { tier: plan }),
      ...(role && { role }),
      ...(text && {
        OR: [
          { name: { contains: text, mode: 'insensitive' } },
          { email: { contains: text, mode: 'insensitive' } },
        ],
      }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: withProfile,
      }),
      this.prisma.user.count({ where }),
    ]);
    return { items: rows.map(withSignIn), total, page, pageSize };
  }

  /**
   * Change a person's role, plan or both. The caller must already be a SUPERADMIN (the route checks).
   * Sending a tier always renews it: the subscription row is written with no end date, even when the tier is unchanged.
   * Changing a User row ends that person's sessions, so the new role or plan applies from their next sign-in.
   */
  async update(actorId: string, targetId: string, change: { role?: Role; tier?: SubscriptionTier }): Promise<AdminAccount> {
    if (change.role === undefined && change.tier === undefined) throw new BadRequestException('Send a role, a tier or both');
    let result: { before: { role: Role; tier: SubscriptionTier }; account: AdminAccount };
    try {
      result = await this.prisma.$transaction(
        async tx => {
          const before = await tx.user.findUnique({ where: { id: targetId }, select: { role: true, tier: true } });
          if (!before) throw new NotFoundException('Account not found');
          const data: { role?: Role; tier?: SubscriptionTier } = {};
          if (change.role !== undefined && change.role !== before.role) {
            const lowering = RANK[change.role] < RANK[before.role];
            if (lowering && targetId === actorId) throw new ForbiddenException('You cannot lower your own role');
            if (lowering && before.role === 'SUPERADMIN' && (await tx.user.count({ where: { role: 'SUPERADMIN' } })) <= 1) {
              throw new ConflictException('The last super admin cannot be lowered');
            }
            data.role = change.role;
          }
          if (change.tier !== undefined && change.tier !== before.tier) data.tier = change.tier;
          if (change.tier !== undefined) {
            await tx.subscription.upsert({
              where: { userId: targetId },
              create: { userId: targetId, tier: change.tier },
              update: { tier: change.tier, endDate: null },
            });
          }
          const select = accountFlowsEnabled() ? withProfile : accountFields;
          const row = Object.keys(data).length
            ? await tx.user.update({ where: { id: targetId }, data, select })
            : await tx.user.findUniqueOrThrow({ where: { id: targetId }, select });
          return { before, account: withSignIn({ authProfile: null, ...row }) };
        },
        // Serializable: the count of super admins and the change are one step, so two changes at once cannot remove the last one.
        { isolationLevel: 'Serializable' },
      );
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException('Another change was made at the same time. Try again.');
      }
      throw error;
    }
    // Ids and enum values only: no email address, name or token.
    this.logger.log(JSON.stringify({
      event: 'admin.account.update',
      actorId,
      targetId,
      before: result.before,
      after: { role: result.account.role, tier: result.account.tier },
      subscriptionRenewed: change.tier !== undefined,
    }));
    return result.account;
  }
}
