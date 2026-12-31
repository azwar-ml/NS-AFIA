'use client';

import { isAxiosError } from 'axios';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
    // Also after a refusal: the list may have changed in another tab, and the page should show what the API holds.
    onSettled: () => queries.invalidateQueries({ queryKey: WATCHLIST_KEY }),
  });
}

export function useRemoveFromWatchlist() {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: async (symbol: string) => { await api.delete(`/watchlist/${encodeURIComponent(symbol)}`); },
    onSettled: () => queries.invalidateQueries({ queryKey: WATCHLIST_KEY }),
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
  if (isAxiosError(error) && error.response?.status === 400) return 'Use the PSX symbol: 1 to 12 letters or digits, with no spaces.';
  if (isAxiosError(error) && error.response?.status === 429) return 'Too many changes in a short time. Please wait a minute, then try again.';
  if (isAxiosError(error) && error.response?.status === 404) return 'That symbol was not found. Use the PSX symbol, for example the letters shown in the market table.';
  if (isAxiosError(error) && error.response?.status === 409) return 'That company is already on your watchlist.';
  return 'The change was not saved. Please try again.';
}

/* Notes */

/** A PSX symbol as the API accepts it: 1 to 12 letters or digits. */
export const SYMBOL_PATTERN = /^[A-Za-z0-9]{1,12}$/;
export const NOTE_TITLE_MAX = 120;
export const NOTE_BODY_MAX = 10_000;

export interface Note { id: string; symbol: string | null; title: string; body: string; createdAt: string; updatedAt: string }
export interface NotesPage {
  items: Note[];
  /** Notes that match the search. */
  total: number;
  page: number;
  pageSize: number;
  /** How many notes the plan allows. Null when the plan has no notes or no stated limit. */
  limit: number | null;
  /** All of the person's notes, whatever the search. */
  used: number;
  /** False on a plan without notes, also after a paid plan ended. Reading, downloading and deleting still work. */
  canWrite: boolean;
}
export interface NotesQuery { page: number; pageSize: number; q?: string; symbol?: string }
export interface NoteInput { title: string; body: string; symbol: string | null }
export interface NotesExport { exportedAt: string; count: number; notes: Note[] }

const NOTES_KEY = ['notes'] as const;

function readNote(value: unknown): Note | null {
  const raw = (value ?? {}) as Partial<Note>;
  if (typeof raw.id !== 'string' || typeof raw.title !== 'string') return null;
  return {
    id: raw.id, title: raw.title, body: typeof raw.body === 'string' ? raw.body : '',
    symbol: typeof raw.symbol === 'string' && raw.symbol ? raw.symbol : null,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : '', updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
  };
}
const readNotes = (list: unknown[]) => list.map(readNote).filter((note): note is Note => note !== null);

function readNotesPage(data: unknown, asked: NotesQuery): NotesPage {
  const raw = (data ?? {}) as Partial<NotesPage>;
  if (!Array.isArray(raw.items)) throw new Error('The notes answer was not understood');
  const items = readNotes(raw.items);
  const count = (value: unknown, fallback: number) => (typeof value === 'number' ? value : fallback);
  return {
    items, total: count(raw.total, items.length), page: count(raw.page, asked.page), pageSize: count(raw.pageSize, asked.pageSize),
    limit: typeof raw.limit === 'number' ? raw.limit : null, used: count(raw.used, items.length),
    // Writing is shown only when the API says so in plain words.
    canWrite: raw.canWrite === true,
  };
}

/** One page of the signed-in person's own notes, newest change first. `q` searches the title and the text. */
export function useNotes(query: NotesQuery, enabled = true) {
  const q = query.q?.trim() ?? '';
  const symbol = query.symbol?.trim().toUpperCase() ?? '';
  return useQuery({
    queryKey: [...NOTES_KEY, 'list', query.page, query.pageSize, q, symbol],
    enabled,
    retry: 1,
    // The list stays in view while the next search or page loads.
    placeholderData: keepPreviousData,
    queryFn: async () => readNotesPage((await api.get('/notes', {
      params: { page: query.page, pageSize: query.pageSize, ...(q && { q }), ...(symbol && { symbol }) },
    })).data, query),
  });
}

/** Writes a new note, or changes the note with the given id. */
export function useSaveNote() {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input }: { id?: string; input: NoteInput }) => {
      // A new note leaves the symbol out when there is none. A change sends null, which clears it.
      if (id) await api.patch(`/notes/${encodeURIComponent(id)}`, input);
      else await api.post('/notes', { title: input.title, body: input.body, ...(input.symbol && { symbol: input.symbol }) });
    },
    onSettled: () => queries.invalidateQueries({ queryKey: NOTES_KEY }),
  });
}

export function useDeleteNote() {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.delete(`/notes/${encodeURIComponent(id)}`); },
    onSettled: () => queries.invalidateQueries({ queryKey: NOTES_KEY }),
  });
}

/** Every note of the signed-in person, for the download. Works on every plan. */
export async function fetchNotesExport(): Promise<NotesExport> {
  const raw = ((await api.get('/notes/export')).data ?? {}) as Partial<NotesExport>;
  if (!Array.isArray(raw.notes)) throw new Error('The export answer was not understood');
  const notes = readNotes(raw.notes);
  return { exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : '', count: notes.length, notes };
}

const refusalCode = (error: unknown) => (isAxiosError(error) && error.response?.status === 403 ? (error.response.data as { code?: string } | undefined)?.code : undefined);

/** A short sentence for a note that was not saved or not deleted. */
export function notesProblem(error: unknown, action: 'save' | 'delete') {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  if (isPlanLimitError(error)) return 'Your notes are full. Delete a note to write another.';
  if (refusalCode(error) === 'PLAN_FEATURE') return 'Your plan does not include writing notes. Nothing was changed.';
  if (status === 404) return 'That note no longer exists. The list was loaded again.';
  if (status === 400) return 'The note was not accepted. Use a title of 1 to 120 characters and a company symbol of 1 to 12 letters or digits.';
  if (status === 429) return 'Too many changes in a short time. Please wait a minute, then try again.';
  return action === 'delete' ? 'The note was not deleted. Please try again.' : 'The note was not saved. Please try again.';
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
