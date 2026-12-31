import axios, { AxiosInstance, AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { SIGNED_IN_KEY } from '@/lib/signed-in-key';
import type { AdminAccount, AdminAccountChange, AdminAccountsPage, AdminAccountsQuery, AdminChangesPage, ContactInquiry } from '@/types/api';

// Same address as the site: next.config.js forwards /api to API_ORIGIN, so the sign-in cookie always applies.
export const BASE_API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

/** One Axios instance. The sign-in cookie travels with every request; nothing is read from localStorage. */
const api: AxiosInstance = axios.create({
  baseURL: BASE_API_URL,
  timeout: 30000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

/** Sign-in steps answer 401 for a wrong password or code. A new access token would not change that. */
const NO_REFRESH = ['/auth/login', '/auth/register', '/auth/challenge/', '/auth/refresh', '/auth/logout'];
type Retried = InternalAxiosRequestConfig & { retried?: boolean };

let refreshing: Promise<boolean> | null = null;
/**
 * Asks once for a new access token. The 15 minute token is replaced with the help of the 30 day refresh cookie.
 * Requests that fail together share one call, so the refresh cookie is never used twice from the same tab.
 */
function refreshAccess(): Promise<boolean> {
  refreshing ??= api.post('/auth/refresh').then(() => true, () => false).finally(() => { refreshing = null; });
  return refreshing;
}

api.interceptors.response.use(undefined, async (error: AxiosError) => {
  const request = error.config as Retried | undefined;
  const url = request?.url ?? '';
  if (typeof window === 'undefined' || error.response?.status !== 401 || !request) return Promise.reject(error);
  if (NO_REFRESH.some(path => url.startsWith(path))) return Promise.reject(error);
  // A visitor who never signed in has nothing to refresh: do not ask the API a second time.
  const mayHaveSession = url !== '/auth/session' || localStorage.getItem(SIGNED_IN_KEY) === '1';
  if (!request.retried && mayHaveSession && await refreshAccess()) {
    request.retried = true;
    return api.request(request);
  }
  if (!url.startsWith('/auth/')) window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  return Promise.reject(error);
});

export const SESSION_EXPIRED_EVENT = 'ns-afia:session-expired';

export default api;

/**
 * Type-safe API methods
 */
export interface ApiResponse<T = any> {
  data: T;
  status: number;
  message?: string;
}

export interface ApiErrorResponse {
  statusCode: number;
  message: string;
  error: string;
}

// Stock endpoints
export const stocksAPI = {
  getKMI30: () => api.get('/stocks/kmi-30'),
  getStockDetails: (symbol: string) => api.get(`/stocks/${symbol}`),
  getMemo: (symbol: string) => api.get(`/stocks/${symbol}/memo`),
  getAllCompanies: (skip: number = 0, take: number = 20, search: string = '') =>
    api.get('/stocks/all/paginated', { params: { skip, take, search } }),
  getMarketNews: () => api.get('/stocks/market/news'),
  getMacroIndicators: () => api.get('/stocks/market/macro'),
  getShariaStatus: () => api.get('/stocks/shariah/summary'),
  getNonCompliant: () => api.get('/stocks/shariah/non-compliant'),
};

// Admin endpoints
export const adminAPI = {
  syncLivePrices: () => api.post('/stocks/sync/live'),
  syncHistorical: (symbols?: string[]) => api.post('/stocks/sync/historical', { symbols }),
  syncPSXHeader: () => api.post('/stocks/sync/psx-header'),
  auditShariah: () => api.post('/stocks/audit/shariah'),
  getScraperLogs: () => api.get('/stocks/admin/logs/scraper'),
  getLatencyLogs: () => api.get('/stocks/admin/logs/latency'),
};

// Administration: people and contact messages. The API checks the role on every call.
export const adminAccountsAPI = {
  list: (query: AdminAccountsQuery = {}) => {
    const params: Record<string, string | number> = {};
    if (query.search) params.search = query.search;
    if (query.plan) params.plan = query.plan;
    if (query.role) params.role = query.role;
    params.page = query.page ?? 1;
    params.pageSize = query.pageSize ?? 20;
    return api.get<AdminAccountsPage>('/admin/accounts', { params });
  },
  update: (id: string, change: AdminAccountChange) =>
    api.patch<AdminAccount>(`/admin/accounts/${encodeURIComponent(id)}`, change),
  inquiries: () => api.get<ContactInquiry[]>('/admin/inquiries'),
  changes: (page = 1, pageSize = 20) => api.get<AdminChangesPage>('/admin/changes', { params: { page, pageSize } }),
};

// Health endpoints
export const healthAPI = {
  getHealth: () => api.get('/health'),
  pingGemini: () => api.get('/health/gemini-ping'),
};

/** The message the API sent with a refusal, or the fallback when there is none. */
export function apiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const message = (error.response?.data as { message?: string | string[] } | undefined)?.message;
    if (Array.isArray(message) && message.length) return message.join(' ');
    if (typeof message === 'string' && message.trim()) return message;
  }
  return fallback;
}

/** The HTTP status of a failed request, or null when the API could not be reached. */
export function apiErrorStatus(error: unknown): number | null {
  return axios.isAxiosError(error) ? error.response?.status ?? null : null;
}
