'use client';

import { isAxiosError } from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';

/* Watchlist */

export interface WatchlistItem { symbol: string; addedAt: string }
export interface Watchlist { items: WatchlistItem[]; limit: number | null; used: number }

const WATCHLIST_KEY = ['watchlist'] as const;

function readWatchlist(data: unknown): Watchlist {
  const raw = (data ?? {}) as Partial<Watchlist>;
  if (!Array.isArray(raw.items)) throw new Error('The watchlist answer was not understood');
  const items = raw.items.filter((item): item is WatchlistItem => !!item && typeof item.symbol === 'string');
  return { items, limit: typeof raw.limit === 'number' ? raw.limit : null, used: typeof raw.used === 'number' ? raw.used : items.length };
}

export function useWatchlist(enabled = true) {
  return useQuery({
    queryKey: WATCHLIST_KEY,
    enabled,
    retry: 1,
    queryFn: async () => readWatchlist((await api.get('/watchlist')).data),
  });
}

export function useAddToWatchlist() {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: async (symbol: string) => { await api.post('/watchlist', { symbol: symbol.trim().toUpperCase() }); },
    onSuccess: () => queries.invalidateQueries({ queryKey: WATCHLIST_KEY }),
  });
}

export function useRemoveFromWatchlist() {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: async (symbol: string) => { await api.delete(`/watchlist/${encodeURIComponent(symbol)}`); },
    onSuccess: () => queries.invalidateQueries({ queryKey: WATCHLIST_KEY }),
  });
}

/** True when the API refused because the plan's limit is reached (403 with code PLAN_LIMIT). */
export function isPlanLimitError(error: unknown) {
  return isAxiosError(error) && error.response?.status === 403 && (error.response.data as { code?: string } | undefined)?.code === 'PLAN_LIMIT';
}

/** True when the API refused the request for this account (401 or 403). */
export function isRefused(error: unknown) {
  return isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 403);
}

/** A short sentence for a failed watchlist change. */
export function watchlistProblem(error: unknown) {
  if (isPlanLimitError(error)) return 'Your plan’s watchlist is full. Remove a company to add another.';
  if (isAxiosError(error) && error.response?.status === 404) return 'That symbol was not found. Use the PSX symbol, for example the letters shown in the market table.';
  if (isAxiosError(error) && error.response?.status === 409) return 'That company is already on your watchlist.';
  return 'The change was not saved. Please try again.';
}

/* Admin overview */

export interface AdminOverview {
  totalUsers: number;
  usersByPlan: { FREE: number; PRO: number; INSTITUTIONAL: number };
  usersByRole: Record<string, number>;
  newSignups7d: number;
  newSignups30d: number;
  inquiriesTotal: number;
  inquiries30d: number;
  generatedAt: string;
}

function readOverview(data: unknown): AdminOverview {
  const raw = (data ?? {}) as Partial<AdminOverview>;
  if (typeof raw.totalUsers !== 'number' || !raw.usersByPlan) throw new Error('The overview answer was not understood');
  const count = (value: unknown) => (typeof value === 'number' ? value : 0);
  return {
    totalUsers: raw.totalUsers,
    usersByPlan: { FREE: count(raw.usersByPlan.FREE), PRO: count(raw.usersByPlan.PRO), INSTITUTIONAL: count(raw.usersByPlan.INSTITUTIONAL) },
    usersByRole: raw.usersByRole && typeof raw.usersByRole === 'object' ? raw.usersByRole : {},
    newSignups7d: count(raw.newSignups7d),
    newSignups30d: count(raw.newSignups30d),
    inquiriesTotal: count(raw.inquiriesTotal),
    inquiries30d: count(raw.inquiries30d),
    generatedAt: typeof raw.generatedAt === 'string' ? raw.generatedAt : '',
  };
}

export function useAdminOverview(enabled = true) {
  return useQuery({
    queryKey: ['admin', 'overview'],
    enabled,
    retry: 1,
    queryFn: async () => readOverview((await api.get('/admin/overview')).data),
  });
}
