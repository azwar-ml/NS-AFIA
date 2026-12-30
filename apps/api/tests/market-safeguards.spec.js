const { of, throwError } = require('rxjs');
const { DataEngineService } = require('../src/modules/market/data-engine.service');
const { ShariaService, screen } = require('../src/modules/market/shariah.service');

const quote = { symbol: 'TEST', date: '2024-01-31', open: 100, high: 108, low: 99, close: 105, volume: 0 };
function historical(payload, endpoint = 'https://prices.example.invalid') {
  const tx = {
    price: { createMany: jest.fn().mockResolvedValue({ count: 1 }) },
    scraperLog: { create: jest.fn() },
  };
  const db = {
    company: { findUnique: jest.fn().mockResolvedValue({ id: 'fixture' }) },
    $transaction: jest.fn(fn => fn(tx)),
  };
  const http = { get: jest.fn().mockReturnValue(of({ data: payload })) };
  return { service: new DataEngineService(http, { get: key => key === 'PSXDATA_API_URL' ? endpoint : 'true' }, db), db, tx, http };
}

describe('historical ingestion', () => {
  test.each([
    ['fixture marker', { synthetic: true }],
    ['fixture source', { source: 'mock feed' }],
    ['wrong symbol', { symbol: 'OTHER' }],
    ['bad range', { high: 104 }],
    ['nonfinite price', { open: Infinity }],
    ['unsafe volume', { volume: -1 }],
    ['invalid date', { date: '2024-02-30' }],
  ])('rejects %s before starting a transaction', async (_label, changes) => {
    const { service, db } = historical([quote, { ...quote, ...changes }]);
    await expect(service.syncHistoricalPrices('TEST')).rejects.toMatchObject({ status: 502 });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  test('rejects duplicate trading days before persistence', async () => {
    const { service, db } = historical([quote, quote]);
    await expect(service.syncHistoricalPrices('TEST')).rejects.toMatchObject({ status: 502 });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  test('appends validated quotes without overwriting and records batch provenance', async () => {
    const { service, tx } = historical([quote]);
    await expect(service.syncHistoricalPrices('TEST')).resolves.toEqual({ fetched: 1, inserted: 1 });
    expect(tx.price.createMany).toHaveBeenCalledWith({
      skipDuplicates: true, data: [{ companyId: 'fixture', date: new Date('2024-01-31'), open: 100,
        high: 108, low: 99, close: 105, volume: 0n }],
    });
    expect(JSON.parse(tx.scraperLog.create.mock.calls[0][0].data.details).origin).toBe('https://prices.example.invalid');
  });

  test('distinguishes provider failure from an empty successful response', async () => {
    const { service, http, db } = historical([]);
    http.get.mockReturnValueOnce(throwError(() => Error('provider error')));
    await expect(service.syncHistoricalPrices('TEST')).rejects.toMatchObject({ status: 502 });
    expect(db.$transaction).not.toHaveBeenCalled();
    await expect(service.syncHistoricalPrices('TEST')).resolves.toEqual({ fetched: 0, inserted: 0 });
  });
});

// Passes all six tests. Net liquid assets per share: (1000 - 600 - 100 - 100) / 10 = 20.
const fundamentals = { businessPermitted: true, totalAssets: 1000, interestBearingDebt: 329, nonCompliantInvestments: 329,
  revenue: 1000, nonHalalIncome: 49, illiquidAssets: 600, longTermLiabilities: 100, currentLiabilities: 100, sharesOutstanding: 10 };
const price = { close: 20, date: new Date('2026-12-30') };
test.each([
  ['just inside every limit', {}, 'COMPLIANT', 5, []],
  ['zero valid numerators', { interestBearingDebt: 0, nonHalalIncome: 0, nonCompliantInvestments: 0 }, 'COMPLIANT', 5, []],
  ['illiquid assets at exactly 25%', { illiquidAssets: 250, currentLiabilities: 450 }, 'COMPLIANT', 5, []],
  ['negative net liquid assets', { currentLiabilities: 900 }, 'COMPLIANT', 5, []],
  ['business that is not permitted', { businessPermitted: false }, 'NON_COMPLIANT', 1, ['BUSINESS_ACTIVITY']],
  ['debt at exactly 33%', { interestBearingDebt: 330 }, 'NON_COMPLIANT', 3, ['DEBT_THRESHOLD']],
  ['debt at 33% that divides to 0.32999…', { totalAssets: 10, interestBearingDebt: 3.3, nonCompliantInvestments: 0, illiquidAssets: 6, longTermLiabilities: 1, currentLiabilities: 1 }, 'NON_COMPLIANT', 3, ['DEBT_THRESHOLD']],
  ['investments at exactly 33%', { nonCompliantInvestments: 330 }, 'NON_COMPLIANT', 4, ['NON_COMPLIANT_INVESTMENTS']],
  ['income at exactly 5%', { nonHalalIncome: 50 }, 'NON_COMPLIANT', 4, ['HALAL_INCOME']],
  ['illiquid assets under 25%', { illiquidAssets: 249, currentLiabilities: 451 }, 'NON_COMPLIANT', 4, ['LIQUIDITY_BUFFER']],
  ['price below net liquid assets', { currentLiabilities: 99 }, 'NON_COMPLIANT', 4, ['NET_LIQUID_ASSETS_PRICE']],
  ['every test failed', { businessPermitted: false, interestBearingDebt: 900, nonCompliantInvestments: 900, nonHalalIncome: 900, illiquidAssets: 0 }, 'NON_COMPLIANT', 1, undefined],
  ['total debt without interest-bearing debt', { interestBearingDebt: null, totalDebt: 0 }, 'INSUFFICIENT_EVIDENCE', 0, ['DEBT_ASSETS_EVIDENCE_MISSING_OR_INVALID', 'INSUFFICIENT_DATA']],
  ['a failure alongside a missing figure', { interestBearingDebt: 900, sharesOutstanding: null }, 'INSUFFICIENT_EVIDENCE', 0, undefined],
  ['zero total assets', { totalAssets: 0 }, 'INSUFFICIENT_EVIDENCE', 0, undefined],
  ['zero shares', { sharesOutstanding: 0 }, 'INSUFFICIENT_EVIDENCE', 0, undefined],
  ['negative revenue', { revenue: -1 }, 'INSUFFICIENT_EVIDENCE', 0, undefined],
  ['negative liabilities', { longTermLiabilities: -1 }, 'INSUFFICIENT_EVIDENCE', 0, undefined],
  ['invalid illiquid assets', { illiquidAssets: NaN }, 'INSUFFICIENT_EVIDENCE', 0, undefined],
  ...Object.keys(fundamentals).map(key => ['missing ' + key, { [key]: undefined }, 'INSUFFICIENT_EVIDENCE', 0, undefined]),
])('screens %s', async (_label, patch, outcome, complianceRating, failingCriteria) => {
  const result = await audit({ ...fundamentals, ...patch }, [price]);
  expect(result).toMatchObject({ outcome, complianceRating, isCompliant: outcome === 'COMPLIANT',
    methodologyVersion: 'PSX-KMI30-2026-09', methodologyDate: '2026-09', lastAuditedAt: expect.any(Date) });
  if (failingCriteria) expect(result.failingCriteria).toEqual(failingCriteria);
});
test.each([['no price', []], ['a zero price', [{ ...price, close: 0 }]]])('screens %s as insufficient evidence', async (_label, prices) => {
  expect((await audit(fundamentals, prices)).outcome).toBe('INSUFFICIENT_EVIDENCE');
});
test('screens a company without accounts as insufficient evidence', async () => {
  expect((await audit(null, [price])).outcome).toBe('INSUFFICIENT_EVIDENCE');
});
function audit(accounts, prices) {
  return new ShariaService({
    company: { findUnique: async () => ({ symbol: 'TEST', fundamentals: accounts, prices }) },
    shariaCompliance: { upsert: async args => args.create },
  }).auditCompliance('fixture');
}

test('requires explicit provider approval even if a historical URL is present', async () => {
  const service = new DataEngineService({ get: jest.fn() }, { get: key => key === 'PSXDATA_API_URL' ? 'https://prices.example.invalid' : undefined }, {});
  await expect(service.syncHistoricalPrices('TEST')).rejects.toMatchObject({ status: 503 });
});

test('results from an older method or with a missing figure never count as a pass', async () => {
  const pass = { ...screen(fundamentals, price), flaggedForReview: false };
  expect(pass.isCompliant).toBe(true);
  const rows = [
    pass,
    { ...pass, methodologyVersion: null },
    { ...pass, methodologyVersion: 'PSX-KMI30-2025-09' },
    { ...pass, businessPermitted: null },
    { ...pass, nonCompliantInvestmentRatio: null },
    { ...pass, marketPrice: null },
    { ...pass, isCompliant: false, failingCriteria: ['HALAL_INCOME'] },
  ];
  const service = new ShariaService({ shariaCompliance: { findMany: jest.fn().mockResolvedValue(rows) } });
  await expect(service.getComplianceSummary()).resolves.toMatchObject({
    total: 7, compliant: 1, insufficientEvidence: 5, nonCompliant: 1, flagged: 6,
  });
  expect((await service.getNonCompliantCompanies()).map(row => row.outcome))
    .toEqual([...Array(5).fill('INSUFFICIENT_EVIDENCE'), 'NON_COMPLIANT']);
});

test('isolated dev profile blocks a configured historical provider before HTTP', async () => {
  const { service, http } = historical([quote]);
  const previous = process.env.NS_AFIA_IGNORE_ENV_FILES;
  process.env.NS_AFIA_IGNORE_ENV_FILES = 'true';
  try {
    await expect(service.syncHistoricalPrices('TEST')).rejects.toMatchObject({ status: 503 });
    expect(http.get).not.toHaveBeenCalled();
  } finally {
    if (previous === undefined) delete process.env.NS_AFIA_IGNORE_ENV_FILES;
    else process.env.NS_AFIA_IGNORE_ENV_FILES = previous;
  }
});
