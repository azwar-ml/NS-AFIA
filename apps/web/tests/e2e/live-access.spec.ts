import { expect, test, type Browser, type Page } from '@playwright/test';

/**
 * Access rules, tried in a real browser as the five seeded test people against a real API and test database.
 * Skipped in the normal run. Needs the test version (scripts/start-test.ps1 -Prepare) and:
 *
 *   E2E_BASE_URL=http://localhost:3110  E2E_OUTBOX=<any folder>  E2E_SEEDED_PASSWORD=<from update/day/TEST_SIGN_IN.txt>
 */
const password = process.env.E2E_SEEDED_PASSWORD ?? '';
test.skip(!process.env.E2E_BASE_URL || !process.env.E2E_OUTBOX || !password, 'Needs a running test version and the seeded password.');
test.describe.configure({ mode: 'serial' });

const people = {
  free: 'free.test@example.com', investor: 'investor.test@example.com', ended: 'ended.test@example.com',
  admin: 'admin.test@example.com', owner: 'owner.test@example.com',
} as const;
type Who = keyof typeof people;
const origin = () => new URL(process.env.E2E_BASE_URL!).origin;

// One sign-in per person for the whole file: the API allows 10 password sign-ins a minute from one address.
const open = new Map<Who, Page>();
async function signIn(browser: Browser, who: Who): Promise<Page> {
  const earlier = open.get(who);
  if (earlier) return earlier;
  const page = await (await browser.newContext()).newPage();
  open.set(who, page);
  await page.goto('/login');
  await page.getByLabel('Email address').fill(people[who]);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(who === 'admin' || who === 'owner' ? /\/admin$/ : /\/dashboard$/);
  return page;
}
/** A request with this person's cookies, as their browser would send it. */
async function api(page: Page, method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path: string, data?: object) {
  const send = () => page.request.fetch('/api' + path, { method, data, headers: { Origin: origin() } });
  let response = await send();
  // The access time can run out in the middle of a test. The app then renews the session and asks again, and so does this helper.
  // A person who is really signed out still gets 401, because the renewal fails too.
  if (response.status() === 401 && (await page.request.post('/api/auth/refresh', { headers: { Origin: origin() } })).ok()) response = await send();
  let body: unknown = null;
  try { body = await response.json(); } catch { /* no body */ }
  return { status: response.status(), body: body as Record<string, unknown> | null };
}

test.afterAll(async () => { for (const page of open.values()) await page.context().close(); open.clear(); });

test('each person gets the plan and role the database holds', async ({ browser }) => {
  const expected: Record<Who, { role: string; plan: string }> = {
    free: { role: 'USER', plan: 'FREE' }, investor: { role: 'USER', plan: 'PRO' },
    ended: { role: 'USER', plan: 'FREE' },                       // the paid plan has ended, so Free rules apply
    admin: { role: 'ADMIN', plan: 'FREE' }, owner: { role: 'SUPERADMIN', plan: 'FREE' },
  };
  for (const who of Object.keys(people) as Who[]) {
    const page = await signIn(browser, who);
    const mine = await api(page, 'GET', '/account/entitlements');
    expect(mine.status, who).toBe(200);
    expect(mine.body, who).toMatchObject(expected[who]);
  }
});

test('Free and an ended plan cannot use a paid function; an Investor can', async ({ browser }) => {
  for (const who of ['free', 'ended'] as const) {
    const page = await signIn(browser, who);
    const refused = await api(page, 'POST', '/notes', { title: 'Not allowed', body: 'This must be refused.' });
    expect(refused.status, who).toBe(403);
    expect(refused.body, who).toMatchObject({ code: 'PLAN_FEATURE', feature: 'notes' });
  }
  const investor = await signIn(browser, 'investor');
  const created = await api(investor, 'POST', '/notes', { title: 'Access test note', body: 'Only the Investor test person may read this.' });
  expect(created.status).toBe(201);
  const id = String(created.body!.id);

  // Nobody else can read, change or delete it: the answer is the same as for an id that never existed.
  for (const who of ['free', 'ended', 'admin', 'owner'] as const) {
    const page = await signIn(browser, who);
    for (const method of ['GET', 'PATCH', 'DELETE'] as const) {
      const answer = await api(page, method, '/notes/' + id, method === 'PATCH' ? { title: 'Taken over' } : undefined);
      expect([403, 404], `${who} ${method}`).toContain(answer.status);
      expect(JSON.stringify(answer.body), `${who} ${method}`).not.toContain('Only the Investor');
    }
    const list = await api(page, 'GET', '/notes?q=Access test note');
    expect((list.body!.items as unknown[]).length, who).toBe(0);
    const exported = await api(page, 'GET', '/notes/export');
    expect(JSON.stringify(exported.body), who).not.toContain('Access test note');
  }
  expect((await api(investor, 'GET', '/notes/' + id)).status).toBe(200);
  expect((await api(investor, 'DELETE', '/notes/' + id)).status).toBe(204);
});

test('a watchlist belongs to one person', async ({ browser }) => {
  const investor = await signIn(browser, 'investor');
  await api(investor, 'DELETE', '/watchlist/ZZTEST');
  expect((await api(investor, 'POST', '/watchlist', { symbol: 'ZZTEST' })).status).toBe(201);
  const free = await signIn(browser, 'free');
  const theirs = await api(free, 'GET', '/watchlist');
  expect(JSON.stringify(theirs.body)).not.toContain('ZZTEST');
  expect((await api(free, 'DELETE', '/watchlist/ZZTEST')).status).toBe(404);
  expect(JSON.stringify((await api(investor, 'GET', '/watchlist')).body)).toContain('ZZTEST');
  expect((await api(investor, 'DELETE', '/watchlist/ZZTEST')).status).toBe(204);
});

test('a customer cannot open admin, in the page or in the API', async ({ browser }) => {
  for (const who of ['free', 'investor', 'ended'] as const) {
    const page = await signIn(browser, who);
    for (const path of ['/admin/overview', '/admin/accounts', '/admin/changes', '/admin/inquiries']) {
      expect((await api(page, 'GET', path)).status, `${who} ${path}`).toBe(403);
    }
    expect((await api(page, 'PATCH', '/admin/accounts/anything', { role: 'ADMIN' })).status, who).toBe(403);
    for (const path of ['/admin', '/admin/users', '/admin/changes', '/admin/inquiries', '/admin/system']) {
      await page.goto(path);
      await expect(page.getByText('This area is for administrators'), `${who} ${path}`).toBeVisible();
      await expect(page.getByRole('table')).toHaveCount(0);
    }
  }
});

test('an admin reads people and the record but cannot change a plan or a role', async ({ browser }) => {
  const admin = await signIn(browser, 'admin');
  const accounts = await api(admin, 'GET', '/admin/accounts?search=free.test');
  expect(accounts.status).toBe(200);
  const target = (accounts.body!.items as { id: string; email: string }[]).find(row => row.email === people.free)!;
  expect(JSON.stringify(accounts.body)).not.toMatch(/password|tokenHash|sessionVersion/);
  for (const change of [{ role: 'ADMIN' }, { tier: 'PRO' }, { role: 'SUPERADMIN' }]) {
    expect((await api(admin, 'PATCH', '/admin/accounts/' + target.id, change)).status).toBe(403);
  }
  await admin.goto('/admin/users');
  await expect(admin.getByRole('table')).toBeVisible();
  await expect(admin.getByText('Only a super administrator can change a plan or a role.')).toBeVisible();
  await expect(admin.getByRole('combobox', { name: /^Role for/ })).toHaveCount(0);
  expect((await api(admin, 'GET', '/admin/changes')).status).toBe(200);
});

test('a super admin changes a plan with a confirm step, and the change is recorded', async ({ browser }) => {
  const owner = await signIn(browser, 'owner');
  await owner.goto('/admin/users');
  await owner.getByPlaceholder('Search by name or email').fill('free.test');
  const row = owner.getByRole('row', { name: /free\.test@example\.com/ });
  await expect(row).toBeVisible();
  const plan = row.getByRole('combobox', { name: /^Plan for/ });
  await expect(plan).toHaveValue('FREE');

  // Cancel changes nothing.
  await plan.selectOption('PRO');
  await owner.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(plan).toHaveValue('FREE');

  await plan.selectOption('PRO');
  await expect(owner.getByRole('dialog')).toContainText('free.test@example.com');
  await owner.getByRole('dialog').getByRole('button', { name: 'Yes, change it' }).click();
  await expect(owner.getByText(/is now on the .* plan\./)).toBeVisible();
  await expect(plan).toHaveValue('PRO');

  // The person gets the new plan at their next request, without signing in again.
  const free = await signIn(browser, 'free');
  expect((await api(free, 'GET', '/account/entitlements')).body).toMatchObject({ plan: 'PRO' });

  await owner.goto('/admin/changes');
  const first = owner.getByRole('row').nth(1);
  await expect(first).toContainText('owner.test@example.com');
  await expect(first).toContainText('free.test@example.com');
  await expect(first).toContainText('Plan');

  // Put the test person back on Free, and check the own-role rule.
  const accounts = await api(owner, 'GET', '/admin/accounts?search=free.test');
  const target = (accounts.body!.items as { id: string; email: string }[]).find(item => item.email === people.free)!;
  expect((await api(owner, 'PATCH', '/admin/accounts/' + target.id, { tier: 'FREE' })).status).toBe(200);
  expect((await api(free, 'GET', '/account/entitlements')).body).toMatchObject({ plan: 'FREE' });
  const me = (await api(owner, 'GET', '/admin/accounts?search=owner.test')).body!.items as { id: string; email: string }[];
  const lowered = await api(owner, 'PATCH', '/admin/accounts/' + me.find(item => item.email === people.owner)!.id, { role: 'USER' });
  expect([403, 409]).toContain(lowered.status);
});

test('the admin home shows real counts and the date of the last price reading', async ({ browser }) => {
  const admin = await signIn(browser, 'admin');
  const overview = await api(admin, 'GET', '/admin/overview');
  expect(Number(overview.body!.totalUsers)).toBeGreaterThanOrEqual(5);
  // The page itself, not only the API: the count on the admin home is the number the database holds.
  await admin.goto('/admin');
  await expect(admin.getByRole('heading', { level: 1, name: 'Overview' })).toBeVisible();
  const users = admin.locator('.app-stat').filter({ hasText: 'All accounts' }).locator('.app-stat-value');
  await expect(users).toHaveText(new Intl.NumberFormat('en-US').format(Number(overview.body!.totalUsers)));
  const update = admin.locator('li').filter({ hasText: 'Last price update' });
  await expect(update).toContainText('Read from PSX');
  await expect(update).toContainText(/\d{1,2} \w{3} \d{4}/);
  await admin.goto('/admin/system');
  await expect(admin.getByRole('heading', { level: 1, name: 'System' })).toBeVisible();
  await admin.goto('/admin/inquiries');
  await expect(admin.getByRole('heading', { level: 1 })).toBeVisible();
});
