-- Additive: adds nullable columns and drops one text default. No existing row is changed or removed.

-- AlterTable
ALTER TABLE "CompanyFundamental" ADD COLUMN     "businessPermitted" BOOLEAN,
ADD COLUMN     "currentLiabilities" DOUBLE PRECISION,
ADD COLUMN     "interestBearingDebt" DOUBLE PRECISION,
ADD COLUMN     "longTermLiabilities" DOUBLE PRECISION,
ADD COLUMN     "nonCompliantInvestments" DOUBLE PRECISION,
ADD COLUMN     "sharesOutstanding" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "ShariaCompliance" ADD COLUMN     "businessPermitted" BOOLEAN,
ADD COLUMN     "marketPrice" DOUBLE PRECISION,
ADD COLUMN     "marketPriceDate" TIMESTAMP(3),
ADD COLUMN     "methodologyDate" TEXT,
ADD COLUMN     "methodologyVersion" TEXT,
ADD COLUMN     "netLiquidAssetsPerShare" DOUBLE PRECISION,
ADD COLUMN     "nonCompliantInvestmentRatio" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "AIMemo" ADD COLUMN     "nextChecks" TEXT,
ADD COLUMN     "promptVersion" TEXT,
ADD COLUMN     "supportingEvidence" TEXT,
ADD COLUMN     "weakeningEvidence" TEXT,
ALTER COLUMN "generatedBy" DROP DEFAULT;
