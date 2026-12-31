// Health answers, the API security headers, the listening port and a clean stop. Mocks only: no database, no network.
const { Test } = require('@nestjs/testing');
const { HealthModule } = require('../src/modules/health/health.module');
const { HealthService } = require('../src/modules/health/health.service');
const { JwtAuthGuard } = require('../src/modules/auth/jwt-auth.guard');
const { PrismaService } = require('../src/integrations/prisma/prisma.service');
const { apiSecurityHeaders } = require('../src/config/security-headers');
const { listenPort } = require('../src/config/listen-port');

const prisma = {
  $queryRaw: jest.fn().mockResolvedValue([{ value: 1 }]),
  $disconnect: jest.fn().mockResolvedValue(undefined),
};
// A failure message that looks like the real thing, to prove that none of it reaches a health answer.
const databaseError = new Error('connect ECONNREFUSED postgresql://fixture_user:fixture_password@db.internal.invalid:5432/fixture');

async function start(production = false) {
  const module = await Test.createTestingModule({ imports: [HealthModule] })
    .overrideProvider(PrismaService).useValue(prisma)
    .overrideGuard(JwtAuthGuard).useValue({ canActivate: () => false })
    .compile();
  const app = module.createNestApplication({ logger: false });
  app.use(apiSecurityHeaders(production));
  await app.listen(0, '127.0.0.1');
  return { app, base: 'http://127.0.0.1:' + app.getHttpServer().address().port };
}
async function get(base, path) {
  const response = await fetch(base + path);
  const text = await response.text();
  return { status: response.status, text, body: JSON.parse(text), headers: response.headers };
}

let site;
beforeAll(async () => { site = await start(); });
afterAll(async () => { await site?.app.close(); });
beforeEach(() => { prisma.$queryRaw.mockClear(); prisma.$disconnect.mockClear(); });

test('/health/live answers 200 and never touches the database', async () => {
  prisma.$queryRaw.mockRejectedValue(databaseError);
  try {
    const live = await get(site.base, '/health/live');
    expect(live.status).toBe(200);
    expect(live.body).toEqual({ status: 'LIVE' });
    expect(live.headers.get('cache-control')).toBe('no-store');
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  } finally { prisma.$queryRaw.mockResolvedValue([{ value: 1 }]); }
});

test('/health/ready answers 200 after one database query', async () => {
  const ready = await get(site.base, '/health/ready');
  expect(ready.status).toBe(200);
  expect(ready.body).toEqual({ status: 'READY', database: 'CONNECTED' });
  expect(ready.headers.get('cache-control')).toBe('no-store');
  expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
});

test('/health/ready answers 503 when the database fails, without any detail of the failure', async () => {
  prisma.$queryRaw.mockRejectedValueOnce(databaseError);
  const ready = await get(site.base, '/health/ready');
  expect(ready.status).toBe(503);
  expect(ready.body).toEqual({ status: 'NOT_READY', database: 'DISCONNECTED' });
  expect(ready.text).not.toMatch(/ECONNREFUSED|postgres|fixture|internal|5432/i);
  expect((await get(site.base, '/health/ready')).status).toBe(200);
});

test('a database that does not answer counts as not ready instead of hanging', async () => {
  jest.useFakeTimers();
  try {
    const service = new HealthService({ $queryRaw: () => new Promise(() => {}) });
    service.logger.warn = jest.fn();
    const pending = service.getReadiness();
    await jest.advanceTimersByTimeAsync(3000);
    expect(await pending).toEqual({ status: 'NOT_READY', database: 'DISCONNECTED' });
  } finally { jest.useRealTimers(); }
});

test('the existing /health answer keeps its shape', async () => {
  const health = await get(site.base, '/health');
  expect(health.status).toBe(200);
  expect(health.body).toMatchObject({ status: 'HEALTHY', database: 'CONNECTED', gemini: { status: expect.any(String) } });
  prisma.$queryRaw.mockRejectedValueOnce(databaseError);
  const down = await get(site.base, '/health');
  expect(down.status).toBe(200);
  expect(down.body).toMatchObject({ status: 'UNHEALTHY', database: 'DISCONNECTED' });
  expect(down.text).not.toMatch(/ECONNREFUSED|postgres|fixture/i);
});

test('no health answer carries a secret, a version or a connection detail', async () => {
  const names = ['DATABASE_URL', 'JWT_SECRET', 'GEMINI_API_KEY', 'AUTH_MAIL_API_KEY'];
  const before = Object.fromEntries(names.map(name => [name, process.env[name]]));
  for (const name of names) process.env[name] = 'marker-' + name.toLowerCase() + '-value';
  try {
    for (const path of ['/health', '/health/live', '/health/ready']) {
      const { text } = await get(site.base, path);
      expect(text).not.toMatch(/marker-|postgres|redis:|version|node|prisma/i);
    }
  } finally {
    for (const name of names) if (before[name] === undefined) delete process.env[name]; else process.env[name] = before[name];
  }
});

test('/health/gemini-ping still needs a signed-in user', async () => {
  expect((await get(site.base, '/health/gemini-ping')).status).toBe(403);
});

test('API answers carry the security headers, with HSTS only in production', async () => {
  const { headers } = await get(site.base, '/health/live');
  expect(headers.get('content-security-policy')).toBe("default-src 'none';frame-ancestors 'none'");
  expect(headers.get('x-frame-options')).toBe('DENY');
  expect(headers.get('x-content-type-options')).toBe('nosniff');
  expect(headers.get('referrer-policy')).toBe('no-referrer');
  expect(headers.get('x-powered-by')).toBeNull();
  expect(headers.get('strict-transport-security')).toBeNull();

  const production = await start(true);
  try {
    const answer = await get(production.base, '/health/live');
    expect(answer.headers.get('strict-transport-security')).toBe('max-age=31536000');
    expect(answer.headers.get('content-security-policy')).toBe("default-src 'none';frame-ancestors 'none'");
  } finally { await production.app.close(); }
});

test('stopping the API closes the database connections', async () => {
  const stopping = await start();
  expect(prisma.$disconnect).not.toHaveBeenCalled();
  await stopping.app.close();
  expect(prisma.$disconnect).toHaveBeenCalledTimes(1);
  await expect(fetch(stopping.base + '/health/live')).rejects.toThrow();
});

test('a failed disconnect does not stop the shutdown', async () => {
  const stopping = await start();
  prisma.$disconnect.mockRejectedValueOnce(new Error('already closed'));
  await expect(stopping.app.close()).resolves.toBeUndefined();
});

describe('listening port', () => {
  test.each([
    [{ NODE_ENV: 'production', PORT: '9001', API_PORT: '8100' }, 9001],
    [{ NODE_ENV: 'production', API_PORT: '8100' }, 8100],
    [{ NODE_ENV: 'production' }, 8000],
    // The local launcher gives PORT to the website, so the API must not take it.
    [{ NODE_ENV: 'development', PORT: '3100', API_PORT: '8100' }, 8100],
    [{ PORT: '3100' }, 8000],
    [{}, 8000],
  ])('%j listens on %i', (env, expected) => {
    expect(listenPort(env)).toBe(expected);
  });

  test.each([
    [{ NODE_ENV: 'production', PORT: 'abc' }, /^PORT must be/],
    [{ NODE_ENV: 'production', PORT: '70000' }, /^PORT must be/],
    [{ API_PORT: '0' }, /^API_PORT must be/],
    [{ API_PORT: '80.5' }, /^API_PORT must be/],
  ])('%j is refused', (env, message) => {
    expect(() => listenPort(env)).toThrow(message);
  });
});
