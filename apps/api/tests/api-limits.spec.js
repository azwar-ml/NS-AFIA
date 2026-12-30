// Runs the real AppModule, so the global guard, routes and services are the ones that ship. Only the database is fake.
process.env.NS_AFIA_IGNORE_ENV_FILES = 'true';
process.env.JWT_SECRET = 'isolated-ephemeral-test-signing-secret';
const { Test } = require('@nestjs/testing');
const { of, throwError } = require('rxjs');
const { AppModule } = require('../src/app.module');
const { PrismaService } = require('../src/integrations/prisma/prisma.service');
const { DataSourcesService } = require('../src/modules/market/data-sources.service');
const { trustedProxyHops } = require('../src/config/trusted-proxies');

const prisma = {
  $queryRaw: jest.fn().mockResolvedValue([]),
  company: { findUnique: jest.fn().mockResolvedValue(null), findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) },
  kMI30Index: { findMany: jest.fn().mockResolvedValue([]) },
};
async function start(hops) {
  const module = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(PrismaService).useValue(prisma).compile();
  const app = module.createNestApplication({ logger: false });
  app.set('trust proxy', trustedProxyHops(hops));
  await app.listen(0, '127.0.0.1');
  const base = 'http://127.0.0.1:' + app.getHttpServer().address().port;
  return { app, get: (path, forwarded) => fetch(base + path, { headers: forwarded ? { 'X-Forwarded-For': forwarded } : {} }).then(async r => { await r.text(); return r.status; }) };
}
let site;
beforeAll(async () => { site = await start('1'); });
afterAll(async () => { await site?.app.close(); });
beforeEach(() => prisma.company.findMany.mockClear());

test('page size is capped at 50', async () => {
  expect(await site.get('/stocks/all/paginated?take=5000')).toBe(200);
  expect(prisma.company.findMany.mock.calls[0][0]).toMatchObject({ skip: 0, take: 50 });
});
test.each(['take=abc', 'take=NaN', 'take=-1', 'take=0', 'take=1.5', 'take=1e9', 'take=5&take=6', 'skip=abc', 'skip=-1', 'skip=9999999999', 'search=a&search=b'])('%s is a 400', async query => {
  expect(await site.get('/stocks/all/paginated?' + query)).toBe(400);
  expect(prisma.company.findMany).not.toHaveBeenCalled();
});
test('an unknown symbol is a 404', async () => { expect(await site.get('/stocks/NOPE')).toBe(404); });

test.each(['/', '/stocks/kmi-30', '/health', '/stocks/market/macro', '/stocks/OTHER/memo'])('%s is limited per visitor', async path => {
  const visitor = '203.0.113.' + (path.length + 10);
  const statuses = [];
  for (let i = 0; i < 101; i++) statuses.push(await site.get(path, visitor));
  expect(statuses.slice(0, 100)).not.toContain(429);
  expect(statuses[100]).toBe(429);
  expect(await site.get(path, '198.51.100.7')).not.toBe(429);
});

test('a visitor cannot reset the limit by inventing extra addresses', async () => {
  const statuses = [];
  for (let i = 0; i < 101; i++) statuses.push(await site.get('/stocks/kmi-30', `10.0.0.${i}, 203.0.113.200`));
  expect(statuses[100]).toBe(429);
});

test('without a proxy the forwarded address is ignored', async () => {
  const direct = await start('0');
  try {
    const statuses = [];
    for (let i = 0; i < 101; i++) statuses.push(await direct.get('/stocks/kmi-30', `203.0.113.${i}`));
    expect(statuses[100]).toBe(429);
  } finally { await direct.app.close(); }
});
test('the proxy count must be exact', () => {
  expect(trustedProxyHops('2')).toBe(2);
  expect(trustedProxyHops('')).toBe(0);
  for (const bad of ['true', '-1', '1.5', '6']) expect(() => trustedProxyHops(bad)).toThrow('TRUST_PROXY_HOPS');
});

describe('news', () => {
  const article = { title: 'PSX', description: 'PSX', source: { name: 'Fixture' }, url: 'https://example.invalid', publishedAt: '2026-12-30T00:00:00Z' };
  let now;
  beforeEach(() => { delete process.env.NS_AFIA_IGNORE_ENV_FILES; now = 1_000_000; jest.spyOn(Date, 'now').mockImplementation(() => now); });
  afterEach(() => { process.env.NS_AFIA_IGNORE_ENV_FILES = 'true'; jest.restoreAllMocks(); });

  test('20 visitors in 15 minutes cost one NewsAPI call', async () => {
    const http = { get: jest.fn(() => of({ data: { articles: [article] } })) };
    const news = new DataSourcesService({ get: () => 'key' }, http, {});
    await Promise.all(Array.from({ length: 10 }, () => news.fetchPSXNews()));
    now += 14 * 60_000;
    for (let i = 0; i < 10; i++) expect(await news.fetchPSXNews()).toHaveLength(1);
    expect(http.get).toHaveBeenCalledTimes(1);
    now += 60_000;
    await news.fetchPSXNews();
    expect(http.get).toHaveBeenCalledTimes(2);
  });

  test('a failure is reported, not hidden, and retried after a minute', async () => {
    const http = { get: jest.fn(() => throwError(() => new Error('down'))) };
    const news = new DataSourcesService({ get: () => 'key' }, http, {});
    await expect(news.fetchPSXNews()).rejects.toMatchObject({ status: 502 });
    await expect(news.fetchPSXNews()).rejects.toMatchObject({ status: 502 });
    expect(http.get).toHaveBeenCalledTimes(1);
    now += 60_000;
    http.get.mockImplementation(() => of({ data: { articles: [article] } }));
    await expect(news.fetchPSXNews()).resolves.toHaveLength(1);
  });
});
