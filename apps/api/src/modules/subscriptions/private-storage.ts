import { ServiceUnavailableException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * The watchlist and notes tables arrive with migration 20261231000000_watchlist_and_notes.
 * Until the owner applies it, say so plainly instead of answering 500.
 */
export function storageNotReady(error: unknown, what: string): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2021') {
    throw new ServiceUnavailableException({
      statusCode: 503,
      code: 'STORAGE_NOT_READY',
      message: `${what} storage is not set up yet.`,
    });
  }
  throw error;
}

/** PSX symbols as this API stores them: 1 to 12 letters or digits, upper case. */
export const SYMBOL_PATTERN = /^[A-Z0-9]{1,12}$/;

export function upperTrimmed({ value }: { value: unknown }): unknown {
  return typeof value === 'string' ? value.trim().toUpperCase() : value;
}

export function trimmed({ value }: { value: unknown }): unknown {
  return typeof value === 'string' ? value.trim() : value;
}
