import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { access } from '@ns-afia/plan-rules';
import { PrismaService } from '../../integrations/prisma/prisma.service';
import type { AuthUser } from '../auth/jwt.strategy';
import { allowedLimit, limitRefused } from '../subscriptions/feature.guard';
import { storageNotReady } from '../subscriptions/private-storage';

export interface NoteView {
  id: string;
  symbol: string | null;
  title: string;
  body: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface NotesPage {
  items: NoteView[];
  /** Notes that match the filter. */
  total: number;
  page: number;
  pageSize: number;
  /** How many notes the caller's current plan allows. Null when the plan has no notes or no stated limit. */
  limit: number | null;
  /** All of the caller's notes, whatever the filter. */
  used: number;
  /** False when the current plan does not include notes. Reading still works. */
  canWrite: boolean;
}

export interface NoteInput {
  title?: string;
  body?: string;
  symbol?: string | null;
}

// The owner id is never sent back.
const fields = { id: true, symbol: true, title: true, body: true, createdAt: true, updatedAt: true } as const;
const missing = () => new NotFoundException('Note not found');

/**
 * One customer's private notes. Every query is filtered by the caller's own id,
 * so another customer's note id behaves exactly like an id that does not exist.
 */
@Injectable()
export class NotesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Reading never depends on the plan, so notes stay readable after a plan ends. */
  async list(user: AuthUser, page: number, pageSize: number, symbol?: string): Promise<NotesPage> {
    const mine = { userId: user.id };
    const where = symbol ? { ...mine, symbol } : mine;
    try {
      const [items, total, used] = await Promise.all([
        this.prisma.note.findMany({ where, orderBy: { updatedAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize, select: fields }),
        this.prisma.note.count({ where }),
        this.prisma.note.count({ where: mine }),
      ]);
      const granted = access(user.plan, 'notes');
      return { items, total, page, pageSize, limit: granted.limit, used, canWrite: granted.allowed };
    } catch (error) {
      return storageNotReady(error, 'Notes');
    }
  }

  async read(user: AuthUser, id: string): Promise<NoteView> {
    try {
      const note = await this.prisma.note.findFirst({ where: { id, userId: user.id }, select: fields });
      if (!note) throw missing();
      return note;
    } catch (error) {
      return storageNotReady(error, 'Notes');
    }
  }

  async create(user: AuthUser, input: Required<Pick<NoteInput, 'title' | 'body'>> & Pick<NoteInput, 'symbol'>): Promise<NoteView> {
    const limit = allowedLimit(user.plan, 'notes');
    try {
      return await this.prisma.$transaction(
        async tx => {
          if (limit !== null && (await tx.note.count({ where: { userId: user.id } })) >= limit) throw limitRefused('notes', limit);
          return tx.note.create({
            data: { userId: user.id, title: input.title, body: input.body, symbol: input.symbol ?? null },
            select: fields,
          });
        },
        // Two requests at once must not both take the last place.
        { isolationLevel: 'Serializable' },
      );
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException('Your notes changed at the same time. Try again.');
      }
      return storageNotReady(error, 'Notes');
    }
  }

  async update(user: AuthUser, id: string, input: NoteInput): Promise<NoteView> {
    allowedLimit(user.plan, 'notes');
    const data: NoteInput = {};
    if (input.title !== undefined) data.title = input.title;
    if (input.body !== undefined) data.body = input.body;
    if (input.symbol !== undefined) data.symbol = input.symbol;
    try {
      // The owner is part of the filter, so nobody else's note can match.
      const { count } = await this.prisma.note.updateMany({ where: { id, userId: user.id }, data });
      if (!count) throw missing();
      const note = await this.prisma.note.findFirst({ where: { id, userId: user.id }, select: fields });
      if (!note) throw missing();
      return note;
    } catch (error) {
      return storageNotReady(error, 'Notes');
    }
  }

  async remove(user: AuthUser, id: string): Promise<void> {
    allowedLimit(user.plan, 'notes');
    try {
      const { count } = await this.prisma.note.deleteMany({ where: { id, userId: user.id } });
      if (!count) throw missing();
    } catch (error) {
      storageNotReady(error, 'Notes');
    }
  }
}
