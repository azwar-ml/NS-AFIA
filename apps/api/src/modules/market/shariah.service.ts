import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../integrations/prisma/prisma.service';

/**
 * The six tests in section 2.1 of the PSX KMI-30 brochure, "Updated on September 2026":
 * https://www.psx.com.pk/psx/themes/psx/uploads/brochure-kmi-30-index-September-2026.pdf
 * A company must pass all six. Change the version whenever a test or a limit changes: results
 * stored under any other version count as INSUFFICIENT_EVIDENCE until the audit runs again.
 */
export const SHARIAH_METHODOLOGY = { version: 'PSX-KMI30-2026-09', date: '2026-09' };

const DEBT_ASSETS_THRESHOLD = 0.33; // must be under
const INVESTMENTS_THRESHOLD = 0.33; // must be under
const NON_HALAL_INCOME_THRESHOLD = 0.05; // must be under
const ILLIQUID_ASSETS_THRESHOLD = 0.25; // must be at least

// 3.3 / 10 is a hair below 0.33 in floating point. Such a ratio is at the limit, not under it.
const ROUNDING = 1e-9;
const under = (ratio: number | null, limit: number) => (ratio === null ? null : ratio < limit - ROUNDING);
const atLeast = (value: number | null, limit: number | null) =>
  value === null || limit === null ? null : value >= limit - ROUNDING;

type Amount = number | null | undefined;
const known = (value: Amount): value is number => typeof value === 'number' && Number.isFinite(value);

function screeningRatio(a: Amount, b: Amount): number | null {
  if (!known(a) || !known(b) || a < 0 || b <= 0) return null;
  const result = a / b;
  return Number.isFinite(result) ? result : null;
}

type ScreeningInputs = {
  businessPermitted?: boolean | null;
  totalAssets?: Amount;
  interestBearingDebt?: Amount;
  nonCompliantInvestments?: Amount;
  nonHalalIncome?: Amount;
  revenue?: Amount;
  illiquidAssets?: Amount;
  longTermLiabilities?: Amount;
  currentLiabilities?: Amount;
  sharesOutstanding?: Amount;
};

/** (Total assets - illiquid assets - long-term liabilities - current liabilities) / shares. Can be negative. */
function netLiquidAssetsPerShare(inputs: ScreeningInputs): number | null {
  const { totalAssets, illiquidAssets, longTermLiabilities, currentLiabilities, sharesOutstanding } = inputs;
  if (!known(totalAssets) || !known(illiquidAssets) || !known(longTermLiabilities) || !known(currentLiabilities) ||
      !known(sharesOutstanding) || totalAssets <= 0 || illiquidAssets < 0 || longTermLiabilities < 0 ||
      currentLiabilities < 0 || sharesOutstanding <= 0) return null;
  return (totalAssets - illiquidAssets - longTermLiabilities - currentLiabilities) / sharesOutstanding;
}

/** Pure calculation: amounts in PKR, price in PKR per share. A missing or invalid input never passes. */
export function screen(inputs: ScreeningInputs | null | undefined, price: { close: number; date: Date } | null | undefined) {
  const data = inputs ?? {};
  const evidence = {
    businessPermitted: data.businessPermitted ?? null,
    debtAssetsRatio: screeningRatio(data.interestBearingDebt, data.totalAssets),
    nonCompliantInvestmentRatio: screeningRatio(data.nonCompliantInvestments, data.totalAssets),
    nonHalalIncomeRatio: screeningRatio(data.nonHalalIncome, data.revenue),
    illiquidAssetsRatio: screeningRatio(data.illiquidAssets, data.totalAssets),
    netLiquidAssetsPerShare: netLiquidAssetsPerShare(data),
    marketPrice: known(price?.close) && price.close > 0 ? price.close : null,
    marketPriceDate: price?.date ?? null,
  };
  const tests: { passed: boolean | null; failed: string; missing: string }[] = [
    { passed: evidence.businessPermitted, failed: 'BUSINESS_ACTIVITY', missing: 'BUSINESS_REVIEW_MISSING' },
    { passed: under(evidence.debtAssetsRatio, DEBT_ASSETS_THRESHOLD), failed: 'DEBT_THRESHOLD', missing: 'DEBT_ASSETS_EVIDENCE_MISSING_OR_INVALID' },
    { passed: under(evidence.nonCompliantInvestmentRatio, INVESTMENTS_THRESHOLD), failed: 'NON_COMPLIANT_INVESTMENTS', missing: 'INVESTMENTS_EVIDENCE_MISSING_OR_INVALID' },
    { passed: under(evidence.nonHalalIncomeRatio, NON_HALAL_INCOME_THRESHOLD), failed: 'HALAL_INCOME', missing: 'INCOME_EVIDENCE_MISSING_OR_INVALID' },
    { passed: atLeast(evidence.illiquidAssetsRatio, ILLIQUID_ASSETS_THRESHOLD), failed: 'LIQUIDITY_BUFFER', missing: 'ILLIQUID_ASSETS_EVIDENCE_MISSING_OR_INVALID' },
    { passed: atLeast(evidence.marketPrice, evidence.netLiquidAssetsPerShare), failed: 'NET_LIQUID_ASSETS_PRICE', missing: 'NET_LIQUID_ASSETS_EVIDENCE_MISSING_OR_INVALID' },
  ];
  const failingCriteria = tests.flatMap(({ passed, failed, missing }) => (passed ? [] : [passed === null ? missing : failed]));
  const insufficient = tests.some(({ passed }) => passed === null);
  if (insufficient) failingCriteria.push('INSUFFICIENT_DATA');

  // Stars: 0 is kept for missing evidence, so a company that fails never drops below 1.
  let complianceRating = 0;
  if (!insufficient) {
    const lost = failingCriteria.length + (failingCriteria.includes('DEBT_THRESHOLD') ? 1 : 0);
    complianceRating = evidence.businessPermitted ? Math.max(1, 5 - lost) : 1;
  }
  const margin = (ratio: number | null, limit: number) => ((limit - (ratio ?? 0)) / limit) * 100;
  return {
    ...evidence,
    isCompliant: failingCriteria.length === 0,
    complianceRating,
    // Smallest distance below a limit, in percent of that limit.
    marginOfSafety: insufficient ? null : Math.min(
      margin(evidence.debtAssetsRatio, DEBT_ASSETS_THRESHOLD),
      margin(evidence.nonCompliantInvestmentRatio, INVESTMENTS_THRESHOLD),
      margin(evidence.nonHalalIncomeRatio, NON_HALAL_INCOME_THRESHOLD),
    ),
    failingCriteria,
    methodologyVersion: SHARIAH_METHODOLOGY.version,
    methodologyDate: SHARIAH_METHODOLOGY.date,
  };
}

type ScreeningEvidence = {
  isCompliant: boolean;
  failingCriteria: string[];
  methodologyVersion: string | null;
  businessPermitted: boolean | null;
  debtAssetsRatio: number | null;
  nonCompliantInvestmentRatio: number | null;
  nonHalalIncomeRatio: number | null;
  illiquidAssetsRatio: number | null;
  netLiquidAssetsPerShare: number | null;
  marketPrice: number | null;
};

export function screeningOutcome(record: ScreeningEvidence | null) {
  if (!record || record.methodologyVersion !== SHARIAH_METHODOLOGY.version ||
      record.failingCriteria.includes('INSUFFICIENT_DATA') || typeof record.businessPermitted !== 'boolean' ||
      [record.debtAssetsRatio, record.nonCompliantInvestmentRatio, record.nonHalalIncomeRatio, record.illiquidAssetsRatio]
        .some(ratio => !known(ratio) || ratio < 0) ||
      !known(record.netLiquidAssetsPerShare) || !known(record.marketPrice)) return 'INSUFFICIENT_EVIDENCE';
  return record.isCompliant ? 'COMPLIANT' : 'NON_COMPLIANT';
}

@Injectable()
export class ShariaService {
  private logger = new Logger('ShariaService');

  constructor(private prisma: PrismaService) {}

  /** Runs the six tests for one company and stores the result with the method version. */
  async auditCompliance(companyId: string): Promise<any> {
    try {
      const company = await this.prisma.company.findUnique({
        where: { id: companyId },
        include: { fundamentals: true, prices: { orderBy: { date: 'desc' }, take: 1 } },
      });
      if (!company) throw new Error(`Company not found: ${companyId}`);

      const result = screen(company.fundamentals, company.prices[0]);
      const record = { ...result, flaggedForReview: !result.isCompliant, lastAuditedAt: new Date() };
      const compliance = await this.prisma.shariaCompliance.upsert({
        where: { companyId },
        update: record,
        create: { companyId, ...record },
      });
      const outcome = screeningOutcome(compliance);
      this.logger.log(`Shariah screen for ${company.symbol}: ${outcome}`);
      return { ...compliance, outcome };
    } catch (error) {
      this.logger.error('Shariah audit failed', error);
      throw error;
    }
  }

  /**
   * Batch audit all KMI-30 companies
   */
  async auditAllKMI30(): Promise<void> {
    try {
      this.logger.log('🕌 Running batch Shariah audit for all KMI-30 companies...');

      const companies = await this.prisma.kMI30Index.findMany({
        include: { company: true },
        orderBy: { ranking: 'asc' },
      });

      let compliantCount = 0;
      let nonCompliantCount = 0;

      for (const index of companies) {
        try {
          const compliance = await this.auditCompliance(index.company.id);
          if (compliance.isCompliant) {
            compliantCount++;
          } else {
            nonCompliantCount++;
          }
        } catch (error) {
          this.logger.error(`Failed to audit ${index.company.symbol}`, error);
        }
      }

      this.logger.log(
        `✓ Batch audit complete: ${compliantCount} compliant, ${nonCompliantCount} non-compliant`,
      );
    } catch (error) {
      this.logger.error('Batch audit failed', error);
      throw error;
    }
  }

  /**
   * Get companies that failed Shariah compliance
   */
  async getNonCompliantCompanies(): Promise<any[]> {
    try {
      const records = await this.prisma.shariaCompliance.findMany({
        include: {
          company: true,
        },
        orderBy: { complianceRating: 'asc' },
      });

      return records
        .map(record => ({ ...record, outcome: screeningOutcome(record) }))
        .filter(({ outcome }) => outcome !== 'COMPLIANT');
    } catch (error) {
      this.logger.error('Failed to fetch non-compliant companies', error);
      throw error;
    }
  }

  /**
   * Flag alert if company breaches Shariah threshold
   */
  async checkAndFlagThresholdBreach(symbol: string): Promise<boolean> {
    try {
      const company = await this.prisma.company.findUnique({
        where: { symbol },
        include: { shariah: true },
      });

      if (!company || !company.shariah) {
        return false;
      }

      const breached = under(company.shariah.debtAssetsRatio, DEBT_ASSETS_THRESHOLD) === false;

      if (breached) {
        this.logger.warn(`🔴 THRESHOLD BREACH: ${symbol} Debt/Assets = ${company.shariah.debtAssetsRatio}`);
      }

      return breached;
    } catch (error) {
      this.logger.error(`Failed to check threshold for ${symbol}`, error);
      return false;
    }
  }

  /**
   * Get compliance summary for UI dashboard
   */
  async getComplianceSummary(): Promise<any> {
    try {
      const records = await this.prisma.shariaCompliance.findMany();
      const outcomes = records.map(screeningOutcome);
      const total = records.length;
      const compliant = outcomes.filter(outcome => outcome === 'COMPLIANT').length;
      const insufficientEvidence = outcomes.filter(outcome => outcome === 'INSUFFICIENT_EVIDENCE').length;
      const flagged = records.filter((record, index) =>
        record.flaggedForReview || outcomes[index] !== 'COMPLIANT',
      ).length;
      return {
        total,
        compliant,
        nonCompliant: total - compliant - insufficientEvidence,
        insufficientEvidence,
        flagged,
        complianceRate: total > 0 ? Number((compliant / total * 100).toFixed(2)) : 0,
      };
    } catch (error) {
      this.logger.error('Failed to get compliance summary', error);
      throw error;
    }
  }
}
