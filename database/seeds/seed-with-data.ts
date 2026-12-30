import { PrismaClient } from '../../apps/api/src/integrations/prisma/prisma-client';
import { KMI30_AS_OF, KMI30_COMPANIES, PLACEHOLDER_WEIGHT } from './kmi30';

// Demonstration data may only be written to a separately named disposable database.
const fixtureTarget = new URL(process.env.DATABASE_URL ?? 'postgresql://invalid/unknown');
if (process.env.NODE_ENV !== 'development' ||
    !['postgres:', 'postgresql:'].includes(fixtureTarget.protocol) ||
    !['127.0.0.1', 'localhost', '[::1]'].includes(fixtureTarget.hostname) ||
    fixtureTarget.pathname !== '/ns_afia_fixtures' ||
    [...fixtureTarget.searchParams.entries()].some(([key, value]) => key !== 'schema' || value !== 'public')) {
  throw new Error('The replacing seed requires a separate loopback ns_afia_fixtures database in development.');
}

const prisma = new PrismaClient();

// Every price and account figure below is invented for testing. Only the company names and symbols are real,
// so nothing written here may be shown as market data or company results.
const SYNTHETIC_SOURCE = 'synthetic fixture';
const DAYS = 30;
const LAST_DAY = Date.UTC(2026, 4, 18);

async function seedFixtures() {
  await prisma.price.deleteMany({});
  await prisma.companyFundamental.deleteMany({});
  await prisma.shariaCompliance.deleteMany({});
  await prisma.kMI30Index.deleteMany({});
  await prisma.company.deleteMany({});

  for (const [index, member] of KMI30_COMPANIES.entries()) {
    // Round, evenly spaced numbers, so that nobody mistakes them for quotes. The same on every run.
    const base = 100 + index * 10;
    const totalAssets = (index + 1) * 10_000_000_000;
    await prisma.company.create({
      data: {
        ...member,
        shortName: member.symbol,
        kmi30Index: { create: { ranking: index + 1, weight: PLACEHOLDER_WEIGHT } },
        prices: {
          create: Array.from({ length: DAYS }, (_, day) => {
            const close = base + (day % 5);
            return {
              date: new Date(LAST_DAY - day * 86_400_000),
              open: base, high: base + 6, low: base - 2, close,
              volume: BigInt(100_000 + day * 1_000),
            };
          }),
        },
        // The first five companies have complete screening inputs. The rest stay incomplete on purpose,
        // so the "insufficient evidence" state is always on screen too.
        fundamentals: {
          create: {
            dataSource: SYNTHETIC_SOURCE,
            lastUpdated: new Date(LAST_DAY),
            totalAssets,
            totalDebt: totalAssets * 0.3,
            revenue: totalAssets * 0.5,
            netIncome: totalAssets * 0.05,
            fcf: totalAssets * 0.04,
            peRatio: 10,
            roe: 0.1,
            ...(index < 5 && {
              businessPermitted: true,
              interestBearingDebt: totalAssets * (index === 4 ? 0.4 : 0.2), // the fifth fails the debt test
              nonCompliantInvestments: totalAssets * 0.1,
              nonHalalIncome: totalAssets * 0.01,
              illiquidAssets: totalAssets * 0.6,
              longTermLiabilities: totalAssets * 0.1,
              currentLiabilities: totalAssets * 0.1,
              sharesOutstanding: 1_000_000_000,
            }),
          },
        },
      },
    });
  }
  console.log(`Seeded ${KMI30_COMPANIES.length} companies (KMI-30 list of ${KMI30_AS_OF}) with synthetic prices and accounts.`);
  console.log('Shariah results are not seeded. Run the screening audit to calculate them.');
}

seedFixtures()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
