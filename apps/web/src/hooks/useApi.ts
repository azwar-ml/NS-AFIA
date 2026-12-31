'use client';

import { keepPreviousData, useInfiniteQuery, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { stocksAPI, adminAPI, adminAccountsAPI, healthAPI } from '@/lib/api';
import type {
  KMI30Company,
  StockDetails,
  MemoResult,
  CompanyPage,
  ShariaComplianceSummary,
  ShariaCompliance,
  SystemHealth,
  GeminiPingResponse,
  ScraperLog,
  APILog,
  AdminAccountChange,
  AdminAccountsQuery,
} from '@/types/api';

// ============================================================================
// Stock Hooks
// ============================================================================

export const useKMI30 = () => {
  return useQuery({
    queryKey: ['stocks', 'kmi30'],
    queryFn: async () => {
      const { data } = await stocksAPI.getKMI30();
      return data as KMI30Company[];
    },
    staleTime: 5000,
  });
};

export const useStockDetails = (symbol: string | null | undefined) => {
  return useQuery({
    queryKey: ['stocks', 'details', symbol],
    queryFn: async () => {
      if (!symbol) throw new Error('Symbol is required');
      const { data } = await stocksAPI.getStockDetails(symbol);
      return data as StockDetails;
    },
    enabled: !!symbol,
    staleTime: 10000,
  });
};

export const useStockMemo = (symbol: string | null | undefined) => {
  return useQuery({
    queryKey: ['stocks', 'memo', symbol],
    queryFn: async () => {
      if (!symbol) throw new Error('Symbol is required');
      const { data } = await stocksAPI.getMemo(symbol);
      return data as MemoResult;
    },
    enabled: !!symbol,
    staleTime: 60000, // 1 minute - AI memos update less frequently
  });
};

/** Loads page by page, because the API returns at most 50 companies per request. */
export const useAllCompanies = (search: string = '', pageSize: number = 20) => {
  return useInfiniteQuery({
    queryKey: ['stocks', 'all', pageSize, search],
    queryFn: async ({ pageParam }) => {
      const { data } = await stocksAPI.getAllCompanies(pageParam, pageSize, search);
      return data as CompanyPage;
    },
    initialPageParam: 0,
    getNextPageParam: (last) => (last.hasMore ? last.skip + last.take : undefined),
    placeholderData: keepPreviousData,
    staleTime: 10000,
  });
};

export const useMarketNews = () => useQuery({
  queryKey: ['market', 'news'],
  queryFn: async () => (await stocksAPI.getMarketNews()).data,
  staleTime: 60000,
});
export const useMacroIndicators = () => useQuery({
  queryKey: ['market', 'macro'],
  queryFn: async () => (await stocksAPI.getMacroIndicators()).data,
  staleTime: 3600000,
});

// ============================================================================
// Shariah Compliance Hooks
// ============================================================================

export const useShariaStatus = () => {
  return useQuery({
    queryKey: ['shariah', 'status'],
    queryFn: async () => {
      const { data } = await stocksAPI.getShariaStatus();
      return data as ShariaComplianceSummary;
    },
    staleTime: 30000, // 30 seconds
  });
};

export const useNonCompliantStocks = () => {
  return useQuery({
    queryKey: ['shariah', 'non-compliant'],
    queryFn: async () => {
      const { data } = await stocksAPI.getNonCompliant();
      return data as ShariaCompliance[];
    },
    staleTime: 30000,
  });
};

// ============================================================================
// System Health Hooks
// ============================================================================

export const useSystemHealth = () => {
  return useQuery({
    queryKey: ['system', 'health'],
    queryFn: async () => {
      const { data } = await healthAPI.getHealth();
      return data as SystemHealth;
    },
    staleTime: 10000,
    refetchInterval: 30000, // Refetch every 30 seconds
  });
};

export const useGeminiPing = (enabled = false) => {
  return useQuery({
    queryKey: ['system', 'gemini-ping'],
    queryFn: async () => {
      const { data } = await healthAPI.pingGemini();
      return data as GeminiPingResponse;
    },
    enabled,
    staleTime: 60000,
  });
};

// ============================================================================
// Admin Hooks
// ============================================================================

export const useScraperLogs = (enabled = false) => {
  return useQuery({
    queryKey: ['admin', 'logs', 'scraper'],
    queryFn: async () => {
      const { data } = await adminAPI.getScraperLogs();
      return data as ScraperLog[];
    },
    enabled,
    staleTime: 30000,
  });
};

export const useLatencyLogs = (enabled = false) => {
  return useQuery({
    queryKey: ['admin', 'logs', 'latency'],
    queryFn: async () => {
      const { data } = await adminAPI.getLatencyLogs();
      return data as APILog[];
    },
    enabled,
    staleTime: 30000,
  });
};

// ============================================================================
// Admin: people and contact messages
// ============================================================================

/** One page of people. The previous page stays on screen while the next one loads. */
export const useAdminAccounts = (query: AdminAccountsQuery, enabled = true) => {
  return useQuery({
    queryKey: ['admin', 'accounts', query.search ?? '', query.plan ?? '', query.role ?? '', query.page ?? 1, query.pageSize ?? 20],
    queryFn: async () => (await adminAccountsAPI.list(query)).data,
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 15000,
    retry: false,
  });
};

/** The record of plan and role changes, newest first. Admins may read it; nobody can edit it. */
export const useAdminChanges = (page: number, pageSize = 20) => {
  return useQuery({
    queryKey: ['admin', 'changes', page, pageSize],
    queryFn: async () => (await adminAccountsAPI.changes(page, pageSize)).data,
    placeholderData: keepPreviousData,
    staleTime: 15000,
    retry: false,
  });
};

/** Changes a person's plan or role. Only a super admin may; the API refuses everyone else. */
export const useUpdateAdminAccount = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, change }: { id: string; change: AdminAccountChange }) =>
      (await adminAccountsAPI.update(id, change)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'accounts'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'changes'] });
    },
  });
};

export const useAdminInquiries = () => {
  return useQuery({
    queryKey: ['admin', 'inquiries'],
    queryFn: async () => (await adminAccountsAPI.inquiries()).data,
    staleTime: 30000,
    retry: false,
  });
};

// ============================================================================
// Admin Mutations
// ============================================================================

export const useSyncLivePrices = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async () => {
      const { data } = await adminAPI.syncLivePrices();
      return data;
    },
    onSuccess: () => {
      // Invalidate KMI-30 data after sync
      queryClient.invalidateQueries({ queryKey: ['stocks', 'kmi30'] });
    },
  });
};

export const useSyncHistorical = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (symbols?: string[]) => {
      const { data } = await adminAPI.syncHistorical(symbols);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stocks'] });
    },
  });
};

export const useSyncPSXHeader = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async () => {
      const { data } = await adminAPI.syncPSXHeader();
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stocks'] });
    },
  });
};

export const useAuditShariah = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async () => {
      const { data } = await adminAPI.auditShariah();
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['shariah'] });
    },
  });
};
