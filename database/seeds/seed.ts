// Seeds the KMI-30 member list: company names, symbols and sectors only. No prices, ratios or results.

import { PrismaClient } from '../../apps/api/src/integrations/prisma/prisma-client';
import { KMI30_AS_OF, KMI30_COMPANIES, KMI30_SOURCE, PLACEHOLDER_WEIGHT } from './kmi30';

const prisma = new PrismaClient();

// Companies earlier versions of this seed stored under the wrong name. They are not KMI-30 members.
const CORRECTED_NAMES: Record<string, string> = {
  UNITY: 'Unity Foods Limited',
  TRG: 'TRG Pakistan Limited',
  HBL: 'Habib Bank Limited',
};
// Symbols earlier versions made up or attached to the wrong company.
const WRONG_SYMBOLS = ['PSEL', 'SBL', 'SNGPL'];

async function main() {
  const symbols = KMI30_COMPANIES.map(({ symbol }) => symbol);
  await prisma.$transaction(async tx => {
    // Membership is replaced as a whole: a ranking may only be used once, and former members must leave.
    await tx.kMI30Index.deleteMany();
    for (const [index, { symbol, name, sector }] of KMI30_COMPANIES.entries()) {
      const company = await tx.company.upsert({
        where: { symbol },
        update: { name, sector },
        create: { symbol, name, sector, shortName: symbol },
      });
      // The order is alphabetical, not by size.
      await tx.kMI30Index.create({ data: { companyId: company.id, ranking: index + 1, weight: PLACEHOLDER_WEIGHT } });
    }
    for (const [symbol, name] of Object.entries(CORRECTED_NAMES)) {
      await tx.company.updateMany({ where: { symbol }, data: { name } });
    }
  }, { timeout: 30_000 });
  console.log(`Seeded ${symbols.length} KMI-30 members as of ${KMI30_AS_OF} (${KMI30_SOURCE}).`);

  const wrong = await prisma.company.findMany({ where: { symbol: { in: WRONG_SYMBOLS } }, select: { symbol: true, name: true } });
  if (wrong.length) {
    // Deleting a company also deletes its prices and results, so that is left to a person.
    console.warn(`Still stored under a wrong symbol, remove after review: ${wrong.map(({ symbol, name }) => `${symbol} (${name})`).join(', ')}`);
  }
  console.log('Reference seed complete. Administrator accounts use scripts/dev-admin.ps1.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
