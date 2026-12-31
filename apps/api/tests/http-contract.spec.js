const { ValidationPipe } = require('@nestjs/common');
const { Test } = require('@nestjs/testing');
const { JwtService } = require('@nestjs/jwt');
const { ConfigModule } = require('@nestjs/config');
const { MailService } = require('../src/modules/auth/mail.service');
const { AuthModule } = require('../src/modules/auth/auth.module');
const { StocksModule } = require('../src/modules/market/stocks.module');
const { HealthModule } = require('../src/modules/health/health.module');
const { PrismaService } = require('../src/integrations/prisma/prisma.service');
const { StocksService } = require('../src/modules/market/stocks.service');
const { AppController } = require('../src/app.controller');
const { AppService } = require('../src/app.service');
const bcrypt = require('bcrypt');
const { sessionTable, settle } = require('./helpers/sessions');
const { AccountFlows } = require('../src/modules/auth/account-flows.service');

const users = new Map();
const challenges = new Map();
const mail = { assertConfigured: jest.fn(), send: jest.fn().mockResolvedValue(undefined) };
const challengeKey = record => record.userId + ":" + record.purpose;
const roleAccount = id => /^role-(USER|ADMIN|SUPERADMIN)$/.test(id) ?
  { id, role: id.slice(5), tier: 'FREE', email: id + '@example.invalid', sessionVersion: 0, subscription: null } : undefined;
let created = 0;
const prisma = {
  $queryRaw: jest.fn().mockResolvedValue([{ value: 1 }]),
  user: {
    // The API reads the role from the database on every request, so each test role has an account row: role-ADMIN, role-USER...
    findUnique: async ({ where }) => where.id ? (roleAccount(where.id) ?? [...users.values()].find(row=>row.id===where.id)) : users.get(where.email),
    findUniqueOrThrow: async ({where}) => [...users.values()].find(row=>row.id===where.id),
    update: async ({where,data}) => {
      const row=[...users.values()].find(x=>x.id===where.id);
      if(data.password)row.password=data.password;
      if(data.name!==undefined)row.name=data.name;
      if(data.authProfile)Object.assign(row.authProfile,data.authProfile.update);
      if(data.sessionVersion)row.sessionVersion+=data.sessionVersion.increment;
      return row;
    },
    create: async ({ data }) => {
      if (users.has(data.email)) throw new (require('@prisma/client').Prisma.PrismaClientKnownRequestError)('duplicate',{code:'P2002',clientVersion:'fixture'});
      const row = { ...data, authProfile:{emailVerifiedAt:null,termsAcceptedAt:null,...data.authProfile.create}, id: 'fixture-' + (++created), role: 'USER', tier: 'FREE', sessionVersion: 0, createdAt: new Date() };
      users.set(row.email, row);
      return row;
    },
  },
};
prisma.$transaction=async work=>Array.isArray(work)?Promise.all(work):work(prisma);
prisma.session=sessionTable(id=>roleAccount(id) ?? [...users.values()].find(row=>row.id===id));
const profileOf=where=>{
 const row=[...users.values()].find(user=>where.userId?user.id===where.userId:user.authProfile?.googleSubject===where.googleSubject);
 return row?.authProfile?{...row.authProfile,userId:row.id,user:row}:null;
};
prisma.authProfile={
 findUnique:async ({where})=>profileOf(where),
 findUniqueOrThrow:async ({where})=>{const found=profileOf(where);if(!found)throw new Error('not found');return found;},
 upsert:async ({where,update})=>{const row=[...users.values()].find(user=>user.id===where.userId);Object.assign(row.authProfile,update);return row.authProfile;},
};
prisma.user.findFirst=async ({where})=>[...users.values()].find(row=>row.email.toLowerCase()===where.email.equals.toLowerCase())??null;
prisma.user.count=async ()=>users.size;
// Only a registration that never had a password and never confirmed its email can be removed this way.
prisma.user.deleteMany=async ({where})=>{
 let count=0;
 for(const [key,row] of users){
  if(where.id&&row.id!==where.id)continue;
  if(where.createdAt&&!(row.createdAt<where.createdAt.lt))continue;
  if(row.password!==where.password||!row.authProfile?.pendingPassword||row.authProfile?.emailVerifiedAt)continue;
  users.delete(key);count++;
 }
 return {count};
};
prisma.user.delete=async ({where})=>{const row=[...users.values()].find(user=>user.id===where.id);users.delete(row.email);return row;};
prisma.verificationChallenge={
 findUnique:async ({where})=>challenges.get(challengeKey(where.userId_purpose)),
 upsert:async({where,create,update})=>{
  const key=challengeKey(where.userId_purpose);
  challenges.set(key,challenges.has(key)?{...challenges.get(key),...update}:{...create,attempts:0,consumedAt:null});
 },
 updateMany:async ({where,data})=>{
  const row=challenges.get(challengeKey(where));
  if(!row||row.consumedAt||row.expiresAt<=where.expiresAt.gt||row.attempts>=5||row.digest!==where.digest)return {count:0};
  row.attempts++; if(data.consumedAt)row.consumedAt=data.consumedAt; return {count:1};
 },
 deleteMany:async ({where})=>{for(const [key,row] of challenges)if(row.userId===where.userId&&row.purpose!==where.purpose?.not)challenges.delete(key);},
};
const stocks = mockStocks();
function mockStocks() {
  const mock = Object.fromEntries([
    'getKMI30Companies', 'getStockDetails', 'getAllCompaniesWithPagination', 'getMemoForStock',
    'syncHistoricalData', 'syncPSXHeader', 'auditAllShariah', 'getMarketNews', 'getMacroIndicators',
    'getNonCompliantCompanies', 'getScraperLogs', 'getLatencyLogs',
  ].map(name => [name, jest.fn().mockResolvedValue([])]));
  mock.getShariaStatus = jest.fn().mockResolvedValue({ total: 1, insufficientEvidence: 1, complianceRate: 0 });
  mock.syncLivePrices = StocksService.prototype.syncLivePrices;
  return mock;
}
let app, base, jwt;
beforeAll(async () => {
  process.env.JWT_SECRET = 'isolated-ephemeral-test-signing-secret';
  delete process.env.GEMINI_API_KEY;
  const module = await Test.createTestingModule({
    imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), AuthModule, StocksModule, HealthModule],
    controllers: [AppController],
    providers: [AppService],
  }).overrideProvider(PrismaService).useValue(prisma).overrideProvider(MailService).useValue(mail).overrideProvider(StocksService).useValue(stocks).compile();
  app = module.createNestApplication({ logger: false });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.enableCors({ origin: ['http://localhost:3100'], credentials: true });
  await app.listen(0, '127.0.0.1');
  base = 'http://127.0.0.1:' + app.getHttpServer().address().port;
  jwt = app.get(JwtService);
});
afterAll(async () => { await app?.close(); });

async function request(path, method = 'GET', role, data) {
  // A token names its person, its session and the person's session version. Role and plan come from the database.
  const sign = (id, options) => jwt.sign({ sub: id, sid: (prisma.session.rows.find(row => row.userId === id) ?? prisma.session.open(id)).id, sv: 0 }, options);
  const token = role && (role === 'expired' ? sign('role-ADMIN', { expiresIn: -1 }) : role === 'bad' ? 'invalid' : sign('role-' + role));
  const response = await fetch(base + path, {
    method, headers: {
      Origin: 'http://localhost:3100',
      ...(token && { Authorization: 'Bearer ' + token }),
      ...(data && { 'Content-Type': 'application/json' }),
    },
    body: data ? JSON.stringify(data) : undefined,
  });
  const body = await response.text();
  return { status: response.status, body, headers: response.headers };
}

test('registration requires verification, issues a cookie, and preserves password login and JWT protection', async () => {
  process.env.AUTH_V2_ENABLED='true';
  process.env.AUTH_CHALLENGE_SECRET='fixture-only-32-character-challenge-key';
  try {
    const input = { email: 'researcher@example.invalid', password: 'Fixture-Password-123', name: 'Fixture', terms:true };
    expect((await request('/auth/register', 'POST', undefined, { ...input, role: 'ADMIN' })).status).toBe(400);
    const register = await request('/auth/register', 'POST', undefined, input);
    expect(register.status).toBe(201);
    expect(register.headers.get('access-control-allow-origin')).toBe('http://localhost:3100');
    expect(JSON.parse(register.body)).toEqual({verificationRequired:true});
    expect(register.headers.get('set-cookie')).toBeNull();
    // Nothing typed at registration is stored as a password: the account only waits for its code.
    expect(users.get(input.email).authProfile.pendingPassword).toBe('WAITING_FOR_EMAIL_CODE');
    expect(users.get(input.email).password).not.toMatch(/^\$2/);
    // The name and the terms time are not stored yet either.
    expect(users.get(input.email).name).toBeNull();
    expect(users.get(input.email).authProfile.termsAcceptedAt).toBeNull();
    expect((await request('/auth/login','POST',undefined,{email:input.email,password:input.password})).status).toBe(401);
    await settle();
    expect(mail.send.mock.calls[0][0]).toBe(input.email);
    const code=mail.send.mock.calls[0][1].code;
    expect(mail.send.mock.calls[0][1]).toMatchObject({kind:'code',purpose:'VERIFY',minutes:10});
    expect(code).toMatch(/^\d{8}$/);
    const body={email:input.email,purpose:'VERIFY',code,password:input.password,name:'Fixture Person',terms:true};
    // The person who enters the code gives the name and accepts the terms. Without either, nothing is confirmed.
    expect((await request('/auth/challenge/verify','POST',undefined,{...body,name:undefined})).status).toBe(400);
    expect((await request('/auth/challenge/verify','POST',undefined,{...body,terms:false})).status).toBe(400);
    // A 6 digit code is no longer a code.
    expect((await request('/auth/challenge/verify','POST',undefined,{...body,code:code.slice(0,6)})).status).toBe(400);
    // The code alone is not enough: the password is set in this step, by the person who can read the mailbox.
    expect((await request('/auth/challenge/verify','POST',undefined,{email:input.email,purpose:'VERIFY',code})).status).toBe(400);
    const verify=await request('/auth/challenge/verify','POST',undefined,body);
    expect(verify.status).toBe(200);
    expect(JSON.parse(verify.body).user.role).toBe('USER');
    expect(users.get(input.email).name).toBe('Fixture Person');
    expect(users.get(input.email).authProfile.termsAcceptedAt).toBeInstanceOf(Date);
    const cookies=verify.headers.getSetCookie();
    expect(cookies).toHaveLength(2);
    for (const cookie of cookies) expect(cookie).toMatch(/HttpOnly/), expect(cookie).toMatch(/SameSite=Lax/), expect(cookie).toMatch(/Path=\//);
    const token=cookies.find(cookie=>cookie.startsWith('nsafia_session=')).match(/nsafia_session=([^;]+)/)[1];
    const claims=jwt.verify(token);
    // 15 minutes, and nothing about the person except their id.
    expect(claims.exp-claims.iat).toBe(900);
    expect(Object.keys(claims).sort()).toEqual(['exp','iat','sid','sub','sv']);
    // The refresh token is random and only its hash is stored.
    const refresh=cookies.find(cookie=>cookie.startsWith('nsafia_refresh=')).match(/nsafia_refresh=([^;]+)/)[1];
    expect(refresh).toMatch(/^[a-f0-9]{32}\.[A-Za-z0-9_-]{43}$/);
    expect(cookies.find(cookie=>cookie.startsWith('nsafia_refresh='))).toMatch(/Max-Age=2592000/);
    expect(prisma.session.rows.some(row=>row.tokenHash===refresh)).toBe(false);
    expect(prisma.session.rows.some(row=>row.tokenHash===require('node:crypto').createHash('sha256').update(refresh).digest('hex'))).toBe(true);
    expect((await request('/auth/challenge/verify','POST',undefined,body)).status).toBe(400);
    // Registering a known address answers exactly like a new one. Its owner gets a notice instead, and nothing is changed.
    mail.send.mockClear();
    const again = await request('/auth/register', 'POST', undefined, { ...input, password: 'Another-Password-456' });
    expect(again.status).toBe(201);
    expect(again.body).toBe(register.body);
    expect(again.headers.get('set-cookie')).toBeNull();
    await settle();
    expect(mail.send.mock.calls).toEqual([[input.email, { kind: 'account-exists' }]]);
    expect((await request('/auth/login', 'POST', undefined, { email: input.email, password: 'Another-Password-456' })).status).toBe(401);
    expect((await request('/auth/login', 'POST', undefined, { email: input.email, password: input.password })).status).toBe(200);
    expect((await request('/auth/login', 'POST', undefined, { email: input.email, password: 'bad' })).status).toBe(401);
    expect((await request('/stocks/admin/logs/latency', 'GET', 'expired')).status).toBe(401);
    expect((await request('/stocks/admin/logs/latency', 'GET', 'bad')).status).toBe(401);
  } finally { delete process.env.AUTH_V2_ENABLED; delete process.env.AUTH_CHALLENGE_SECRET; }
});

test.each([
 ['/','GET',undefined,200], ['/health','GET',undefined,200],
 ['/health/gemini-ping','GET',undefined,401], ['/health/gemini-ping','GET','USER',200],
 ['/stocks/kmi-30','GET',undefined,200], ['/stocks/all/paginated','GET',undefined,200],
 ['/stocks/TEST','GET',undefined,200], ['/stocks/TEST/memo','GET',undefined,401],
 ['/stocks/TEST/memo','GET','USER',200],
 ['/stocks/sync/live','POST','ADMIN',503], ['/stocks/sync/live','POST','USER',403],
 ['/stocks/sync/historical','POST','ADMIN',201], ['/stocks/sync/psx-header','POST','ADMIN',201],
 ['/stocks/audit/shariah','POST','ADMIN',201],
 ['/stocks/market/news','GET',undefined,200], ['/stocks/market/macro','GET',undefined,200],
 ['/stocks/shariah/summary','GET','USER',200], ['/stocks/shariah/summary','GET',undefined,401],
 ['/stocks/shariah/non-compliant','GET','USER',200],
 ['/stocks/admin/logs/scraper','GET','ADMIN',403], ['/stocks/admin/logs/scraper','GET','SUPERADMIN',200],
 ['/stocks/admin/logs/latency','GET','USER',403], ['/stocks/admin/logs/latency','GET','ADMIN',200],
])('%s %s with %s returns %s', async (path, method, role, expected) => {
 expect((await request(path, method, role)).status).toBe(expected);
});

test('health reports database failure and never marks Gemini online based on a key', async () => {
 prisma.$queryRaw.mockRejectedValueOnce(new Error('offline'));
 process.env.GEMINI_API_KEY = 'non-network-test-marker';
 try {
  const { body } = await request('/health');
  expect(JSON.parse(body)).toMatchObject({ status: 'UNHEALTHY', database: 'DISCONNECTED', gemini: { status: 'NOT_CHECKED' } });
 } finally { delete process.env.GEMINI_API_KEY; }
});

test('CORS omits an allow-origin header for a different origin', async () => {
  const response = await fetch(base + '/health', { headers: { Origin: 'http://localhost:9999' } });
  expect(response.status).toBe(200);
  expect(response.headers.get('access-control-allow-origin')).toBeNull();
  await response.text();
});

// ---------------------------------------------------------------------------------------------------------------
// Sessions, codes and Google. These use the account that the first test registered and confirmed.
describe('sessions and codes', () => {
  const email = 'researcher@example.invalid';
  let password = 'Fixture-Password-123';
  beforeAll(() => { process.env.AUTH_V2_ENABLED = 'true'; process.env.AUTH_CHALLENGE_SECRET = 'fixture-only-32-character-challenge-key'; });
  afterAll(() => { delete process.env.AUTH_V2_ENABLED; delete process.env.AUTH_CHALLENGE_SECRET; });
  beforeEach(() => mail.send.mockClear());

  const cookieOf = (response, name) => response.headers.getSetCookie().find(cookie => cookie.startsWith(name + '='))?.match(/=([^;]*)/)[1];
  async function send(path, method = 'GET', { cookies = {}, data, redirect } = {}) {
    const jar = Object.entries(cookies).filter(([, value]) => value).map(([name, value]) => name + '=' + value).join('; ');
    const response = await fetch(base + path, {
      method, redirect,
      headers: { Origin: 'http://localhost:3100', ...(jar && { Cookie: jar }), ...(data && { 'Content-Type': 'application/json' }) },
      body: data ? JSON.stringify(data) : undefined,
    });
    const text = await response.text();
    let body = null;
    try { body = text ? JSON.parse(text) : null; } catch { body = text; }
    return { status: response.status, body, location: response.headers.get('location'), raw: response.headers.getSetCookie(),
      session: cookieOf(response, 'nsafia_session'), refresh: cookieOf(response, 'nsafia_refresh') };
  }
  async function signIn() {
    const answer = await send('/auth/login', 'POST', { data: { email, password } });
    expect(answer.status).toBe(200);
    return { nsafia_session: answer.session, nsafia_refresh: answer.refresh };
  }
  const works = async session => (await send('/auth/session', 'GET', { cookies: { nsafia_session: session } })).status;
  const refresh = token => send('/auth/refresh', 'POST', { cookies: { nsafia_refresh: token } });

  test('the refresh token changes at each use, and an old one used later ends the whole session', async () => {
    const first = await signIn();
    const second = await refresh(first.nsafia_refresh);
    expect(second.status).toBe(200);
    expect(second.refresh).toBeTruthy();
    expect(second.refresh).not.toBe(first.nsafia_refresh);
    expect(await works(second.session)).toBe(200);

    // Another tab that still holds the token from a moment ago gets a new access token, and no second refresh token.
    const otherTab = await refresh(first.nsafia_refresh);
    expect(otherTab.status).toBe(200);
    expect(otherTab.session).toBeTruthy();
    expect(otherTab.refresh).toBeUndefined();
    expect(await works(otherTab.session)).toBe(200);

    // The same old token after the short allowance is a stolen copy: the session ends for everyone who holds it.
    const row = prisma.session.rows.find(session => session.rotatedAt && !session.revokedAt);
    row.rotatedAt = new Date(Date.now() - 31_000);
    const replay = await refresh(first.nsafia_refresh);
    expect(replay.status).toBe(401);
    expect(replay.raw.join(' ')).toMatch(/nsafia_refresh=;/);
    expect(row.revokedAt).toBeInstanceOf(Date);
    expect((await refresh(second.refresh)).status).toBe(401);
    expect(await works(second.session)).toBe(401);
  });

  test('a token that is several changes old also ends the session, and no session lives past 90 days', async () => {
    const first = await signIn();
    const second = await refresh(first.nsafia_refresh);
    const third = await refresh(second.refresh);
    expect(third.status).toBe(200);
    // The thief's copy is two changes behind: it matches neither the current token nor the one before it.
    const old = await refresh(first.nsafia_refresh);
    expect(old.status).toBe(401);
    expect((await refresh(third.refresh)).status).toBe(401);
    expect(await works(third.session)).toBe(401);

    const long = await signIn();
    const row = prisma.session.rows.at(-1);
    row.createdAt = new Date(Date.now() - 89 * 86_400_000);
    const nearEnd = await refresh(long.nsafia_refresh);
    expect(nearEnd.status).toBe(200);
    // The end of the session is not pushed past 90 days after sign-in.
    expect(row.expiresAt.getTime()).toBeLessThanOrEqual(row.createdAt.getTime() + 90 * 86_400_000);
    row.createdAt = new Date(Date.now() - 91 * 86_400_000);
    expect((await refresh(nearEnd.refresh)).status).toBe(401);
    expect(row.revokedAt).toBeInstanceOf(Date);
  });

  test('a stranger who registers an address first cannot choose its password', async () => {
    const victim = 'victim@example.invalid';
    const register = (secret, name) => send('/auth/register', 'POST', { data: { email: victim, password: secret, name, terms: true } });
    expect((await register('Attacker-Password-1', 'Attacker')).status).toBe(201);
    await settle();
    mail.send.mockClear();
    challenges.clear();                                   // the cooldown of the first code is over
    expect((await register('Victim-Password-22', 'Victim')).status).toBe(201);
    await settle();
    const code = mail.send.mock.calls.find(call => call[1].kind === 'code')[1].code;
    const verify = await send('/auth/challenge/verify', 'POST', { data: { email: victim, purpose: 'VERIFY', code, password: 'Victim-Password-22', name: 'Victim', terms: true } });
    expect(verify.status).toBe(200);
    // The name is the one given with the code, not the one the stranger typed first.
    expect(users.get(victim).name).toBe('Victim');
    const login = secret => send('/auth/login', 'POST', { data: { email: victim, password: secret } }).then(answer => answer.status);
    expect(await login('Attacker-Password-1')).toBe(401);
    expect(await login('Victim-Password-22')).toBe(200);
  });

  test('10 wrong codes in an hour pause codes for that person, and no new code is sent', async () => {
    const person = 'guessed@example.invalid';
    users.set(person, { id: 'guessed-1', email: person, password: await bcrypt.hash('Right-Password-123', 4), role: 'USER', tier: 'FREE', sessionVersion: 0, authProfile: { emailVerifiedAt: new Date() } });
    const ask = async () => {
      challenges.delete('guessed-1:SIGN_IN');
      mail.send.mockClear();
      await send('/auth/challenge/request', 'POST', { data: { email: person, purpose: 'SIGN_IN' } });
      await settle();
      return mail.send.mock.calls.find(call => call[1].kind === 'code')?.[1].code;
    };
    const tryCode = code => send('/auth/challenge/verify', 'POST', { data: { email: person, purpose: 'SIGN_IN', code } }).then(answer => answer.status);
    const other = code => (code === '00000000' ? '11111111' : '00000000');
    for (let round = 0; round < 2; round += 1) {
      const code = await ask();
      for (let attempt = 0; attempt < 5; attempt += 1) expect(await tryCode(other(code))).toBe(400);
    }
    // Paused: no new code goes out, and even a right code would be refused.
    expect(await ask()).toBeUndefined();
    expect(mail.send).not.toHaveBeenCalled();
    // The password still works, so the owner is not locked out.
    expect((await send('/auth/login', 'POST', { data: { email: person, password: 'Right-Password-123' } })).status).toBe(200);
  });

  test('20 wrong codes in 24 hours pause codes, also after the hour has passed and after a right code', async () => {
    const person = 'daily@example.invalid';
    users.set(person, { id: 'daily-1', email: person, password: await bcrypt.hash('Right-Password-123', 4), role: 'USER', tier: 'FREE', sessionVersion: 0, createdAt: new Date(), authProfile: { emailVerifiedAt: new Date() } });
    const counts = app.get(AccountFlows).wrongCodes;
    const ask = async () => {
      challenges.delete('daily-1:SIGN_IN');
      mail.send.mockClear();
      await send('/auth/challenge/request', 'POST', { data: { email: person, purpose: 'SIGN_IN' } });
      await settle();
      return mail.send.mock.calls.find(call => call[1].kind === 'code')?.[1].code;
    };
    const tryCode = code => send('/auth/challenge/verify', 'POST', { data: { email: person, purpose: 'SIGN_IN', code } }).then(answer => answer.status);
    const other = code => (code === '00000000' ? '11111111' : '00000000');
    const wrongRound = async () => { const code = await ask(); for (let attempt = 0; attempt < 5; attempt += 1) expect(await tryCode(other(code))).toBe(400); };
    await wrongRound();
    // A right code starts the hourly count again, but the count for 24 hours stays.
    expect(await tryCode(await ask())).toBe(200);
    expect(counts.get('daily-1')).toMatchObject({ count: 0, dayCount: 5 });
    await wrongRound();
    await wrongRound();
    expect(await ask()).toBeUndefined();                    // 10 in the hour: paused
    counts.get('daily-1').resetAt = Date.now() - 1;         // the hour passes
    await wrongRound();
    expect(counts.get('daily-1').dayCount).toBe(20);
    counts.get('daily-1').resetAt = Date.now() - 1;         // another hour passes: still paused, by the daily limit
    expect(await ask()).toBeUndefined();
    expect(mail.send).not.toHaveBeenCalled();
    counts.get('daily-1').dayResetAt = Date.now() - 1;      // the 24 hours pass
    expect(await tryCode(await ask())).toBe(200);
  });

  test('a password reset saves the new password and ends the old sessions in one database step', async () => {
    const before = await signIn();
    expect(await works(before.nsafia_session)).toBe(200);
    challenges.delete(users.get(email).id + ':RESET');
    mail.send.mockClear();
    await send('/auth/challenge/request', 'POST', { data: { email, purpose: 'RESET' } });
    await settle();
    const code = mail.send.mock.calls.find(call => call[1].kind === 'code')[1].code;
    // Every write of the reset is recorded with whether the transaction was open at that moment.
    const writes = [];
    let open = false;
    const realTransaction = prisma.$transaction, realUserUpdate = prisma.user.update, realSessions = prisma.session.updateMany;
    prisma.$transaction = async work => { if (Array.isArray(work)) return realTransaction(work); open = true; try { return await work(prisma); } finally { open = false; } };
    prisma.user.update = async input => { writes.push([input.data.password ? 'password' : input.data.sessionVersion ? 'session version' : 'other', open]); return realUserUpdate(input); };
    prisma.session.updateMany = async input => { if (input.data?.revokedAt) writes.push(['sessions ended', open]); return realSessions(input); };
    try {
      const newPassword = 'Reset-In-One-Step-77';
      const reset = await send('/auth/challenge/verify', 'POST', { data: { email, purpose: 'RESET', code, password: newPassword } });
      expect(reset.status).toBe(200);
      expect(writes).toEqual(expect.arrayContaining([['password', true], ['sessions ended', true], ['session version', true]]));
      expect(writes.every(([, inside]) => inside)).toBe(true);
      expect(await works(before.nsafia_session)).toBe(401);
      expect((await refresh(before.nsafia_refresh)).status).toBe(401);
      password = newPassword;
      expect((await send('/auth/login', 'POST', { data: { email, password } })).status).toBe(200);
    } finally { prisma.$transaction = realTransaction; prisma.user.update = realUserUpdate; prisma.session.updateMany = realSessions; }
  });

  test('a registration that is not confirmed ends after 24 hours, and the address starts again', async () => {
    const late = 'late@example.invalid';
    const register = name => send('/auth/register', 'POST', { data: { email: late, password: 'Some-Password-123', name, terms: true } });
    expect((await register('First Person')).status).toBe(201);
    await settle();
    const firstCode = mail.send.mock.calls.find(call => call[1].kind === 'code')[1].code;
    const firstId = users.get(late).id;
    users.get(late).createdAt = new Date(Date.now() - 24 * 3_600_000 - 1000);
    // After 24 hours the old code is refused and no new code is sent for the old registration.
    const confirm = code => send('/auth/challenge/verify', 'POST', { data: { email: late, purpose: 'VERIFY', code, password: 'Some-Password-123', name: 'Second Person', terms: true } });
    expect((await confirm(firstCode)).status).toBe(400);
    challenges.clear();
    mail.send.mockClear();
    await send('/auth/challenge/request', 'POST', { data: { email: late, purpose: 'VERIFY' } });
    await settle();
    expect(mail.send).not.toHaveBeenCalled();
    // Registering again removes the ended registration and starts a new one, with the same answer as always.
    expect((await register('Second Person')).status).toBe(201);
    await settle();
    expect(users.get(late).id).not.toBe(firstId);
    const code = mail.send.mock.calls.find(call => call[1].kind === 'code')[1].code;
    expect((await confirm(code)).status).toBe(200);
    expect(users.get(late)).toMatchObject({ name: 'Second Person' });
    // A confirmed account is never removed, however old it is.
    users.get(late).createdAt = new Date(Date.now() - 400 * 86_400_000);
    app.get(AccountFlows).sweptAt = 0;
    expect((await register('Third Person')).status).toBe(201);
    await settle();
    expect(users.get(late)).toMatchObject({ name: 'Second Person' });
  });

  test('two tabs that refresh at the same moment both stay signed in', async () => {
    const start = await signIn();
    const [a, b] = await Promise.all([refresh(start.nsafia_refresh), refresh(start.nsafia_refresh)]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect([a.refresh, b.refresh].filter(Boolean)).toHaveLength(1);
    expect(await works(a.session)).toBe(200);
    expect(await works(b.session)).toBe(200);
    expect((await refresh(a.refresh ?? b.refresh)).status).toBe(200);
  });

  test('a missing, invented or expired refresh token is refused with the same answer', async () => {
    const start = await signIn();
    const none = await send('/auth/refresh', 'POST');
    const invented = await refresh('not-a-real-token');
    prisma.session.rows.at(-1).expiresAt = new Date(Date.now() - 1000);
    const expired = await refresh(start.nsafia_refresh);
    expect([none.status, invented.status, expired.status]).toEqual([401, 401, 401]);
    expect(invented.body).toEqual(none.body);
    expect(expired.body).toEqual(none.body);
  });

  test('sign out ends one session, a password change ends the others, sign out everywhere ends all', async () => {
    const a = await signIn(), b = await signIn();
    expect((await send('/auth/logout', 'POST', { cookies: a })).status).toBe(204);
    expect(await works(a.nsafia_session)).toBe(401);
    expect((await refresh(a.nsafia_refresh)).status).toBe(401);
    expect(await works(b.nsafia_session)).toBe(200);

    const c = await signIn();
    const sessions = await send('/account/sessions', 'GET', { cookies: b });
    expect(sessions.body.filter(row => row.current)).toHaveLength(1);
    expect(JSON.stringify(sessions.body)).not.toMatch(/tokenHash|previousHash|userId/);
    const wrong = await send('/account/password', 'POST', { cookies: b, data: { currentPassword: 'Not-The-Password-1', newPassword: 'Changed-Password-456' } });
    expect(wrong.status).toBe(403);
    expect((await send('/account/password', 'POST', { cookies: b, data: { currentPassword: password, newPassword: 'short1' } })).status).toBe(400);
    const changed = await send('/account/password', 'POST', { cookies: b, data: { currentPassword: password, newPassword: 'Changed-Password-456' } });
    expect(changed.status).toBe(204);
    password = 'Changed-Password-456';
    // The browser that changed the password stays signed in with its new access token. Every other one is out.
    expect(await works(changed.session)).toBe(200);
    expect(await works(b.nsafia_session)).toBe(401);
    expect(await works(c.nsafia_session)).toBe(401);
    expect((await refresh(c.nsafia_refresh)).status).toBe(401);
    await settle();
    expect(mail.send.mock.calls).toContainEqual([email, { kind: 'password-changed' }]);

    const d = await signIn();
    expect((await send('/auth/logout-all', 'POST', { cookies: { nsafia_session: changed.session } })).status).toBe(204);
    expect(await works(changed.session)).toBe(401);
    expect(await works(d.nsafia_session)).toBe(401);
    expect((await refresh(d.nsafia_refresh)).status).toBe(401);
    expect((await send('/auth/logout-all', 'POST')).status).toBe(401);
  });

  test('one person cannot end or read another person\'s session', async () => {
    const mine = await signIn();
    const theirs = prisma.session.open('role-USER');
    expect((await send('/account/sessions/' + theirs.id, 'DELETE', { cookies: mine })).status).toBe(404);
    expect(theirs.revokedAt).toBeNull();
    const listed = await send('/account/sessions', 'GET', { cookies: mine });
    expect(listed.body.map(row => row.id)).not.toContain(theirs.id);
    expect((await send('/account/sessions', 'GET')).status).toBe(401);
  });

  test('a code asked for an unknown address gets the same answer and sends nothing', async () => {
    const known = await send('/auth/challenge/request', 'POST', { data: { email, purpose: 'RESET' } });
    const unknown = await send('/auth/challenge/request', 'POST', { data: { email: 'nobody@example.invalid', purpose: 'RESET' } });
    expect([known.status, unknown.status]).toEqual([202, 202]);
    expect(unknown.body).toEqual(known.body);
    await settle();
    expect(mail.send.mock.calls.map(call => call[0])).toEqual([email]);
    // A second request inside one minute sends no second email.
    await send('/auth/challenge/request', 'POST', { data: { email, purpose: 'RESET' } });
    await settle();
    expect(mail.send).toHaveBeenCalledTimes(1);
  });

  test('a code stops after 5 wrong tries, ends after 10 minutes and works once', async () => {
    const userId = users.get(email).id;
    const stored = () => challenges.get(userId + ':SIGN_IN');
    const ask = async () => {
      challenges.delete(userId + ':SIGN_IN');
      mail.send.mockClear();
      await send('/auth/challenge/request', 'POST', { data: { email, purpose: 'SIGN_IN' } });
      await settle();
      return mail.send.mock.calls.find(call => call[1].kind === 'code')[1].code;
    };
    const tryCode = code => send('/auth/challenge/verify', 'POST', { data: { email, purpose: 'SIGN_IN', code } });
    const other = code => (code === '00000000' ? '11111111' : '00000000');

    let code = await ask();
    expect(stored().expiresAt.getTime() - stored().sentAt.getTime()).toBe(10 * 60_000);
    expect(stored().digest).not.toContain(code);
    for (let attempt = 0; attempt < 5; attempt += 1) expect((await tryCode(other(code))).status).toBe(400);
    const blocked = await tryCode(code);
    expect(blocked.status).toBe(400);
    expect(blocked.session).toBeUndefined();

    code = await ask();
    stored().expiresAt = new Date(Date.now() - 1000);
    expect((await tryCode(code)).status).toBe(400);

    code = await ask();
    const accepted = await tryCode(code);
    expect(accepted.status).toBe(200);
    expect(await works(accepted.session)).toBe(200);
    const again = await tryCode(code);
    expect(again.status).toBe(400);
    expect(again.body).toEqual(blocked.body);
  });

  test('10 wrong passwords pause that address, also for the right password, and other addresses are not touched', async () => {
    const victim = 'paused@example.invalid';
    users.set(victim, { id: 'paused-1', email: victim, password: await bcrypt.hash('Right-Password-123', 4), role: 'USER', tier: 'FREE', sessionVersion: 0, authProfile: { emailVerifiedAt: new Date() } });
    const attempt = (address, secret) => send('/auth/login', 'POST', { data: { email: address, password: secret } });
    for (let count = 0; count < 10; count += 1) expect((await attempt(victim, 'Wrong-Password-' + count)).status).toBe(401);
    expect((await attempt(victim, 'Right-Password-123')).status).toBe(429);
    // An address with no account is paused in the same way, so the pause tells a stranger nothing.
    for (let count = 0; count < 10; count += 1) expect((await attempt('ghost@example.invalid', 'Wrong-Password-' + count)).status).toBe(401);
    expect((await attempt('ghost@example.invalid', 'Wrong-Password-x')).status).toBe(429);
    expect((await attempt(email, password)).status).toBe(200);
  });

  test('deleting the account needs the password and the word DELETE', async () => {
    const mine = await signIn();
    const remove = data => send('/account/delete', 'POST', { cookies: mine, data });
    expect((await remove({ password, confirm: 'delete' })).status).toBe(400);
    expect((await remove({ password: 'Not-The-Password-1', confirm: 'DELETE' })).status).toBe(403);
    expect(users.has(email)).toBe(true);
    expect((await remove({ password, confirm: 'DELETE' })).status).toBe(204);
    expect(users.has(email)).toBe(false);
    expect(await works(mine.nsafia_session)).toBe(401);
  });

  describe('Google sign-in with a fake Google', () => {
    const { generateKeyPairSync, createSign } = require('node:crypto');
    const google = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const stranger = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const part = value => Buffer.from(JSON.stringify(value)).toString('base64url');
    const idToken = (claims, key = google.privateKey) => {
      const body = part({ alg: 'RS256', kid: 'fake-key', typ: 'JWT' }) + '.' + part(claims);
      return body + '.' + createSign('RSA-SHA256').update(body).sign(key).toString('base64url');
    };
    const settings = ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REDIRECT_URI', 'WEB_URL'];
    let nextIdentity = null, realFetch;
    beforeAll(() => {
      process.env.GOOGLE_CLIENT_ID = 'fake-client';
      process.env.GOOGLE_CLIENT_SECRET = 'fake-secret-for-tests';
      process.env.GOOGLE_REDIRECT_URI = 'http://localhost:3100/api/auth/google/callback';
      process.env.WEB_URL = 'http://localhost:3100';
      realFetch = global.fetch;
      // Only the two Google addresses are replaced. Nothing leaves this machine.
      global.fetch = async (address, options) => {
        const url = String(address);
        if (url.startsWith('https://oauth2.googleapis.com/token')) return Response.json({ id_token: nextIdentity });
        if (url.startsWith('https://www.googleapis.com/oauth2/v3/certs')) return Response.json({ keys: [{ ...google.publicKey.export({ format: 'jwk' }), kid: 'fake-key' }] });
        if (!url.startsWith(base)) throw new Error('A test tried to reach the network');
        return realFetch(address, options);
      };
    });
    afterAll(() => { global.fetch = realFetch; for (const name of settings) delete process.env[name]; });

    /** Starts at our API like a browser does, then comes back from the fake Google with the identity it built. */
    async function viaGoogle(identity, { terms = true, key, breakState = false } = {}) {
      const start = await realFetch(base + '/auth/google/start' + (terms ? '?terms=accepted' : ''), { redirect: 'manual' });
      const target = new URL(start.headers.get('location'));
      const proof = cookieOf(start, 'nsafia_oauth');
      await start.text();
      nextIdentity = idToken({ iss: 'https://accounts.google.com', aud: 'fake-client', exp: Math.floor(Date.now() / 1000) + 300,
        nonce: target.searchParams.get('nonce'), email_verified: true, ...identity }, key);
      const state = breakState ? 'another-state' : target.searchParams.get('state');
      return { target, answer: await send('/auth/google/callback?code=fake-code&state=' + state, 'GET', { cookies: { nsafia_oauth: proof }, redirect: 'manual' }) };
    }

    test('it is hidden until its keys exist, and when outside services are switched off', async () => {
      expect((await send('/auth/google/status')).body).toEqual({ available: true });
      process.env.NS_AFIA_DISABLE_EXTERNAL_PROVIDERS = 'true';
      try {
        expect((await send('/auth/google/status')).body).toEqual({ available: false });
        expect((await send('/auth/google/start', 'GET', { redirect: 'manual' })).status).toBe(503);
      } finally { delete process.env.NS_AFIA_DISABLE_EXTERNAL_PROVIDERS; }
      const secret = process.env.GOOGLE_CLIENT_SECRET;
      delete process.env.GOOGLE_CLIENT_SECRET;
      try { expect((await send('/auth/google/status')).body).toEqual({ available: false }); }
      finally { process.env.GOOGLE_CLIENT_SECRET = secret; }
    });

    test('a new person who accepted the terms gets an account and a session', async () => {
      const { target, answer } = await viaGoogle({ sub: 'google-1', email: 'Google.Person@example.invalid', name: 'Google Person' });
      expect(target.origin + target.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
      expect(target.searchParams.get('code_challenge_method')).toBe('S256');
      expect(answer.status).toBe(302);
      expect(answer.location).toBe('http://localhost:3100/onboarding');
      expect(await works(answer.session)).toBe(200);
      expect(answer.refresh).toBeTruthy();
      const stored = users.get('google.person@example.invalid');
      expect(stored.authProfile.googleSubject).toBe('google-1');
      // No password sign-in exists for this account.
      expect((await send('/auth/login', 'POST', { data: { email: stored.email, password: 'GOOGLE_IDENTITY_ONLY' } })).status).toBe(401);
      // The second visit signs the same person in.
      const back = await viaGoogle({ sub: 'google-1', email: 'google.person@example.invalid' }, { terms: false });
      expect(back.answer.location).toBe('http://localhost:3100/onboarding');
      expect(await works(back.answer.session)).toBe(200);
    });

    test.each([
      ['the terms were not accepted', { sub: 'google-2', email: 'second@example.invalid' }, { terms: false }],
      ['the state does not match', { sub: 'google-3', email: 'third@example.invalid' }, { breakState: true }],
      ['the reply is for another visit (nonce)', { sub: 'google-4', email: 'fourth@example.invalid', nonce: 'someone-elses' }, {}],
      ['the email is not confirmed by Google', { sub: 'google-5', email: 'fifth@example.invalid', email_verified: false }, {}],
      ['the token is for another application', { sub: 'google-6', email: 'sixth@example.invalid', aud: 'another-client' }, {}],
      ['the token has run out', { sub: 'google-7', email: 'seventh@example.invalid', exp: 1 }, {}],
      ['the token is signed by someone else', { sub: 'google-8', email: 'eighth@example.invalid' }, { key: stranger.privateKey }],
      ['the address already has a password account', { sub: 'google-9', email: 'paused@example.invalid' }, {}],
    ])('no account and no session when %s', async (_reason, identity, options) => {
      const before = users.size, sessionsBefore = prisma.session.rows.length;
      const { answer } = await viaGoogle(identity, options);
      expect(answer.status).toBe(302);
      expect(answer.location).toBe('http://localhost:3100/login?oauth=failed');
      expect(answer.session).toBeUndefined();
      expect(answer.refresh).toBeUndefined();
      expect(users.size).toBe(before);
      expect(prisma.session.rows.length).toBe(sessionsBefore);
    });
  });
});
