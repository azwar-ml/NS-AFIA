import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { access } from '@ns-afia/plan-rules';
import { PrismaService } from '../../integrations/prisma/prisma.service';
import type { AuthUser } from '../auth/jwt.strategy';
import { allowedLimit, limitRefused } from '../subscriptions/feature.guard';
import { storageNotReady } from '../subscriptions/private-storage';

export interface WatchlistEntry {
  symbol: string;
  addedAt: Date;
}

export interface Watchlist {
  items: WatchlistEntry[];
  /** How many companies the caller's current plan allows. Null means no stated limit. */
  limit: number | null;
  used: number;
}

// A bound on one read so a response cannot grow without end. It is not a plan limit.
const MAX_ROWS = 1000;
const entry = (row: { symbol: string; createdAt: Date }): WatchlistEntry => ({ symbol: row.symbol, addedAt: row.createdAt });

/** One customer's watchlist. Every query is filtered by the caller's own id. */
@Injectable()
export class WatchlistService {
  constructor(private readonly prisma: PrismaService) {}

  /** Reading never depends on the plan, so a list stays readable after a plan ends. */
  async list(user: AuthUser): Promise<Watchlist> {
    try {
      const [rows, used] = await Promise.all([
        this.prisma.watchlistItem.findMany({
          where: { userId: user.id },
          orderBy: { createdAt: 'asc' },
          take: MAX_ROWS,
          select: { symbol: true, createdAt: true },
        }),
        this.prisma.watchlistItem.count({ where: { userId: user.id } }),
      ]);
      return { items: rows.map(entry), limit: access(user.plan, 'watchlist').limit, used };
    } catch (error) {
      return storageNotReady(error, 'Watchlist');
    }
  }

  /** Adding the same company twice answers the existing entry and uses no extra place. */
  async add(user: AuthUser, symbol: string): Promise<WatchlistEntry> {
    const limit = allowedLimit(user.plan, 'watchlist');
    const key = { userId_symbol: { userId: user.id, symbol } };
    try {
      return await this.prisma.$transaction(
        async tx => {
          const existing = await tx.watchlistItem.findUnique({ where: key });
          if (existing) return entry(existing);
          if (limit !== null && (await tx.watchlistItem.count({ where: { userId: user.id } })) >= limit) {
            throw limitRefused('watchlist', limit);
          }
          return entry(await tx.watchlistItem.create({ data: { userId: user.id, symbol } }));
        },
        // Two requests at once must not both take the last place.
        { isolationLevel: 'Serializable' },
      );
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2034'].includes(error.code)) {
        throw new ConflictException('The watchlist changed at the same time. Try again.');
      }
      return storageNotReady(error, 'Watchlist');
    }
  }

  /** Removing is always allowed, also after a plan ends. */
  async remove(user: AuthUser, symbol: string): Promise<void> {
    try {
      const { count } = await this.prisma.watchlistItem.deleteMany({ where: { userId: user.id, symbol } });
      if (!count) throw new NotFoundException('That company is not on your watchlist');
    } catch (error) {
      storageNotReady(error, 'Watchlist');
    }
  }
}
