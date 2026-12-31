import { expect, test, type Page, type Route } from '@playwright/test';

// The sign-in pages, with the API played by the test. No real account service is contacted.
type Reply = { status: number; json?: unknown; body?: string; delay?: number } | 'abort';
const signedOut: Reply = { status: 401, json: { statusCode: 401, message: 'Unauthorized' } };
const reader = { id: 'test-reader', email: 'reader@example.com', name: 'Reader', role: 'USER', tier: 'FREE' };
const pages = ['login', 'register', 'verify-email', 'forgot-password', 'reset-password', 'passwordless'];

/** Answers every /api call. Paths not listed act like a signed-out visitor with Google switched off. */
async function playApi(page: Page, replies: Record<string, Reply> = {}) {
  const calls: { path: string; body: unknown }[] = [];
  await page.route('**/api/**', async (route: Route) => {
    const path = new URL(route.request().url()).pathname.replace(/^\/api/, '');
    calls.push({ path, body: route.request().postDataJSON() });
    const reply = replies[path] ?? (path === '/auth/google/status' ? { status: 200, json: { available: false } } : signedOut);
    if (reply === 'abort') return route.abort('connectionrefused');
    if (reply.delay) await new Promise(resolve => setTimeout(resolve, reply.delay));
    if (reply.body !== undefined) return route.fulfill({ status: reply.status, contentType: 'text/plain', body: reply.body });
    return route.fulfill({ status: reply.status, json: reply.json });
  });
  return calls;
}

/** Opens a page and waits until React handles the form: the main button is disabled until then. */
async function open(page: Page, path: string, button: string) {
  await page.goto(path);
  await expect(page.getByRole('button', { name: button, exact: true })).toBeEnabled();
}

async function signIn(page: Page) {
  await page.getByLabel('Email address').fill('reader@example.com');
  await page.getByLabel('Password', { exact: true }).fill('Typed-Secret-4821');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

const box = async (page: Page, selector: string) => JSON.stringify(await page.locator(selector).boundingBox());

for (const width of [360, 1440]) {
  test(`every sign-in page fits ${width}px, with labelled fields at least 48px high`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await playApi(page);
    for (const path of pages) {
      await page.goto(`/${path}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.getByLabel('Email address')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `/${path} scrolls sideways`).toBeLessThanOrEqual(0);
      const fields = page.locator('main form input:not([type=checkbox])');
      expect(await fields.count()).toBeGreaterThan(0);
      for (const field of await fields.all()) {
        expect((await field.boundingBox())?.height, `/${path} field height`).toBeGreaterThanOrEqual(48);
        // Every field has a name a screen reader can say.
        expect(await field.evaluate((input: HTMLInputElement) => Boolean(input.labels?.length || input.getAttribute('aria-label'))), `/${path} field label`).toBe(true);
      }
      const main = page.getByRole('button', { name: /^(Sign in|Create account|Send code|Update password|Verify code)$/ });
      expect((await main.boundingBox())?.height).toBeGreaterThanOrEqual(48);
    }
  });
}

test('wide screens show the dark panel with a readable heading in both themes; phones show the brand and the form', async ({ page }) => {
  await playApi(page);
  for (const theme of ['light', 'dark']) {
    await page.addInitScript(value => localStorage.setItem('nsafia-site-theme', value), theme);
    await page.goto('/login');
    // A direct visit applies the saved theme by itself.
    expect(await page.evaluate(() => document.documentElement.dataset.siteTheme ?? 'dark')).toBe(theme);
    const title = page.locator('.auth-panel-title');
    await expect(title).toBeVisible();
    await expect(title).toHaveCSS('color', 'rgb(243, 247, 236)');
    const lines = await title.evaluate(element => Math.round(element.getBoundingClientRect().height / parseFloat(getComputedStyle(element).lineHeight)));
    expect(lines).toBeLessThanOrEqual(2);
    await expect(page.locator('.auth-points li')).toHaveCount(3);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/login');
  await expect(page.locator('.auth-panel')).toBeHidden();
  await expect(page.getByRole('link', { name: 'NS-AFIA home' })).toHaveAttribute('href', '/');
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeInViewport();
});

test('the theme button on a sign-in page changes and saves the theme', async ({ page }) => {
  await playApi(page);
  await open(page, '/login', 'Sign in');
  await page.getByRole('button', { name: 'Use light theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-site-theme', 'light');
  expect(await page.evaluate(() => localStorage.getItem('nsafia-site-theme'))).toBe('light');
  await expect(page.getByRole('button', { name: 'Use dark theme' })).toBeVisible();
});

test('login offers Google only when the API says it is ready, and never Apple', async ({ page }) => {
  await playApi(page, { '/auth/google/status': { status: 200, json: { available: true } } });
  await open(page, '/login', 'Sign in');
  const google = page.getByRole('link', { name: 'Continue with Google' });
  await expect(google).toHaveAttribute('href', /\/auth\/google\/start$/);
  await expect(google.locator('svg path')).toHaveCount(4);
  await expect(page.getByText(/apple/i)).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Email me a sign-in code' })).toHaveAttribute('href', '/passwordless');
  await expect(page.getByRole('link', { name: 'Forgot password?' })).toHaveAttribute('href', '/forgot-password');
  // With Google ready the page is not in the "opening soon" state: the note keeps its room but is not shown or read out.
  await expect(page.getByText('Accounts are opening soon.')).toBeHidden();
  await expect(page.getByRole('status')).toHaveCount(0);
});

test('login hides Google when it is not ready', async ({ page }) => {
  await playApi(page);
  await open(page, '/login', 'Sign in');
  await expect(page.getByRole('link', { name: 'Email me a sign-in code' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Continue with Google' })).toHaveCount(0);
});

test('register lets Google start only after the terms are accepted', async ({ page }) => {
  await playApi(page, { '/auth/google/status': { status: 200, json: { available: true } } });
  await open(page, '/register', 'Create account');
  const google = page.locator('a.auth-alt', { hasText: 'Continue with Google' });
  await expect(google).toHaveAttribute('aria-disabled', 'true');
  await expect(google).not.toHaveAttribute('href');
  await page.getByRole('checkbox').check();
  await expect(google).toHaveAttribute('href', /\/auth\/google\/start\?terms=accepted$/);
});

test('the show password button is a real toggle', async ({ page }) => {
  await playApi(page);
  await open(page, '/login', 'Sign in');
  const password = page.getByLabel('Password', { exact: true });
  const toggle = page.getByRole('button', { name: 'Show password' });
  await password.fill('Typed-Secret-4821');
  await expect(password).toHaveAttribute('type', 'password');
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await toggle.click();
  await expect(password).toHaveAttribute('type', 'text');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(password).toHaveValue('Typed-Secret-4821');
  await toggle.press('Enter');
  await expect(password).toHaveAttribute('type', 'password');
  const size = await toggle.boundingBox();
  expect(Math.min(size?.width ?? 0, size?.height ?? 0)).toBeGreaterThanOrEqual(44);
});

test('login keyboard order: email, password, show, forgot, sign in', async ({ page }) => {
  await playApi(page);
  await open(page, '/login', 'Sign in');
  const email = page.getByLabel('Email address');
  await email.focus();
  await expect(email).toHaveAttribute('autocomplete', 'username');
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Password', { exact: true })).toBeFocused();
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('autocomplete', 'current-password');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Show password' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Forgot password?' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Email me a sign-in code' })).toBeFocused();
});

test('a wrong email or password is explained calmly and moves nothing', async ({ page }) => {
  const calls = await playApi(page, { '/auth/login': { status: 401, json: { statusCode: 401, message: 'Invalid credentials', error: 'Unauthorized' } } });
  await page.addInitScript(() => localStorage.setItem('nsafia-site-theme', 'light'));
  await open(page, '/login', 'Sign in');
  const before = [await box(page, '#auth-email'), await box(page, 'main form button[type=submit]')];
  await signIn(page);
  const alert = page.locator('main').getByRole('alert');
  await expect(alert).toHaveText('That email or password is not right. Check both and try again.');
  await expect(alert).not.toContainText(/401|Unauthorized|Invalid credentials/);
  // Readable in the light theme: the page's ink colour on its surface colour.
  await expect(alert).toHaveCSS('color', 'rgb(19, 40, 33)');
  await expect(alert).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  expect([await box(page, '#auth-email'), await box(page, 'main form button[type=submit]')]).toEqual(before);
  expect(calls.find(call => call.path === '/auth/login')?.body).toEqual({ email: 'reader@example.com', password: 'Typed-Secret-4821' });
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeEnabled();
});

test('too many attempts asks the visitor to wait a few minutes', async ({ page }) => {
  await playApi(page, { '/auth/login': { status: 429, json: { statusCode: 429, message: 'ThrottlerException: Too Many Requests' } } });
  await open(page, '/login', 'Sign in');
  await signIn(page);
  await expect(page.locator('main').getByRole('alert')).toHaveText('Too many attempts. Please wait a few minutes, then try again.');
  await expect(page.locator('main').getByRole('alert')).not.toContainText(/429|Throttler/);
});

for (const [name, reply] of [['does not answer', 'abort'], ['is off behind the site (bare 500)', { status: 500, body: 'Internal Server Error' }], ['answers 503', { status: 503, json: { statusCode: 503, message: 'Service Unavailable' } }]] as [string, Reply][]) {
  test(`when the API ${name}, the page says accounts are opening soon and the form stays usable`, async ({ page }) => {
    await playApi(page, { '/auth/session': reply, '/auth/google/status': reply, '/auth/login': reply });
    await open(page, '/login', 'Sign in');
    // Said before anything is typed, as a status, not an error, and above the first field.
    const soon = page.getByRole('status').filter({ hasText: 'Accounts are opening soon.' });
    await expect(soon).toBeVisible();
    expect((await soon.boundingBox())!.y).toBeLessThan((await page.getByLabel('Email address').boundingBox())!.y);
    await signIn(page);
    const alert = page.locator('main').getByRole('alert');
    await expect(alert).toContainText('Accounts are opening soon.');
    await expect(alert).not.toContainText(/\b[45]\d\d\b|Network Error|Internal Server|Unavailable|ECONN|axios| at /i);
    await expect(page.getByLabel('Email address')).toBeEditable();
    await expect(page.getByLabel('Email address')).toHaveValue('reader@example.com');
    await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeEnabled();
    await expect(page.getByRole('link', { name: 'Continue with Google' })).toHaveCount(0);
  });
}

test('while signing in, the button shows progress and cannot be pressed twice', async ({ page }) => {
  const calls = await playApi(page, { '/auth/login': { status: 401, json: { statusCode: 401, message: 'Invalid credentials' }, delay: 1500 } });
  await open(page, '/login', 'Sign in');
  await signIn(page);
  const working = page.getByRole('button', { name: 'Signing in…' });
  await expect(working).toBeDisabled();
  await expect(working).toHaveAttribute('aria-busy', 'true');
  await expect(page.locator('main').getByRole('alert')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeEnabled();
  expect(calls.filter(call => call.path === '/auth/login')).toHaveLength(1);
});

test('a successful sign-in goes to the page named in ?next=', async ({ page }) => {
  await playApi(page, { '/auth/login': { status: 200, json: { user: reader } } });
  await open(page, '/login?next=%2Fnews', 'Sign in');
  const [request] = await Promise.all([page.waitForRequest(next => new URL(next.url()).pathname === '/news'), signIn(page)]);
  expect(new URL(request.url()).host).toBe(new URL(page.url()).host);
  await expect(page.locator('main').getByRole('alert')).toHaveCount(0);
});

test('a successful sign-in with no ?next= goes to the dashboard, and an address outside the app is ignored', async ({ page }) => {
  await playApi(page, { '/auth/login': { status: 200, json: { user: reader } } });
  await open(page, '/login?next=https%3A%2F%2Fexample.com%2F', 'Sign in');
  await Promise.all([page.waitForRequest(next => new URL(next.url()).pathname === '/dashboard'), signIn(page)]);
});

for (const path of ['register', 'reset-password']) {
  test(`/${path} ticks each password rule as it is met, in words as well as an icon`, async ({ page }) => {
    await playApi(page);
    await open(page, `/${path}`, path === 'register' ? 'Create account' : 'Update password');
    const password = page.getByLabel('New password', { exact: true });
    const rule = (id: string) => page.locator(`[data-rule=${id}]`);
    // The API's rules: 10 or more characters, a letter, a number. Its 72-byte limit is said only when it is broken.
    await expect(page.getByRole('list', { name: 'Password rules' }).getByRole('listitem')).toHaveCount(3);
    await expect(rule('limit')).toHaveCount(0);
    for (const id of ['length', 'letter', 'number', 'match']) await expect(rule(id)).toContainText('Not met yet:');
    await expect(rule('match')).toContainText('Type the same password again');
    await expect(password).toHaveAttribute('autocomplete', 'new-password');
    await password.pressSequentially('abc');
    await expect(rule('letter')).toContainText('Met:');
    await expect(rule('letter')).toHaveAttribute('data-met', 'true');
    await expect(rule('length')).toContainText('Not met yet:');
    await expect(rule('number')).toContainText('Not met yet:');
    await password.pressSequentially('defghij');
    await expect(rule('length')).toContainText('Met:');
    await expect(rule('number')).toContainText('Not met yet:');
    await password.pressSequentially('4');
    for (const id of ['length', 'letter', 'number']) await expect(rule(id)).toHaveAttribute('data-met', 'true');
    await expect(rule('number').locator('svg')).toBeVisible();
    const confirm = page.getByLabel('Confirm password', { exact: true });
    await confirm.fill('abcdefghij');
    await expect(rule('match')).toContainText('Not met yet:');
    // Different passwords are never described as matching.
    await expect(rule('match')).toContainText('The passwords do not match yet');
    await expect(rule('match')).not.toContainText('Both passwords match');
    await expect(rule('match')).toHaveAttribute('data-met', 'wrong');
    await confirm.fill('abcdefghij4');
    await expect(rule('match')).toContainText('Met:');
    await expect(rule('match')).toContainText('Both passwords match');
    // Removing the number unticks its rule again.
    await password.fill('abcdefghij');
    await expect(rule('number')).toContainText('Not met yet:');
    await expect(rule('match')).toContainText('Not met yet:');
    // 40 accented letters are 80 bytes: over the limit, so the limit is now said.
    await password.fill('é'.repeat(40) + '4');
    await expect(rule('limit')).toContainText('This password is too long.');
  });
}

for (const path of pages) {
  test(`/${path} says accounts are opening soon above the first field, and nothing moves when it appears`, async ({ page }) => {
    await playApi(page, { '/auth/session': 'abort', '/auth/google/status': { status: 503, json: { statusCode: 503, message: 'Service Unavailable' }, delay: 600 } });
    await page.goto(`/${path}`);
    const email = page.getByLabel('Email address');
    await expect(email).toBeVisible();
    const before = await box(page, '#auth-email');
    const soon = page.getByRole('status').filter({ hasText: 'Accounts are opening soon.' });
    await expect(soon).toBeVisible();
    expect(await box(page, '#auth-email')).toBe(before);
    expect((await soon.boundingBox())!.y).toBeLessThan((await email.boundingBox())!.y);
    // The form stays usable.
    await expect(email).toBeEditable();
  });
}

test('register sends the same fields as before and moves on to the code page', async ({ page }) => {
  const calls = await playApi(page, { '/auth/register': { status: 201, json: { accepted: true } } });
  await open(page, '/register', 'Create account');
  await page.getByLabel('Full name').fill('Reader');
  await page.getByLabel('Email address').fill('reader@example.com');
  await page.getByLabel('New password', { exact: true }).fill('abcdefghij4');
  await page.getByLabel('Confirm password', { exact: true }).fill('abcdefghij4');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page).toHaveURL(/\/verify-email$/);
  expect(calls.find(call => call.path === '/auth/register')?.body).toEqual({ email: 'reader@example.com', password: 'abcdefghij4', name: 'Reader', terms: true });
  // The code page remembers the address.
  await expect(page.getByLabel('Email address')).toHaveValue('reader@example.com');
  await expect(page.getByRole('group', { name: 'Eight-digit code' }).getByRole('textbox')).toHaveCount(8);
});

test('the code page asks for a code, then shows the eight boxes', async ({ page }) => {
  const calls = await playApi(page, { '/auth/challenge/request': { status: 202, json: { accepted: true } } });
  await open(page, '/passwordless', 'Send code');
  await page.getByLabel('Email address').fill('reader@example.com');
  await page.getByRole('button', { name: 'Send code', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('we have sent one');
  expect(calls.filter(call => call.path === '/auth/challenge/request').map(call => call.body)).toEqual([{ email: 'reader@example.com', purpose: 'SIGN_IN' }]);
  await expect(page.getByRole('group', { name: 'Eight-digit code' }).getByRole('textbox')).toHaveCount(8);
  await expect(page.getByRole('button', { name: 'Verify code', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /You can ask for a new code in \d+s/ })).toBeDisabled();
  // Digits typed into the first box spread across the boxes.
  await page.getByLabel('Code digit 1').pressSequentially('12');
  await expect(page.getByLabel('Code digit 2')).toHaveValue('2');
  await page.getByRole('button', { name: 'Verify code', exact: true }).click();
  await expect(page.locator('main').getByRole('alert')).toHaveText('Enter all eight digits of the code.');
});

test('asking for a code too often is explained calmly', async ({ page }) => {
  await playApi(page, { '/auth/challenge/request': { status: 429, json: { statusCode: 429, message: 'Wait before requesting another code' } } });
  await open(page, '/forgot-password', 'Send code');
  await page.getByLabel('Email address').fill('reader@example.com');
  await page.getByRole('button', { name: 'Send code', exact: true }).click();
  await expect(page.locator('main').getByRole('alert')).toHaveText('Too many attempts. Please wait a few minutes, then try again.');
});
