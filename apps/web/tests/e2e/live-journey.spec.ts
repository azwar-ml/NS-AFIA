import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

/**
 * The whole account journey against a real API and a real test database. It is skipped in the normal run,
 * where the API is switched off. Start the test version first (scripts/start-test.ps1), then run:
 *
 *   E2E_BASE_URL=http://localhost:3110  E2E_OUTBOX=<folder the API writes emails to>
 *   E2E_ACCESS_SECONDS=12 (the same number the API was started with in ACCESS_TOKEN_SECONDS_FOR_TESTS)
 *
 * Emails are files in the outbox folder: nothing is sent. Every person made here uses an example.com address.
 */
const outbox = process.env.E2E_OUTBOX ?? '';
const accessSeconds = Number(process.env.E2E_ACCESS_SECONDS ?? 0);

test.skip(!outbox || !process.env.E2E_BASE_URL, 'Needs a running test version: see the comment at the top of this file.');
test.describe.configure({ mode: 'serial' });

type Mail = { to: string; subject: string; text: string; html: string };
function mails(to: string): Mail[] {
  if (!existsSync(outbox)) return [];
  return readdirSync(outbox).filter(name => name.endsWith('.json')).sort().reverse()
    .map(name => JSON.parse(readFileSync(join(outbox, name), 'utf8')) as Mail).filter(mail => mail.to === to);
}
/** The newest eight-digit code sent to this address after `since`. Waits, because the API sends after it answers. */
async function codeFor(to: string, skip: Set<string> = new Set()): Promise<string> {
  let code = '';
  await expect.poll(() => {
    for (const mail of mails(to)) {
      const found = /\b(\d{8})\b/.exec(mail.text)?.[1];
      if (found && !skip.has(found)) { code = found; return true; }
    }
    return false;
  }, { timeout: 15_000, message: 'no email code arrived in the outbox' }).toBe(true);
  return code;
}
async function typeCode(page: Page, code: string) {
  await page.getByLabel('Code digit 1').fill(code);
  await expect(page.getByLabel('Code digit 8')).toHaveValue(code[7]);
}
const sessionCookies = async (page: Page) => (await page.context().cookies()).filter(cookie => cookie.name.startsWith('nsafia_')).map(cookie => cookie.name).sort();

const stamp = Date.now().toString(36);
const email = `journey-${stamp}@example.com`;
const firstPassword = `first-${stamp}-Pass1`;
const secondPassword = `second-${stamp}-Pass2`;

test('register, email code, onboarding, dashboard, reload after the access time, sign out, reset password, sign in again', async ({ page }) => {
  test.setTimeout(180_000);

  // Register. The answer is the same for a new and a known address: the page moves on to the code step.
  await page.goto('/register');
  await page.getByLabel('Full name').fill('Journey Tester');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('New password', { exact: true }).fill(firstPassword);
  await page.getByLabel('Confirm password').fill(firstPassword);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/verify-email$/);

  // The code comes from the email file. A wrong code is refused first.
  const verifyCode = await codeFor(email);
  await typeCode(page, verifyCode === '00000000' ? '11111111' : '00000000');
  await page.getByRole('button', { name: 'Verify code' }).click();
  await expect(page.locator('.auth-note[role="alert"]')).toContainText('wrong or has expired');
  await typeCode(page, verifyCode);
  await page.getByRole('button', { name: 'Verify code' }).click();
  await expect(page).toHaveURL(/\/onboarding/);
  expect(await sessionCookies(page)).toEqual(['nsafia_refresh', 'nsafia_session']);
  expect(mails(email).some(mail => /welcome/i.test(mail.subject))).toBe(true);

  // Onboarding: eight steps, every question may be skipped.
  for (let step = 1; step <= 7; step += 1) {
    await expect(page.getByText(`Step ${step} of 8`)).toBeVisible();
    await page.getByRole('button', { name: 'Save and continue' }).click();
  }
  await page.getByRole('button', { name: 'Go to dashboard' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  // Reload after the access token has run out. Only the refresh cookie is left, and it brings a new access token.
  test.skip(!accessSeconds, 'E2E_ACCESS_SECONDS is not set, so the expired-token reload cannot be tried.');
  await page.waitForTimeout((accessSeconds + 2) * 1000);
  expect(await sessionCookies(page)).toEqual(['nsafia_refresh']);
  const refreshed = page.waitForResponse(response => response.url().endsWith('/api/auth/refresh') && response.status() === 200);
  await page.reload();
  await refreshed;
  await expect(page).toHaveURL(/\/dashboard$/);
  expect(await sessionCookies(page)).toEqual(['nsafia_refresh', 'nsafia_session']);
  await page.goto('/account');
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.locator('.ap-sessions li[data-current="true"]')).toHaveCount(1);

  // Sign out. Both cookies go, and a signed-in page sends the visitor to sign in.
  await page.getByRole('button', { name: 'Sign out of this browser' }).click();
  await expect(page).toHaveURL(/\/login/);
  expect(await sessionCookies(page)).toEqual([]);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard$/);

  // Forgot password, then reset with the emailed code.
  await page.goto('/forgot-password');
  await page.getByLabel('Email address').fill(email);
  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'we have sent one' })).toBeVisible();
  const resetCode = await codeFor(email, new Set([verifyCode]));
  await page.getByRole('link', { name: 'I have a recovery code' }).click();
  await expect(page).toHaveURL(/\/reset-password$/);
  await expect(page.getByLabel('Email address')).toHaveValue(email);
  await typeCode(page, resetCode);
  await page.getByLabel('New password', { exact: true }).fill(secondPassword);
  await page.getByLabel('Confirm password').fill(secondPassword);
  await page.getByRole('button', { name: 'Update password' }).click();
  await expect(page).toHaveURL(/\/login\?reset=done$/);
  expect(mails(email).some(mail => /password/i.test(mail.subject) && !/\b\d{8}\b/.test(mail.text))).toBe(true);

  // The old password no longer works. The new one does.
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(firstPassword);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.locator('.auth-note[role="alert"]')).toContainText('email or password is not right');
  await page.getByLabel('Password', { exact: true }).fill(secondPassword);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('account page: name, sessions, password change signs other devices out, sign out everywhere, delete', async ({ page, browser }) => {
  test.setTimeout(180_000);
  const signIn = async (target: Page, password: string) => {
    await target.goto('/login');
    await target.getByLabel('Email address').fill(email);
    await target.getByLabel('Password', { exact: true }).fill(password);
    await target.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(target).toHaveURL(/\/dashboard$/);
  };
  await signIn(page, secondPassword);
  const other = await (await browser.newContext()).newPage();
  await signIn(other, secondPassword);

  await page.goto('/account');
  await page.getByLabel('Name', { exact: true }).fill('Journey Renamed');
  await page.getByRole('button', { name: 'Save name' }).click();
  await expect(page.getByText('Name saved.')).toBeVisible();
  // Two or more sessions are listed (the first test left one signed in), and exactly one is this device.
  await expect(page.locator('.ap-sessions li[data-current="true"]')).toHaveCount(1);
  expect(await page.locator('.ap-sessions li').count()).toBeGreaterThanOrEqual(2);

  // A wrong current password changes nothing.
  const form = page.locator('form[data-form="password"]');
  await form.getByLabel('Current password').fill('not-the-password-1');
  await form.locator('input[name="newPassword"]').fill(firstPassword);
  await form.getByLabel('Confirm new password').fill(firstPassword);
  await form.getByRole('button', { name: 'Change password' }).click();
  await expect(form.getByText('current password is not right')).toBeVisible();
  await form.getByLabel('Current password').fill(secondPassword);
  await form.locator('input[name="newPassword"]').fill(firstPassword);
  await form.getByLabel('Confirm new password').fill(firstPassword);
  await form.getByRole('button', { name: 'Change password' }).click();
  await expect(form.getByText('Password changed.')).toBeVisible();
  // This browser stays signed in with one session left; the other browser is signed out at its next request.
  await expect(page.locator('.ap-sessions li')).toHaveCount(1);
  await page.reload();
  await expect(page).toHaveURL(/\/account$/);
  await other.goto('/account');
  await expect(other).toHaveURL(/\/login/);

  // Sign out everywhere ends this session too.
  await signIn(other, firstPassword);
  await page.goto('/account');
  await page.getByRole('button', { name: 'Sign out everywhere' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Sign out everywhere' }).click();
  await expect(page).toHaveURL(/\/login/);
  await other.goto('/account');
  await expect(other).toHaveURL(/\/login/);
  await other.context().close();

  // Delete the account: wrong password refused, then gone for good.
  await signIn(page, firstPassword);
  await page.goto('/account');
  await page.getByRole('button', { name: 'Delete my account' }).click();
  const remove = page.locator('form[data-form="delete"]');
  await remove.getByLabel('Your password').fill('not-the-password-1');
  await expect(remove.getByRole('button', { name: 'Delete my account for good' })).toBeDisabled();
  await remove.getByLabel('Type DELETE to confirm').fill('DELETE');
  await remove.getByRole('button', { name: 'Delete my account for good' }).click();
  await expect(remove.getByText('Nothing was deleted')).toBeVisible();
  await remove.getByLabel('Your password').fill(firstPassword);
  await remove.getByRole('button', { name: 'Delete my account for good' }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(firstPassword);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.locator('.auth-note[role="alert"]')).toContainText('email or password is not right');
});

test('sign in with an emailed code, as a seeded test person', async ({ page }) => {
  const seeded = 'free.test@example.com';
  const before = new Set(mails(seeded).map(mail => /\b(\d{8})\b/.exec(mail.text)?.[1] ?? ''));
  await page.goto('/passwordless');
  await page.getByLabel('Email address').fill(seeded);
  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'we have sent one' })).toBeVisible();
  await typeCode(page, await codeFor(seeded, before));
  await page.getByRole('button', { name: 'Verify code' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('the same answer for a known and an unknown address', async ({ request }) => {
  const origin = new URL(process.env.E2E_BASE_URL!).origin;
  const ask = async (path: string, data: object) => {
    const started = Date.now();
    const response = await request.post('/api' + path, { data, headers: { Origin: origin } });
    return { status: response.status(), body: await response.text(), ms: Date.now() - started };
  };
  const password = `same-${stamp}-Pass3`;
  const known = await ask('/auth/register', { email: 'investor.test@example.com', password, name: 'Somebody', terms: true });
  const unknown = await ask('/auth/register', { email: `nobody-${stamp}@example.com`, password, name: 'Somebody', terms: true });
  expect(known.status).toBe(201);
  expect(unknown.status).toBe(201);
  expect(known.body).toBe(unknown.body);
  expect(Math.abs(known.ms - unknown.ms)).toBeLessThan(250);

  for (const purpose of ['SIGN_IN', 'RESET']) {
    const a = await ask('/auth/challenge/request', { email: 'admin.test@example.com', purpose });
    const b = await ask('/auth/challenge/request', { email: `nobody2-${stamp}@example.com`, purpose });
    expect(a.status).toBe(202);
    expect(b.status).toBe(202);
    expect(a.body).toBe(b.body);
    expect(Math.abs(a.ms - b.ms)).toBeLessThan(250);
  }
  // Sign-in allows 10 tries a minute from one place, and the tests above used some. When the limit answers, wait for it to pass.
  test.setTimeout(150_000);
  const wrongPassword = async (email: string) => {
    const first = await ask('/auth/login', { email, password: 'wrong-password-1' });
    if (first.status !== 429) return first;
    await new Promise(resolve => setTimeout(resolve, 61_000));
    return ask('/auth/login', { email, password: 'wrong-password-1' });
  };
  const wrongKnown = await wrongPassword('investor.test@example.com');
  const wrongUnknown = await wrongPassword(`nobody3-${stamp}@example.com`);
  expect(wrongKnown.status).toBe(401);
  expect(wrongUnknown.status).toBe(401);
  expect(wrongKnown.body).toBe(wrongUnknown.body);

  // A request that another website starts is refused before anything is read.
  const foreign = await request.post('/api/auth/login', { data: { email: 'investor.test@example.com', password: 'wrong-password-1' }, headers: { Origin: 'https://other-site.example' } });
  expect(foreign.status()).toBe(403);
  const foreignRefresh = await request.post('/api/auth/refresh', { headers: { Origin: 'https://other-site.example', Cookie: 'nsafia_refresh=anything' } });
  expect(foreignRefresh.status()).toBe(403);
});
