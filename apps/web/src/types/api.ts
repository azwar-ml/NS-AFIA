/**
 * Type definitions for NS-AFIA API responses
 */

// ============================================================================
// Stock Data
// ============================================================================

export interface Company {
  id: string;
  symbol: string;
  name: string;
  sector: string;
  shortName?: string;
}

export interface Price {
  id: string;
  companyId: string;
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface KMI30Company {
  ranking: number;
  symbol: string;
  name: string;
  sector: string;
  weight: number;
  price?: number;
  quoteDate?: string | null;
  volume?: number;
  change: number;
  shariaStatus: string;
  rating: number;
}

export interface StockDetails {
  symbol: string;
  name: string;
  sector: string;
  ranking?: number;
  weight?: number;
  fundamentals: Fundamentals | null;
  shariah: ShariaComplianceStatus;
  priceHistory: Price[];
}

export interface CompanyPage {
  data: KMI30Company[];
  total: number;
  skip: number;
  take: number;
  hasMore: boolean;
}

// ============================================================================
// Financial Data
// ============================================================================

export interface Fundamentals {
  totalAssets?: number;
  totalDebt?: number;
  debtToAssets?: number;
  revenue?: number;
  netIncome?: number;
  operatingCashFlow?: number;
  marketCap?: number;
  peRatio?: number;
  pbRatio?: number;
  nonHalalIncome?: number;
  illiquidAssets?: number;
  roe?: number;
  roa?: number;
  fcf?: number;
  moatStrength?: string;
}

export interface DCFAnalysis {
  id: string;
  fundamentalId: string;
  forecastYears: number;
  terminalGrowthRate: number;
  wacc: number;
  terminalValue?: number;
  pvTerminalValue?: number;
  sumPVCashFlows?: number;
  enterpriseValue?: number;
  intrinsicValue?: number;
  fairValue?: number;
  downside?: number;
  upside?: number;
  marginOfSafety?: number;
  currentPrice?: number;
}

// ============================================================================
// AI Memo
// ============================================================================

export interface AIMemo {
  status: 'AVAILABLE';
  id: string;
  symbol: string;
  companyId: string;
  executiveSummary: string;
  supportingEvidence: string;
  weakeningEvidence: string;
  nextChecks: string;
  riskFactors: string;
  valuationSummary: string;
  generatedBy: string;
  generatedAt: string;
  expiresAt?: string;
}

export interface MemoUnavailable {
  status: 'UNAVAILABLE';
  symbol: string;
  reason: 'INSUFFICIENT_EVIDENCE' | 'NOT_CONFIGURED' | 'PROVIDER_FAILED' | 'OUTPUT_REJECTED';
}

export type MemoResult = AIMemo | MemoUnavailable;

// ============================================================================
// Shariah Compliance
// ============================================================================

export type ScreeningOutcome = 'COMPLIANT' | 'NON_COMPLIANT' | 'INSUFFICIENT_EVIDENCE';

export interface ShariaComplianceStatus {
  isCompliant: boolean;
  rating: number;
  debtRatio?: number;
  halalIncome?: number;
  status: ScreeningOutcome;
  methodologyVersion?: string | null;
  screenedAt?: string | null;
}

export interface ShariaCompliance {
  id: string;
  companyId: string;
  outcome?: 'NON_COMPLIANT' | 'INSUFFICIENT_EVIDENCE';
  businessPermitted?: boolean | null;
  debtAssetsRatio?: number | null;
  nonCompliantInvestmentRatio?: number | null;
  nonHalalIncomeRatio?: number | null;
  illiquidAssetsRatio?: number | null;
  netLiquidAssetsPerShare?: number | null;
  marketPrice?: number | null;
  marketPriceDate?: string | null;
  methodologyVersion?: string | null;
  methodologyDate?: string | null;
  isCompliant: boolean;
  complianceRating: number;
  marginOfSafety?: number;
  failingCriteria: string[];
  flaggedForReview: boolean;
  lastAuditedAt?: string;
}

export interface ShariaComplianceSummary {
  total: number;
  compliant: number;
  nonCompliant: number;
  flagged: number;
  insufficientEvidence: number;
  complianceRate: number;
}

// ============================================================================
// System Health
// ============================================================================

export interface SystemHealth {
  status: 'HEALTHY' | 'DEGRADED' | 'UNHEALTHY';
  timestamp: string;
  database: 'CONNECTED' | 'DISCONNECTED';
  gemini: {
    status: 'ONLINE' | 'OFFLINE' | 'DEGRADED' | 'NOT_CHECKED';
    latency?: number;
    message?: string;
  };
  services: {
    dataEngine: string;
    intelligence: string;
    shariah: string;
  };
}

export interface GeminiPingResponse {
  status: 'ONLINE' | 'OFFLINE' | 'DEGRADED' | 'NOT_CHECKED';
  latency?: number;
  message: string;
}

// ============================================================================
// Admin/Logging
// ============================================================================

export interface ScraperLog {
  id: string;
  source: 'psx-api' | 'psxdata' | 'psx-dps';
  status: 'SUCCESS' | 'FAILED' | 'PARTIAL';
  recordsFetched: number;
  startTime: string;
  endTime?: string;
  duration?: number;
  error?: string;
}

export interface APILog {
  id: string;
  userId?: string;
  endpoint: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  statusCode: number;
  latency: number;
  timestamp: string;
}

// ============================================================================
// User & Auth
// ============================================================================

export interface User {
  id: string;
  email: string;
  name?: string;
  role: 'USER' | 'ADMIN' | 'SUPERADMIN';
  tier: 'FREE' | 'PRO' | 'INSTITUTIONAL';
}

export interface AuthResponse {
  access_token: string;
  expires_in: number;
  user: User;
}

// ============================================================================
// Administration
// ============================================================================

/** One row of GET /api/admin/accounts. */
export interface AdminAccount {
  id: string;
  name: string | null;
  email: string;
  role: User['role'];
  tier: User['tier'];
  createdAt: string;
  emailVerifiedAt: string | null;
  googleConnected: boolean;
  /** When the paid plan ends or ended. Null or missing when it has no end date. */
  planEndsAt?: string | null;
}

export interface AdminAccountsQuery {
  search?: string;
  plan?: User['tier'] | '';
  role?: User['role'] | '';
  page?: number;
  pageSize?: number;
}

/** GET /api/admin/accounts answers one page of people plus the total that match. */
export interface AdminAccountsPage {
  items: AdminAccount[];
  total: number;
  page: number;
  pageSize: number;
}

/** One row of GET /api/admin/changes: a plan or role change that a super admin made. */
export interface AdminChangeRecord {
  id: string;
  actorId: string;
  actorEmail: string;
  targetId: string;
  targetEmail: string;
  /** "role" or "tier". */
  field: string;
  oldValue: string;
  newValue: string;
  createdAt: string;
}

export interface AdminChangesPage {
  items: AdminChangeRecord[];
  total: number;
  page: number;
  pageSize: number;
}

/** PATCH /api/admin/accounts/:id. Super admin only; the API decides. */
export interface AdminAccountChange {
  role?: User['role'];
  tier?: User['tier'];
}

/** One row of GET /api/admin/inquiries (a message sent through the contact form). */
export interface ContactInquiry {
  id: string;
  type: string;
  name: string;
  email: string;
  organization?: string | null;
  message: string;
  createdAt?: string;
}
