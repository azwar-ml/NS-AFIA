// Plans, limits and administration. Runs the real AppModule, so the guards, routes and services are the ones that ship.
// Only the database is fake (kept in memory below). Every limit in the assertions is read from @ns-afia/plan-rules.
process.env.NS_AFIA_IGNORE_ENV_FILES = 'true';
process.env.JWT_SECRET = 'isolated-ephemeral-test-signing-secret';
const { ValidationPipe, Logger } = require('@nestjs/common');
const { Test } = require('@nestjs/testing');
const { JwtService } = require('@nestjs/jwt');
const rules = require('@ns-afia/plan-rules');
const { AppModule } = require('../src/app.module');
const { PrismaService } = require('../src/integrations/prisma/prisma.service');
const { JwtStrategy } = require('../src/modules/auth/jwt.strategy');
const { AdminAccountsService } = require('../src/modules/auth/admin-accounts.service');
const { sessionTable } = require('./helpers/sessions');

const DAY = 24 * 60 * 60 * 1000;
const ago = days => new Date(Date.now() - days * DAY);
const FREE_WATCHLIST = rules.access('FREE', 'watchlist').limit;
const INVESTOR_NOTES = rules.access('PRO', 'notes').limit;

// ---------------------------------------------------------------------------------------------------------------
// In-memory database. It honours `select`, so a field the code does not ask for cannot reach a response by accident.
// ---------------------------------------------------------------------------------------------------------------
const db = { users: [], subscriptions: [], profiles: [], watch: [], notes: [], inquiries: [], changes: [] };
let sequence = 0;
const nextId = prefix => prefix + (++sequence);

function project(row, select) {
  if (!row || !select) return row;
  const out = {};
  for (const [key, wanted] of Object.entries(select)) {
    if (wanted) out[key] = wanted === true ? row[key] : project(row[key] ?? null, wanted.select);
  }
  return out;
}
const withRelations = user => user && {
  ...user,
  subscription: db.subscriptions.find(row => row.userId === user.id) ?? null,
  authProfile: db.profiles.find(row => row.userId === user.id) ?? null,
};
const contains = (value, filter) => typeof value === 'string' && value.toLowerCase().includes(filter.contains.toLowerCase());
function userMatches(user, where = {}) {
  if (where.id && user.id !== where.id) return false;
  if (where.role && user.role !== where.role) return false;
  if (where.tier && user.tier !== where.tier) return false;
  if (where.createdAt?.gte && user.createdAt < where.createdAt.gte) return false;
  if (where.OR && !where.OR.some(option => Object.entries(option).every(([field, filter]) => contains(user[field], filter)))) return false;
  return true;
}
const fieldMatches = (row, field, value) => (value && typeof value === 'object' && 'contains' in value
  ? String(row[field] ?? '').toLowerCase().includes(value.contains.toLowerCase()) : row[field] === value);
const owned = (rows, where = {}) => rows.filter(row => Object.entries(where).every(([field, value]) => (field === 'OR'
  ? value.some(option => Object.entries(option).every(([name, filter]) => fieldMatches(row, name, filter))) : fieldMatches(row, field, value))));
const groupUsers = field => Object.entries(db.users.reduce((counts, user) => ({ ...counts, [user[field]]: (counts[user[field]] ?? 0) + 1 }), {}))
  .map(([value, count]) => ({ [field]: value, _count: { _all: count } }));

const transactions = [];
const prisma = {
  $queryRaw: async () => [{ value: 1 }],
  $transaction: async (work, options) => { transactions.push(options); return Array.isArray(work) ? Promise.all(work) : work(prisma); },
  user: {
    findUnique: async ({ where, select }) => project(withRelations(db.users.find(user => (where.id ? user.id === where.id : user.email === where.email))), select) ?? null,
    findUniqueOrThrow: async args => {
      const found = await prisma.user.findUnique(args);
      if (!found) throw new Error('not found');
      return found;
    },
    findMany: async ({ where, skip = 0, take, select }) => db.users.filter(user => userMatches(user, where))
      .sort((a, b) => b.createdAt - a.createdAt).slice(skip, skip + take).map(user => project(withRelations(user), select)),
    count: async ({ where } = {}) => db.users.filter(user => userMatches(user, where)).length,
    groupBy: async ({ by }) => groupUsers(by[0]),
    update: async ({ where, data, select }) => {
      const user = db.users.find(row => row.id === where.id);
      const { sessionVersion, ...fields } = data;
      Object.assign(user, fields, { updatedAt: new Date(user.updatedAt.getTime() + 1000) });
      if (sessionVersion) user.sessionVersion += sessionVersion.increment;
      return project(withRelations(user), select);
    },
  },
  subscription: {
    upsert: async ({ where, create, update }) => {
      const existing = db.subscriptions.find(row => row.userId === where.userId);
      if (existing) return Object.assign(existing, update);
      const row = { id: nextId('sub'), endDate: null, startDate: new Date(), ...create };
      db.subscriptions.push(row);
      return row;
    },
  },
  watchlistItem: {
    findMany: async ({ where, take, select }) => owned(db.watch, where).slice(0, take).map(row => project(row, select)),
    count: async ({ where }) => owned(db.watch, where).length,
    findUnique: async ({ where }) => owned(db.watch, where.userId_symbol)[0] ?? null,
    create: async ({ data }) => { const row = { id: nextId('w'), createdAt: new Date(), ...data }; db.watch.push(row); return row; },
    deleteMany: async ({ where }) => {
      const gone = owned(db.watch, where);
      db.watch = db.watch.filter(row => !gone.includes(row));
      return { count: gone.length };
    },
  },
  note: {
    findMany: async ({ where, skip = 0, take, select }) => owned(db.notes, where).sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(skip, skip + take).map(row => project(row, select)),
    count: async ({ where }) => owned(db.notes, where).length,
    findFirst: async ({ where, select }) => project(owned(db.notes, where)[0], select) ?? null,
    create: async ({ data, select }) => {
      const row = { id: nextId('note'), createdAt: new Date(), updatedAt: new Date(), ...data };
      db.notes.push(row);
      return project(row, select);
    },
    updateMany: async ({ where, data }) => {
      const rows = owned(db.notes, where);
      rows.forEach(row => Object.assign(row, data, { updatedAt: new Date() }));
      return { count: rows.length };
    },
    deleteMany: async ({ where }) => {
      const gone = owned(db.notes, where);
      db.notes = db.notes.filter(row => !gone.includes(row));
      return { count: gone.length };
    },
  },
  contactInquiry: {
    count: async ({ where } = {}) => db.inquiries.filter(row => !where?.createdAt?.gte || row.createdAt >= where.createdAt.gte).length,
    findMany: async ({ take }) => db.inquiries.slice(0, take),
  },
};

prisma.session = sessionTable(id => db.users.find(user => user.id === id));
prisma.adminChange = {
  createMany: async ({ data }) => { for (const row of data) db.changes.push({ id: nextId('change'), createdAt: new Date(), ...row }); return { count: data.length }; },
  findMany: async ({ skip = 0, take }) => [...db.changes].reverse().slice(skip, skip + take),
  count: async () => db.changes.length,
};

function person(id, role = 'USER', tier = 'FREE', extra = {}) {
  const { endDate, ...fields } = extra;
  const user = {
    id, role, tier, email: id + '@example.invalid', name: 'Person ' + id, password: 'stored-hash-must-never-leave',
    createdAt: ago(60), updatedAt: new Date(1_800_000_000_000), sessionVersion: 0, ...fields,
  };
  db.users.push(user);
  if (endDate !== undefined) db.subscriptions.push({ id: nextId('sub'), userId: id, tier, endDate, startDate: ago(90) });
  return user;
}
const seedWatch = (userId, count) => Array.from({ length: count }, (_, index) => {
  const row = { id: nextId('w'), userId, symbol: 'SYM' + index, createdAt: ago(1) };
  db.watch.push(row);
  return row;
});
const seedNote = (userId, title = 'A private note', fields = {}) => {
  const row = { id: nextId('note'), userId, symbol: null, title, body: 'Text only its owner may read.', createdAt: ago(2), updatedAt: ago(2), ...fields };
  db.notes.push(row);
  return row;
};

let app, base, jwt, visitor = 0;
beforeAll(async () => {
  const module = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(PrismaService).useValue(prisma).compile();
  app = module.createNestApplication({ logger: false });
  // The same pipe as main.ts.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  // Rate limits count per visitor. Each test is its own visitor, so one test cannot use up another's allowance.
  app.set('trust proxy', 1);
  await app.listen(0, '127.0.0.1');
  base = 'http://127.0.0.1:' + app.getHttpServer().address().port;
  jwt = app.get(JwtService);
});
afterAll(async () => { await app?.close(); });
beforeEach(() => {
  for (const table of Object.keys(db)) db[table] = [];
  prisma.session.clear();
  transactions.length = 0;
  visitor++;
  delete process.env.AUTH_V2_ENABLED;
  delete process.env.AUTH_CHALLENGE_SECRET;
});
afterEach(() => jest.restoreAllMocks());

/** A session token for a stored person. `claims` lets a test lie in the token. */
function tokenFor(id, claims = {}) {
  const user = db.users.find(row => row.id === id);
  const session = prisma.session.rows.find(row => row.userId === id && !row.revokedAt) ?? prisma.session.open(id);
  return jwt.sign({ sub: id, sid: session.id, sv: user?.sessionVersion ?? 0, ...claims });
}
async function call(as, method, path, data) {
  const token = as && (as.startsWith('raw:') ? as.slice(4) : tokenFor(as));
  const response = await fetch(base + path, {
    method,
    headers: {
      'X-Forwarded-For': '203.0.113.' + visitor,
      ...(token && { Authorization: 'Bearer ' + token }),
      ...(data !== undefined && { 'Content-Type': 'application/json' }),
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const text = await response.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  return { status: response.status, body, text };
}
const accountFlowsOn = () => {
  process.env.AUTH_V2_ENABLED = 'true';
  process.env.AUTH_CHALLENGE_SECRET = 'fixture-only-32-character-challenge-key';
};

// ---------------------------------------------------------------------------------------------------------------
describe('role and plan always come from the database', () => {
  test('a token that claims a higher role and plan gets what the database says', async () => {
    person('ordinary');
    const forged = 'raw:' + tokenFor('ordinary', { role: 'SUPERADMIN', tier: 'INSTITUTIONAL' });
    const mine = await call(forged, 'GET', '/account/entitlements');
    expect(mine.status).toBe(200);
    expect(mine.body).toMatchObject({ role: 'USER', plan: 'FREE', planName: 'Free' });
    expect((await call(forged, 'GET', '/admin/overview')).status).toBe(403);
    expect((await call(forged, 'PATCH', '/admin/accounts/ordinary', { role: 'ADMIN' })).status).toBe(403);
    expect((await call(forged, 'POST', '/notes', { title: 'x', body: 'y' })).body).toMatchObject({ code: 'PLAN_FEATURE' });
    expect(db.users[0].role).toBe('USER');
  });

  test('the strategy returns the stored role, tier and plan, whatever the token claims', async () => {
    person('ordinary');
    person('lapsed', 'USER', 'PRO', { endDate: ago(1) });
    const strategy = app.get(JwtStrategy);
    const claimed = { email: 'someone-else@example.invalid', role: 'SUPERADMIN', tier: 'INSTITUTIONAL', sv: 0 };
    const mine = prisma.session.open('ordinary'), theirs = prisma.session.open('lapsed');
    expect(await strategy.validate({ sub: 'ordinary', sid: mine.id, ...claimed })).toMatchObject({
      id: 'ordinary', sub: 'ordinary', sessionId: mine.id, role: 'USER', tier: 'FREE', plan: 'FREE', planEndsAt: null, email: 'ordinary@example.invalid',
    });
    expect(await strategy.validate({ sub: 'lapsed', sid: theirs.id, ...claimed })).toMatchObject({ role: 'USER', tier: 'PRO', plan: 'FREE' });
  });

  test('a token needs its own live session and the current session version', async () => {
    person('ordinary');
    person('other');
    const strategy = app.get(JwtStrategy);
    const mine = prisma.session.open('ordinary'), theirs = prisma.session.open('other');
    const refused = payload => expect(strategy.validate(payload)).rejects.toMatchObject({ status: 401 });
    await refused({ sub: 'ordinary' });                                   // an old token with no session
    await refused({ sub: 'ordinary', sid: mine.id });                     // no session version
    await refused({ sub: 'ordinary', sid: 'missing', sv: 0 });            // a session that does not exist
    await refused({ sub: 'ordinary', sid: theirs.id, sv: 0 });            // another person's session
    await refused({ sub: 'ordinary', sid: mine.id, sv: 1 });              // a version that is not the stored one
    mine.expiresAt = ago(1);
    await refused({ sub: 'ordinary', sid: mine.id, sv: 0 });              // a session that has run out
    mine.expiresAt = new Date(Date.now() + 60_000);
    expect(await strategy.validate({ sub: 'ordinary', sid: mine.id, sv: 0 })).toMatchObject({ id: 'ordinary' });
    mine.revokedAt = new Date();
    await refused({ sub: 'ordinary', sid: mine.id, sv: 0 });              // a session that was ended
  });

  test('a name or plan change does not sign the person out, a new session version does', async () => {
    person('ordinary');
    const token = 'raw:' + tokenFor('ordinary');
    expect((await call(token, 'GET', '/account/entitlements')).status).toBe(200);
    Object.assign(db.users[0], { name: 'New Name', tier: 'PRO', updatedAt: new Date() });
    expect((await call(token, 'GET', '/account/entitlements')).body).toMatchObject({ plan: 'PRO' });
    db.users[0].sessionVersion += 1;
    expect((await call(token, 'GET', '/account/entitlements')).status).toBe(401);
  });

  test('a deleted account, a changed account and a token with no subject are refused', async () => {
    person('ordinary');
    const strategy = app.get(JwtStrategy);
    await expect(strategy.validate({ sub: 'removed', sid: 'any', sv: 0, role: 'SUPERADMIN' })).rejects.toMatchObject({ status: 401 });
    await expect(strategy.validate({ sid: 'any', sv: 0, role: 'SUPERADMIN' })).rejects.toMatchObject({ status: 401 });
    const old = 'raw:' + tokenFor('ordinary');
    expect((await call(old, 'GET', '/account/entitlements')).status).toBe(200);
    db.users[0].sessionVersion += 1;
    expect((await call(old, 'GET', '/account/entitlements')).status).toBe(401);
    db.users = [];
    expect((await call(old, 'GET', '/account/entitlements')).status).toBe(401);
    expect((await call(old, 'GET', '/watchlist')).status).toBe(401);
  });

  test.each(['/account/entitlements', '/watchlist', '/notes', '/notes/anything', '/admin/overview', '/admin/accounts', '/admin/inquiries'])(
    '%s needs a session', async path => { expect((await call(null, 'GET', path)).status).toBe(401); });
});

describe('entitlements', () => {
  test.each(rules.PLAN_IDS)('the %s answer equals the shared plan rules', async plan => {
    person('customer', 'USER', plan);
    const { status, body } = await call('customer', 'GET', '/account/entitlements');
    expect(status).toBe(200);
    expect(body).toMatchObject({ role: 'USER', plan, planName: rules.planName(plan), planEndsAt: null, planEnded: false });
    expect(Object.keys(body.features)).toEqual(rules.FEATURE_KEYS);
    // Exactly the package: the pricing page reads the same list, so the two cannot disagree.
    expect(Object.fromEntries(Object.entries(body.features).map(([key, value]) => [key, { allowed: value.allowed, limit: value.limit }])))
      .toEqual(rules.entitlements(plan));
    for (const item of rules.FEATURES) {
      expect(body.features[item.key]).toEqual({ name: item.name, status: item.status, unit: item.unit, ...rules.access(plan, item.key) });
    }
  });

  test('a plan that has ended is treated as Free and says so', async () => {
    const ended = ago(3);
    person('lapsed', 'USER', 'INSTITUTIONAL', { endDate: ended });
    const { body } = await call('lapsed', 'GET', '/account/entitlements');
    expect(body).toMatchObject({ plan: 'FREE', planName: 'Free', planEnded: true, planEndsAt: ended.toISOString() });
    expect(body.features.notes).toMatchObject(rules.access('FREE', 'notes'));
  });

  test('a plan with a future end date still applies', async () => {
    person('current', 'USER', 'PRO', { endDate: new Date(Date.now() + DAY) });
    expect((await call('current', 'GET', '/account/entitlements')).body).toMatchObject({ plan: 'PRO', planEnded: false });
  });

  test.each(['ADMIN', 'SUPERADMIN'])('%s is a role, not a plan: on Free it gets no paid feature', async role => {
    person('staff', role);
    const { body } = await call('staff', 'GET', '/account/entitlements');
    expect(body).toMatchObject({ role, plan: 'FREE' });
    expect(body.features.notes.allowed).toBe(false);
    const refused = await call('staff', 'POST', '/notes', { title: 'x', body: 'y' });
    expect(refused.status).toBe(403);
    expect(refused.body).toMatchObject({ code: 'PLAN_FEATURE', feature: 'notes' });
    expect(db.notes).toHaveLength(0);
  });
});

describe('watchlist', () => {
  test('Free cannot add one company past its limit, and Investor can', async () => {
    person('free');
    person('investor', 'USER', 'PRO');
    seedWatch('free', FREE_WATCHLIST);
    seedWatch('investor', FREE_WATCHLIST);

    const refused = await call('free', 'POST', '/watchlist', { symbol: 'EXTRA' });
    expect(refused.status).toBe(403);
    expect(refused.body).toMatchObject({ code: 'PLAN_LIMIT', feature: 'watchlist', limit: FREE_WATCHLIST });
    expect(owned(db.watch, { userId: 'free' })).toHaveLength(FREE_WATCHLIST);

    const added = await call('investor', 'POST', '/watchlist', { symbol: 'EXTRA' });
    expect(added.status).toBe(201);
    expect(added.body).toEqual({ symbol: 'EXTRA', addedAt: expect.any(String) });
    expect((await call('investor', 'GET', '/watchlist')).body).toMatchObject({ limit: rules.access('PRO', 'watchlist').limit, used: FREE_WATCHLIST + 1 });
    // The count and the insert are one serializable step.
    expect(transactions.every(options => options?.isolationLevel === 'Serializable')).toBe(true);
  });

  test('Free can fill its list up to the limit, and adding the same company twice uses one place', async () => {
    person('free');
    seedWatch('free', FREE_WATCHLIST - 1);
    expect((await call('free', 'POST', '/watchlist', { symbol: ' abc1 ' })).body.symbol).toBe('ABC1');
    expect((await call('free', 'POST', '/watchlist', { symbol: 'ABC1' })).status).toBe(201);
    const list = (await call('free', 'GET', '/watchlist')).body;
    expect(list).toMatchObject({ limit: FREE_WATCHLIST, used: FREE_WATCHLIST });
    expect(list.items.at(-1)).toEqual({ symbol: 'ABC1', addedAt: expect.any(String) });
  });

  test.each([[''], ['TOOLONGSYMBOL1'], ['AB CD'], ['AB-C'], ['A$'], [12], [['ABC']], [null], [undefined]])('symbol %p is a 400', async symbol => {
    person('free');
    expect((await call('free', 'POST', '/watchlist', { symbol })).status).toBe(400);
    expect(db.watch).toHaveLength(0);
  });

  test('a body cannot name another owner', async () => {
    person('free');
    person('other');
    expect((await call('free', 'POST', '/watchlist', { symbol: 'ABC', userId: 'other' })).status).toBe(400);
    expect(db.watch).toHaveLength(0);
  });

  test('each customer sees and removes only their own list', async () => {
    person('one');
    person('two');
    seedWatch('one', 2);
    db.watch.push({ id: nextId('w'), userId: 'two', symbol: 'ONLY2', createdAt: ago(1) });

    expect((await call('one', 'GET', '/watchlist')).body.items.map(item => item.symbol)).toEqual(['SYM0', 'SYM1']);
    expect((await call('one', 'DELETE', '/watchlist/ONLY2')).status).toBe(404);
    expect(owned(db.watch, { userId: 'two' })).toHaveLength(1);
    expect((await call('one', 'DELETE', '/watchlist/sym0')).status).toBe(204);
    expect(owned(db.watch, { userId: 'one' }).map(row => row.symbol)).toEqual(['SYM1']);
    expect((await call('one', 'DELETE', '/watchlist/A$')).status).toBe(400);
    expect(JSON.stringify((await call('one', 'GET', '/watchlist')).body)).not.toContain('userId');
  });

  test('after a plan ends the list stays readable, items can be removed, and nothing can be added past the Free limit', async () => {
    person('lapsed', 'USER', 'PRO', { endDate: ago(1) });
    seedWatch('lapsed', FREE_WATCHLIST + 3);
    const list = await call('lapsed', 'GET', '/watchlist');
    expect(list.status).toBe(200);
    expect(list.body).toMatchObject({ limit: FREE_WATCHLIST, used: FREE_WATCHLIST + 3 });
    expect(list.body.items).toHaveLength(FREE_WATCHLIST + 3);
    expect((await call('lapsed', 'POST', '/watchlist', { symbol: 'EXTRA' })).body).toMatchObject({ code: 'PLAN_LIMIT', limit: FREE_WATCHLIST });
    expect((await call('lapsed', 'DELETE', '/watchlist/SYM0')).status).toBe(204);
    expect(owned(db.watch, { userId: 'lapsed' })).toHaveLength(FREE_WATCHLIST + 2);
  });

  test('a missing table is reported as not set up, not as an empty list', async () => {
    person('free');
    const { Prisma } = require('@prisma/client');
    jest.spyOn(prisma.watchlistItem, 'findMany').mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('The table does not exist', { code: 'P2021', clientVersion: 'fixture' }));
    const answer = await call('free', 'GET', '/watchlist');
    expect(answer.status).toBe(503);
    expect(answer.body).toMatchObject({ code: 'STORAGE_NOT_READY' });
  });
});

describe('notes', () => {
  test('Free cannot write notes: create and change are refused with the plan that includes them', async () => {
    person('free');
    const note = seedNote('free');
    const expected = { code: 'PLAN_FEATURE', feature: 'notes', requiredPlan: rules.firstPlanWith('notes') };
    for (const [method, path, data] of [
      ['POST', '/notes', { title: 'New', body: 'Text' }], ['PATCH', '/notes/' + note.id, { title: 'Changed' }],
    ]) {
      const refused = await call('free', method, path, data);
      expect(refused.status).toBe(403);
      expect(refused.body).toMatchObject(expected);
    }
    expect(db.notes).toEqual([note]);
    expect(note.title).toBe('A private note');
  });

  test('after a plan ends its owner can still read, search, download and delete notes, but not add or change them', async () => {
    person('lapsed', 'USER', 'PRO', { endDate: ago(1) });
    person('other', 'USER', 'PRO');
    const kept = seedNote('lapsed', 'Cement results', { symbol: 'ABC' });
    const second = seedNote('lapsed', 'Banks', { body: 'Deposit growth and CEMENT lending.' });
    seedNote('other', 'Cement, someone else');

    const list = (await call('lapsed', 'GET', '/notes')).body;
    expect(list).toMatchObject({ total: 2, used: 2, canWrite: false });
    // Search looks in the title and the text, without regard to capitals, and only in the caller's own notes.
    const found = (await call('lapsed', 'GET', '/notes?q=cement')).body;
    expect(found.items.map(note => note.title).sort()).toEqual(['Banks', 'Cement results']);
    expect((await call('lapsed', 'GET', '/notes?q=results')).body.items.map(note => note.id)).toEqual([kept.id]);
    expect((await call('lapsed', 'GET', '/notes?q=nothing-like-this')).body).toMatchObject({ items: [], total: 0, used: 2 });
    expect((await call('lapsed', 'GET', '/notes?q=' + 'x'.repeat(101))).status).toBe(400);

    const download = await call('lapsed', 'GET', '/notes/export');
    expect(download.status).toBe(200);
    expect(download.body).toMatchObject({ count: 2, exportedAt: expect.any(String) });
    expect(download.body.notes.map(note => note.title).sort()).toEqual(['Banks', 'Cement results']);
    expect(download.text).not.toMatch(/someone else|userId/);
    expect((await call(null, 'GET', '/notes/export')).status).toBe(401);

    expect((await call('lapsed', 'POST', '/notes', { title: 'New', body: 'Text' })).body).toMatchObject({ code: 'PLAN_FEATURE' });
    expect((await call('lapsed', 'PATCH', '/notes/' + kept.id, { title: 'Changed' })).body).toMatchObject({ code: 'PLAN_FEATURE' });
    expect((await call('lapsed', 'DELETE', '/notes/' + second.id)).status).toBe(204);
    expect(db.notes.filter(note => note.userId === 'lapsed')).toEqual([kept]);
    expect(kept.title).toBe('Cement results');
    expect(db.notes.filter(note => note.userId === 'other')).toHaveLength(1);
  });

  test('an Investor creates, reads, changes and deletes their own note', async () => {
    person('investor', 'USER', 'PRO');
    const created = await call('investor', 'POST', '/notes', { title: '  Cement sector  ', body: 'Check the next results.', symbol: 'abc' });
    expect(created.status).toBe(201);
    expect(created.body).toEqual({
      id: expect.any(String), symbol: 'ABC', title: 'Cement sector', body: 'Check the next results.', createdAt: expect.any(String), updatedAt: expect.any(String),
    });
    expect(db.notes[0].userId).toBe('investor');
    const id = created.body.id;
    expect((await call('investor', 'GET', '/notes/' + id)).body.title).toBe('Cement sector');
    const changed = await call('investor', 'PATCH', '/notes/' + id, { body: 'Results read.', symbol: null });
    expect(changed.status).toBe(200);
    expect(changed.body).toMatchObject({ id, title: 'Cement sector', body: 'Results read.', symbol: null });
    const list = (await call('investor', 'GET', '/notes')).body;
    expect(list).toMatchObject({ total: 1, used: 1, page: 1, pageSize: 50, limit: INVESTOR_NOTES, canWrite: true });
    expect((await call('investor', 'DELETE', '/notes/' + id)).status).toBe(204);
    expect(db.notes).toHaveLength(0);
    expect((await call('investor', 'GET', '/notes/' + id)).status).toBe(404);
  });

  test('a customer cannot read, change or delete another customer\'s note: it answers 404, never 403, never the note', async () => {
    person('owner', 'USER', 'PRO');
    person('intruder', 'USER', 'INSTITUTIONAL');
    const note = seedNote('owner', 'Owner only');
    for (const [method, data] of [['GET'], ['PATCH', { title: 'Taken over', body: 'Replaced' }], ['DELETE']]) {
      const answer = await call('intruder', method, '/notes/' + note.id, data);
      expect(answer.status).toBe(404);
      expect(answer.text).not.toContain('Owner only');
      expect(answer.text).not.toContain(note.body);
    }
    // The same answer as an id that never existed.
    expect((await call('intruder', 'GET', '/notes/' + note.id)).body).toEqual((await call('intruder', 'GET', '/notes/never-existed')).body);
    expect(db.notes).toEqual([note]);
    expect(note).toMatchObject({ userId: 'owner', title: 'Owner only', body: 'Text only its owner may read.' });
    const list = (await call('intruder', 'GET', '/notes')).body;
    expect(list).toMatchObject({ items: [], total: 0, used: 0 });
    expect((await call('intruder', 'GET', '/notes?symbol=ABC')).body.items).toEqual([]);
  });

  test('a note cannot be created for, or moved to, another owner', async () => {
    person('investor', 'USER', 'PRO');
    person('other', 'USER', 'PRO');
    const note = seedNote('investor');
    expect((await call('investor', 'POST', '/notes', { title: 'x', body: 'y', userId: 'other' })).status).toBe(400);
    expect((await call('investor', 'PATCH', '/notes/' + note.id, { userId: 'other' })).status).toBe(400);
    expect(db.notes).toEqual([note]);
    expect(note.userId).toBe('investor');
  });

  test('admins have no way to read a customer\'s notes or watchlist', async () => {
    person('owner', 'USER', 'PRO');
    person('root', 'SUPERADMIN', 'INSTITUTIONAL');
    const note = seedNote('owner', 'Owner only');
    seedWatch('owner', 2);
    accountFlowsOn();
    expect((await call('root', 'GET', '/notes/' + note.id)).status).toBe(404);
    expect((await call('root', 'GET', '/notes')).body.items).toEqual([]);
    expect((await call('root', 'GET', '/watchlist')).body.items).toEqual([]);
    for (const path of ['/admin/notes', '/admin/watchlist', '/admin/accounts/owner', '/admin/accounts/owner/notes', '/admin/accounts/owner/watchlist',
      '/notes?userId=owner', '/watchlist/owner']) {
      const answer = await call('root', 'GET', path);
      expect([400, 404]).toContain(answer.status);
      expect(answer.text).not.toContain('Owner only');
    }
    const people = await call('root', 'GET', '/admin/accounts');
    expect(people.status).toBe(200);
    expect(people.text).not.toContain('Owner only');
    expect(people.text).not.toContain('SYM0');
  });

  test('lengths are checked: title up to 120, body up to 10000', async () => {
    person('investor', 'USER', 'PRO');
    const send = data => call('investor', 'POST', '/notes', data).then(answer => answer.status);
    expect(await send({ title: 'T'.repeat(121), body: 'ok' })).toBe(400);
    expect(await send({ title: 'ok', body: 'B'.repeat(10_001) })).toBe(400);
    expect(await send({ title: '   ', body: 'ok' })).toBe(400);
    expect(await send({ body: 'ok' })).toBe(400);
    expect(await send({ title: 'ok' })).toBe(400);
    expect(await send({ title: 'ok', body: 'ok', symbol: 'not a symbol' })).toBe(400);
    expect(db.notes).toHaveLength(0);
    expect(await send({ title: 'T'.repeat(120), body: 'B'.repeat(10_000), symbol: '' })).toBe(201);
    expect(db.notes[0].symbol).toBeNull();
    const id = db.notes[0].id;
    const change = data => call('investor', 'PATCH', '/notes/' + id, data).then(answer => answer.status);
    expect(await change({})).toBe(400);
    expect(await change({ title: null })).toBe(400);
    expect(await change({ title: 'T'.repeat(121) })).toBe(400);
    expect(await change({ body: 'B'.repeat(10_001) })).toBe(400);
    expect(db.notes[0].title).toBe('T'.repeat(120));
    for (const query of ['page=0', 'pageSize=0', 'pageSize=101', 'page=abc', 'page=1&page=2', 'symbol=a$']) {
      expect((await call('investor', 'GET', '/notes?' + query)).status).toBe(400);
    }
  });

  test('the plan\'s note limit is enforced on create', async () => {
    person('investor', 'USER', 'PRO');
    for (let index = 0; index < INVESTOR_NOTES; index++) seedNote('investor', 'Note ' + index);
    const refused = await call('investor', 'POST', '/notes', { title: 'One too many', body: 'Text' });
    expect(refused.status).toBe(403);
    expect(refused.body).toMatchObject({ code: 'PLAN_LIMIT', feature: 'notes', limit: INVESTOR_NOTES });
    expect(db.notes).toHaveLength(INVESTOR_NOTES);
    // Changing an existing note is still allowed at the limit.
    expect((await call('investor', 'PATCH', '/notes/' + db.notes[0].id, { title: 'Edited' })).status).toBe(200);
    const page = (await call('investor', 'GET', '/notes?page=2&pageSize=30')).body;
    expect(page).toMatchObject({ total: INVESTOR_NOTES, page: 2, pageSize: 30 });
    expect(page.items).toHaveLength(Math.min(30, INVESTOR_NOTES - 30));
  });

  test('an ended plan is treated as Free, and the notes stay readable', async () => {
    person('lapsed', 'USER', 'PRO', { endDate: ago(1) });
    const note = seedNote('lapsed', 'Written while paying');
    const list = await call('lapsed', 'GET', '/notes');
    expect(list.status).toBe(200);
    expect(list.body).toMatchObject({ total: 1, used: 1, canWrite: false, limit: null });
    expect(list.body.items[0].title).toBe('Written while paying');
    expect((await call('lapsed', 'GET', '/notes/' + note.id)).body.body).toBe(note.body);
    expect((await call('lapsed', 'POST', '/notes', { title: 'New', body: 'Text' })).body).toMatchObject({ code: 'PLAN_FEATURE', feature: 'notes' });
    expect((await call('lapsed', 'PATCH', '/notes/' + note.id, { title: 'Changed' })).status).toBe(403);
    // Nothing is deleted when a plan ends.
    expect(db.notes).toEqual([note]);
  });
});

describe('administration', () => {
  const adminRoutes = [
    ['GET', '/admin/overview'], ['GET', '/admin/accounts'], ['GET', '/admin/inquiries'], ['PATCH', '/admin/accounts/target', { role: 'ADMIN' }],
    ['GET', '/stocks/admin/logs/latency'], ['GET', '/stocks/admin/logs/scraper'],
  ];

  test.each(adminRoutes)('a paid customer cannot open %s %s', async (method, path, data = undefined) => {
    accountFlowsOn();
    person('payer', 'USER', 'INSTITUTIONAL');
    person('target');
    const answer = await call('payer', method, path, data);
    expect(answer.status).toBe(403);
    expect(answer.text).not.toContain('example.invalid');
    expect(db.users.map(user => user.role)).toEqual(['USER', 'USER']);
  });

  test('an ADMIN cannot change accounts', async () => {
    person('admin', 'ADMIN');
    person('target');
    for (const change of [{ role: 'ADMIN' }, { tier: 'PRO' }, { role: 'SUPERADMIN', tier: 'INSTITUTIONAL' }]) {
      expect((await call('admin', 'PATCH', '/admin/accounts/target', change)).status).toBe(403);
      expect((await call('admin', 'PATCH', '/admin/accounts/admin', change)).status).toBe(403);
    }
    expect(db.users.map(user => [user.role, user.tier])).toEqual([['ADMIN', 'FREE'], ['USER', 'FREE']]);
    expect(db.subscriptions).toHaveLength(0);
  });

  test('the overview counts people by plan and role, new sign-ups and messages', async () => {
    accountFlowsOn();
    person('root', 'SUPERADMIN');
    person('admin', 'ADMIN', 'FREE', { createdAt: ago(20) });
    person('investor', 'USER', 'PRO', { createdAt: ago(3) });
    person('pro', 'USER', 'INSTITUTIONAL', { createdAt: ago(40) });
    db.inquiries.push({ id: 'i1', createdAt: ago(2) }, { id: 'i2', createdAt: ago(45) });
    for (const who of ['root', 'admin']) {
      const { status, body } = await call(who, 'GET', '/admin/overview');
      expect(status).toBe(200);
      expect(body).toEqual({
        totalUsers: 4, usersByPlan: { FREE: 2, PRO: 1, INSTITUTIONAL: 1 }, usersByRole: { USER: 2, ADMIN: 1, SUPERADMIN: 1 },
        newSignups7d: 1, newSignups30d: 2, inquiriesTotal: 2, inquiries30d: 1, generatedAt: expect.any(String),
      });
    }
  });

  test('with contact-form storage off, the overview says the messages were not counted and the old lists answer 503', async () => {
    person('admin', 'ADMIN');
    db.inquiries.push({ id: 'i1', createdAt: ago(2) });
    const { status, body } = await call('admin', 'GET', '/admin/overview');
    expect(status).toBe(200);
    expect(body).toMatchObject({ totalUsers: 1, inquiriesTotal: null, inquiries30d: null });
    expect((await call('admin', 'GET', '/admin/accounts')).status).toBe(503);
    expect((await call('admin', 'GET', '/admin/inquiries')).status).toBe(503);
  });

  test('the account list searches, filters and pages, and never returns a password', async () => {
    accountFlowsOn();
    person('admin', 'ADMIN', 'FREE', { name: 'Site Admin', createdAt: ago(1) });
    person('amna', 'USER', 'PRO', { name: 'Amna Qureshi', createdAt: ago(2) });
    person('bilal', 'USER', 'FREE', { name: 'Bilal Sheikh', email: 'B.Sheikh@Example.invalid', createdAt: ago(3) });
    person('unnamed', 'USER', 'INSTITUTIONAL', { name: null, createdAt: ago(4) });
    db.profiles.push({ userId: 'amna', emailVerifiedAt: ago(2), googleSubject: 'google-subject-fixture' });
    const list = query => call('admin', 'GET', '/admin/accounts' + query);

    const all = await list('');
    expect(all.status).toBe(200);
    expect(all.body).toMatchObject({ total: 4, page: 1, pageSize: 25 });
    expect(all.body.items.map(item => item.id)).toEqual(['admin', 'amna', 'bilal', 'unnamed']);
    expect(Object.keys(all.body.items[1]).sort()).toEqual(['createdAt', 'email', 'emailVerifiedAt', 'googleConnected', 'id', 'name', 'planEndsAt', 'role', 'tier']);
    expect(all.body.items[1]).toMatchObject({ googleConnected: true, emailVerifiedAt: expect.any(String) });
    expect(all.body.items[2]).toMatchObject({ googleConnected: false, emailVerifiedAt: null });
    expect(all.text).not.toContain('stored-hash');
    expect(all.text).not.toContain('google-subject-fixture');

    expect((await list('?search=QURESHI')).body.items.map(item => item.id)).toEqual(['amna']);
    expect((await list('?search=b.sheikh@example')).body.items.map(item => item.id)).toEqual(['bilal']);
    expect((await list('?plan=PRO')).body).toMatchObject({ total: 1, items: [{ id: 'amna' }] });
    expect((await list('?role=ADMIN')).body).toMatchObject({ total: 1, items: [{ id: 'admin' }] });
    expect((await list('?role=USER&plan=FREE&search=sheikh')).body.total).toBe(1);
    expect((await list('?search=nobody-here')).body).toMatchObject({ total: 0, items: [] });

    for (let index = 0; index < 12; index++) person('extra' + index, 'USER', 'FREE', { createdAt: ago(10 + index) });
    const second = (await list('?page=2&pageSize=10')).body;
    expect(second).toMatchObject({ total: 16, page: 2, pageSize: 10 });
    expect(second.items).toHaveLength(6);

    for (const bad of ['pageSize=9', 'pageSize=101', 'pageSize=abc', 'page=0', 'page=1.5', 'page=1&page=2', 'plan=GOLD', 'role=ROOT',
      'search=' + 'x'.repeat(101), 'search=a&search=b', 'take=5000']) {
      expect((await list('?' + bad)).status).toBe(400);
    }
  });

  test('a SUPERADMIN changes a plan: the subscription is written in the same step with no end date', async () => {
    person('root', 'SUPERADMIN');
    person('target');
    person('lapsed', 'USER', 'PRO', { endDate: ago(5) });
    const log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);

    const upgraded = await call('root', 'PATCH', '/admin/accounts/target', { tier: 'PRO' });
    expect(upgraded.status).toBe(200);
    expect(upgraded.body).toEqual({
      id: 'target', name: 'Person target', email: 'target@example.invalid', role: 'USER', tier: 'PRO', createdAt: expect.any(String),
      emailVerifiedAt: null, googleConnected: false, planEndsAt: null,
    });
    expect(db.users[1].tier).toBe('PRO');
    expect(db.subscriptions.find(row => row.userId === 'target')).toMatchObject({ tier: 'PRO', endDate: null });
    expect(transactions.at(-1)).toEqual({ isolationLevel: 'Serializable' });
    expect((await call('target', 'GET', '/account/entitlements')).body).toMatchObject({ plan: 'PRO', planEnded: false });

    // Sending the same tier again renews an ended plan.
    expect((await call('lapsed', 'GET', '/account/entitlements')).body.plan).toBe('FREE');
    expect((await call('root', 'PATCH', '/admin/accounts/lapsed', { tier: 'PRO' })).status).toBe(200);
    expect(db.subscriptions.find(row => row.userId === 'lapsed')).toMatchObject({ tier: 'PRO', endDate: null });
    expect((await call('lapsed', 'GET', '/account/entitlements')).body.plan).toBe('PRO');

    // One audit line per change: ids and values only.
    const lines = log.mock.calls.map(([line]) => line).filter(line => typeof line === 'string' && line.includes('admin.account.update'));
    expect(lines).toHaveLength(2);
    expect(JSON.parse(lines[0])).toEqual({
      event: 'admin.account.update', actorId: 'root', targetId: 'target',
      before: { role: 'USER', tier: 'FREE' }, after: { role: 'USER', tier: 'PRO' }, subscriptionRenewed: true,
    });
    for (const line of lines) expect(line).not.toMatch(/@|example\.invalid|Person|stored-hash|Bearer|eyJ/);
  });

  test('every role and plan change is recorded: who, whose, old and new value, and when', async () => {
    person('root', 'SUPERADMIN');
    person('helper', 'ADMIN');
    person('target');
    expect((await call('root', 'PATCH', '/admin/accounts/target', { role: 'ADMIN', tier: 'PRO' })).status).toBe(200);
    expect((await call('root', 'PATCH', '/admin/accounts/target', { tier: 'PRO' })).status).toBe(200);   // renewed, nothing changed: no record
    expect((await call('root', 'PATCH', '/admin/accounts/target', { role: 'USER' })).status).toBe(200);
    expect((await call('helper', 'PATCH', '/admin/accounts/target', { role: 'ADMIN' })).status).toBe(403); // refused: no record
    const seen = await call('helper', 'GET', '/admin/changes');
    expect(seen.status).toBe(200);
    expect(seen.body).toMatchObject({ total: 3, page: 1, pageSize: 20 });
    expect(seen.body.items.map(row => [row.field, row.oldValue, row.newValue])).toEqual([['role', 'ADMIN', 'USER'], ['tier', 'FREE', 'PRO'], ['role', 'USER', 'ADMIN']]);
    for (const row of seen.body.items) {
      expect(row).toMatchObject({ actorId: 'root', actorEmail: 'root@example.invalid', targetId: 'target', targetEmail: 'target@example.invalid', createdAt: expect.any(String) });
    }
    // Readable by admins only, and there is no way to change or delete a record.
    expect((await call('target', 'GET', '/admin/changes')).status).toBe(403);
    expect((await call(null, 'GET', '/admin/changes')).status).toBe(401);
    for (const method of ['POST', 'PATCH', 'PUT', 'DELETE']) {
      expect((await call('root', method, '/admin/changes', method === 'DELETE' ? undefined : {})).status).toBe(404);
      expect((await call('root', method, '/admin/changes/' + seen.body.items[0].id, method === 'DELETE' ? undefined : {})).status).toBe(404);
    }
    expect(db.changes).toHaveLength(3);
    expect((await call('root', 'GET', '/admin/changes?pageSize=101')).status).toBe(400);
  });

  test('a role change applies from the database at once, with the token the person already has', async () => {
    person('root', 'SUPERADMIN');
    person('target');
    const before = 'raw:' + tokenFor('target');
    expect((await call(before, 'GET', '/admin/overview')).status).toBe(403);
    expect((await call('root', 'PATCH', '/admin/accounts/target', { role: 'ADMIN' })).body).toMatchObject({ id: 'target', role: 'ADMIN', tier: 'FREE' });
    expect(db.subscriptions).toHaveLength(0);
    expect((await call(before, 'GET', '/admin/overview')).status).toBe(200);
    expect((await call('root', 'PATCH', '/admin/accounts/target', { role: 'USER' })).status).toBe(200);
    expect((await call(before, 'GET', '/admin/overview')).status).toBe(403);
  });

  test('changes are validated', async () => {
    person('root', 'SUPERADMIN');
    person('target');
    const change = (id, data) => call('root', 'PATCH', '/admin/accounts/' + id, data).then(answer => answer.status);
    expect(await change('target', {})).toBe(400);
    expect(await change('target', { role: 'OWNER' })).toBe(400);
    expect(await change('target', { tier: 'GOLD' })).toBe(400);
    expect(await change('target', { role: 'ADMIN', email: 'new@example.invalid' })).toBe(400);
    expect(await change('target', { role: 'ADMIN', password: 'x' })).toBe(400);
    expect(await change('nobody', { role: 'ADMIN' })).toBe(404);
    expect(db.users.map(user => [user.role, user.tier])).toEqual([['SUPERADMIN', 'FREE'], ['USER', 'FREE']]);
  });

  test('nobody lowers their own role', async () => {
    person('root', 'SUPERADMIN');
    person('second', 'SUPERADMIN');
    for (const role of ['ADMIN', 'USER']) {
      const refused = await call('root', 'PATCH', '/admin/accounts/root', { role });
      expect(refused.status).toBe(403);
      expect(refused.body.message).toMatch(/own role/);
    }
    expect(db.users[0].role).toBe('SUPERADMIN');
    // Their own plan is not their role, so that is allowed.
    expect((await call('root', 'PATCH', '/admin/accounts/root', { role: 'SUPERADMIN', tier: 'PRO' })).status).toBe(200);
    expect(db.users[0]).toMatchObject({ role: 'SUPERADMIN', tier: 'PRO' });
  });

  test('the last super admin cannot be lowered', async () => {
    person('root', 'SUPERADMIN');
    person('second', 'SUPERADMIN');
    // With two, one may lower the other.
    expect((await call('root', 'PATCH', '/admin/accounts/second', { role: 'ADMIN' })).status).toBe(200);
    expect(db.users.map(user => user.role)).toEqual(['SUPERADMIN', 'ADMIN']);
    // Now `root` is the last one: not by themselves, and not by anyone else.
    expect((await call('root', 'PATCH', '/admin/accounts/root', { role: 'ADMIN' })).status).toBe(403);
    expect((await call('second', 'PATCH', '/admin/accounts/root', { role: 'USER' })).status).toBe(403);
    const service = app.get(AdminAccountsService);
    await expect(service.update('second', 'root', { role: 'ADMIN' })).rejects.toMatchObject({ status: 409 });
    await expect(service.update('second', 'root', { role: 'USER', tier: 'PRO' })).rejects.toMatchObject({ status: 409 });
    expect(db.users[0]).toMatchObject({ role: 'SUPERADMIN', tier: 'FREE' });
    expect(db.subscriptions).toHaveLength(0);
  });
});
