// Read-only data checks. Exit 0: no errors, 1: invalid data, 2: could not check.
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../../../..');
const api = path.join(root, 'apps', 'api');

function stop(message) {
  console.log(`NOT CHECKED  ${message}`);
  process.exit(2);
}

// Same precedence as the API: process, root .env, then apps/api/.env.
for (const file of [path.join(root, '.env'), path.join(api, '.env')]) {
  if (fs.existsSync(file)) process.loadEnvFile(file);
}
let target;
try { target = new URL(process.env.DATABASE_URL); } catch { stop('DATABASE_URL is missing or malformed'); }
if (!['localhost', '127.0.0.1', '[::1]'].includes(target.hostname)) stop('the database is not on this computer');

// Thresholds come from the screening service so the two cannot drift apart.
const service = fs.readFileSync(path.join(api, 'src/modules/market/shariah.service.ts'), 'utf8');
const threshold = name => {
  const match = service.match(new RegExp(`${name}_THRESHOLD\\s*=\\s*([\\d.]+)`));
  if (!match) stop(`${name}_THRESHOLD not found in shariah.service.ts`);
  return Number(match[1]);
};
const debt = threshold('DEBT_ASSETS');
const income = threshold('NON_HALAL_INCOME');
const illiquid = threshold('ILLIQUID_ASSETS');
const investments = threshold('INVESTMENTS');
const method = service.match(/version: '([^']+)'/)?.[1];
if (!method) stop('SHARIAH_METHODOLOGY version not found in shariah.service.ts');

const from = (table, where) => `FROM "${table}" t JOIN "Company" c ON c.id = t."companyId" WHERE ${where}`;
const ratio = (a, b) => `CASE WHEN f."${a}" >= 0 AND f."${b}" > 0 THEN f."${a}" / f."${b}" END`;
const differs = (stored, a, b) => `(t."${stored}" IS NULL) <> ((${ratio(a, b)}) IS NULL) OR abs(t."${stored}" - (${ratio(a, b)})) > 0.0001`;
const current = `(t."methodologyVersion" IS NOT DISTINCT FROM '${method}')`;
const bad = column => `t."${column}" IN ('NaN', 'Infinity', '-Infinity')`;

// [level, description, SQL tail]; each tail selects offending rows with the company as c.
const checks = [
  ['ERROR', 'Price: open/high/low/close not a positive number', from('Price', ['open', 'high', 'low', 'close'].map(k => `t."${k}" <= 0 OR ${bad(k)}`).join(' OR '))],
  ['ERROR', 'Price: low/high do not contain open and close', from('Price', 't.low > LEAST(t.open, t.close) OR t.high < GREATEST(t.open, t.close)')],
  ['ERROR', 'Price: negative volume', from('Price', 't.volume < 0')],
  ['ERROR', 'Price: date in the future', from('Price', `t.date > (now() AT TIME ZONE 'UTC')`)],
  ['WARN', 'Price: more than one row on the same day', `FROM (SELECT "companyId", date::date FROM "Price" GROUP BY 1, 2 HAVING count(*) > 1) t JOIN "Company" c ON c.id = t."companyId"`],
  ['WARN', 'Price: weekend date (PSX is closed)', from('Price', 'extract(isodow FROM t.date) > 5')],
  ['ERROR', 'Company: blank symbol, name or sector', `FROM "Company" c WHERE trim(c.symbol) = '' OR trim(c.name) = '' OR trim(c.sector) = ''`],
  ['ERROR', 'Company: latest price or volume is invalid', `FROM "Company" c WHERE c."latestPrice" <= 0 OR c."latestPrice" = 'NaN' OR c."latestVolume" < 0`],
  ['WARN', 'Company: latest price older than 7 days or undated', `FROM "Company" c WHERE c."latestPrice" IS NOT NULL AND (c."lastFetchedAt" IS NULL OR c."lastFetchedAt" < (now() AT TIME ZONE 'UTC') - interval '7 days')`],
  ['WARN', 'Company: latest price missing', `FROM "Company" c WHERE c."latestPrice" IS NULL`],
  ['ERROR', 'KMI-30: weight outside 0-100', from('KMI30Index', `t.weight <= 0 OR t.weight > 100 OR ${bad('weight')}`)],
  ['WARN', 'KMI-30: member has no price history', from('KMI30Index', 'NOT EXISTS (SELECT 1 FROM "Price" p WHERE p."companyId" = c.id)')],
  ['ERROR', 'Fundamentals: negative assets, debt, investments, revenue, market cap, income, liabilities or shares', from('CompanyFundamental', ['totalAssets', 'totalDebt', 'interestBearingDebt', 'nonCompliantInvestments', 'revenue', 'marketCap', 'nonHalalIncome', 'illiquidAssets', 'longTermLiabilities', 'currentLiabilities', 'sharesOutstanding'].map(k => `t."${k}" < 0`).join(' OR '))],
  ['WARN', 'Fundamentals: Shariah screening inputs missing', from('CompanyFundamental', ['businessPermitted', 'totalAssets', 'interestBearingDebt', 'nonCompliantInvestments', 'revenue', 'nonHalalIncome', 'illiquidAssets', 'longTermLiabilities', 'currentLiabilities', 'sharesOutstanding'].map(k => `t."${k}" IS NULL`).join(' OR '))],
  ['WARN', 'Fundamentals: no source or no date', from('CompanyFundamental', `coalesce(trim(t."dataSource"), '') = '' OR t."lastUpdated" IS NULL`)],
  ['WARN', 'Fundamentals: labelled as mock, fixture, synthetic or demo', from('CompanyFundamental', `t."dataSource" ~* 'mock|fixture|synthetic|demo'`)],
  ['ERROR', 'Shariah: marked compliant without evidence or outside the limits', from('ShariaCompliance', `${current} AND t."isCompliant" AND NOT coalesce(t."businessPermitted" AND t."debtAssetsRatio" >= 0 AND t."debtAssetsRatio" < ${debt} AND t."nonCompliantInvestmentRatio" >= 0 AND t."nonCompliantInvestmentRatio" < ${investments} AND t."nonHalalIncomeRatio" >= 0 AND t."nonHalalIncomeRatio" < ${income} AND t."illiquidAssetsRatio" >= ${illiquid} AND t."marketPrice" >= t."netLiquidAssetsPerShare" AND cardinality(t."failingCriteria") = 0, false)`)],
  ['WARN', 'Shariah: result from an older method (shown as insufficient evidence)', from('ShariaCompliance', `NOT ${current}`)],
  ['ERROR', 'Shariah: rating outside 0-5', from('ShariaCompliance', `${current} AND t."complianceRating" NOT BETWEEN 0 AND 5`)],
  ['ERROR', 'Shariah: stored ratios differ from the fundamentals', `FROM "ShariaCompliance" t JOIN "Company" c ON c.id = t."companyId" LEFT JOIN "CompanyFundamental" f ON f."companyId" = c.id WHERE ${current} AND (${differs('debtAssetsRatio', 'interestBearingDebt', 'totalAssets')} OR ${differs('nonCompliantInvestmentRatio', 'nonCompliantInvestments', 'totalAssets')} OR ${differs('nonHalalIncomeRatio', 'nonHalalIncome', 'revenue')} OR ${differs('illiquidAssetsRatio', 'illiquidAssets', 'totalAssets')})`],
];

(async () => {
  const { PrismaClient } = require(require.resolve('@prisma/client', { paths: [api] }));
  const db = new PrismaClient({ log: [] });
  let errors = 0;
  try {
    await db.$transaction(async tx => {
      await tx.$executeRawUnsafe('SET TRANSACTION READ ONLY');
      await tx.$executeRawUnsafe(`SET LOCAL statement_timeout = '20s'`);
      console.log(`Database: ${target.pathname.slice(1)} (local, read-only)\n`);
      const [{ ready }] = await tx.$queryRawUnsafe(`SELECT count(*)::int AS ready FROM information_schema.columns WHERE table_name = 'ShariaCompliance' AND column_name = 'methodologyVersion'`);
      if (!ready) { console.log('NOT CHECKED  this database still needs the six-test screening migration (20261230000000)'); process.exitCode = 2; return; }
      for (const table of ['Company', 'KMI30Index', 'Price', 'CompanyFundamental', 'ShariaCompliance']) {
        const [{ n }] = await tx.$queryRawUnsafe(`SELECT count(*)::int AS n FROM "${table}"`);
        console.log(`${n ? 'ROWS ' : 'EMPTY'}  ${table}: ${n}`);
      }
      const [range] = await tx.$queryRawUnsafe('SELECT min(date)::date::text AS first, max(date)::date::text AS last FROM "Price"');
      if (range.first) console.log(`Price dates: ${range.first} to ${range.last}`);
      const [index] = await tx.$queryRawUnsafe('SELECT count(*)::int AS members, coalesce(sum(weight), 0)::float AS weight FROM "KMI30Index"');
      console.log('');
      const indexOk = index.members === 30 && Math.abs(index.weight - 100) <= 1;
      console.log(`${indexOk ? 'PASS ' : 'WARN '}  KMI-30: ${index.members} members (expected 30), weights total ${index.weight.toFixed(2)}% (expected about 100%)`);
      for (const [level, name, tail] of checks) {
        const [row] = await tx.$queryRawUnsafe(`SELECT count(*)::int AS n, (array_agg(DISTINCT c.symbol))[1:5] AS symbols ${tail}`);
        if (row.n && level === 'ERROR') errors++;
        console.log(row.n ? `${level.padEnd(5)}  ${name}: ${row.n} (${row.symbols.join(', ')})` : `PASS   ${name}`);
      }
    }, { timeout: 60000, maxWait: 10000 });
  } catch (error) {
    // Driver messages can include connection details, so print only the code and class.
    console.log(`NOT CHECKED  database query failed: ${error.errorCode || error.code || error.name}${error.meta?.code ? ` (PostgreSQL ${error.meta.code})` : ''}`);
    process.exitCode = 2;
    return;
  } finally {
    await db.$disconnect();
  }
  if (process.exitCode === 2) return;
  console.log(`\n${errors} failed data check(s). Consistency only: this does not prove prices match the real market.`);
  process.exitCode = errors ? 1 : 0;
})();
