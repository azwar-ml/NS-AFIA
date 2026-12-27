import { expect, test, type Page } from '@playwright/test';
import { publicContent } from '../../src/components/public-site/content';

const problems = new WeakMap<Page, string[]>();

// React reports hydration failures and crashes here. Failed requests are expected: the API is off.
test.beforeEach(async ({ page }) => {
  const found: string[] = [];
  problems.set(page, found);
  page.on('pageerror', error => found.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) found.push(message.text());
  });
});
test.afterEach(({ page }) => { expect(problems.get(page)).toEqual([]); });

/** Waits for React: the header sets this state from an effect. */
async function openHydrated(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
}

test.describe('public pages', () => {
  test('home', async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Research Pakistan’s equity markets.');
    await expect(page).toHaveTitle('NS-AFIA | Pakistan Equity Research');
  });

  for (const [slug, content] of Object.entries(publicContent)) {
    test(`/${slug}`, async ({ page }) => {
      const response = await page.goto(`/${slug}`);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(content.title);
      await expect(page).toHaveTitle(`${content.title} | NS-AFIA`);
      await expect(page.getByRole('contentinfo')).toBeVisible();
      await page.waitForLoadState('networkidle');
    });
  }

  for (const path of ['login', 'register', 'verify-email', 'forgot-password', 'reset-password', 'passwordless']) {
    test(`/${path}`, async ({ page }) => {
      const response = await page.goto(`/${path}`);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.getByLabel('Email address')).toBeVisible();
      await page.waitForLoadState('networkidle');
    });
  }

  test('contact keeps the inquiry type from the link', async ({ page }) => {
    await page.goto('/contact?type=Enterprise');
    await expect(page.locator('select').filter({ hasText: 'Enterprise' })).toHaveValue('Enterprise');
  });
});

test('unknown address shows the 404 page', async ({ page }) => {
  const response = await page.goto('/no-such-page');
  expect(response?.status()).toBe(404);
  await expect(page.getByText('This page could not be found.')).toBeVisible();
});

test('theme switch changes the page and is remembered', async ({ page }) => {
  await openHydrated(page, '/');
  const background = () => page.locator('.public-site').evaluate(el => getComputedStyle(el).backgroundColor);
  const dark = await background();
  await page.getByRole('button', { name: 'Use light theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-site-theme', 'light');
  await expect.poll(background).not.toBe(dark);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-site-theme', 'light');
  await page.getByRole('button', { name: 'Use dark theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-site-theme', 'dark');
  await expect.poll(background).toBe(dark);
});

test('mobile menu opens, closes with Escape and navigates', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openHydrated(page, '/');
  const menu = page.locator('#site-navigation');
  await expect(menu).toBeHidden();
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeFocused();
  await page.getByRole('button', { name: 'Open menu' }).click();
  await menu.getByRole('link', { name: 'Pricing' }).click();
  await expect(page).toHaveURL(/\/pricing$/);
  await expect(menu).toBeHidden();
});

test('pricing switches between monthly and annual', async ({ page }) => {
  await openHydrated(page, '/pricing');
  const investor = page.locator('.pricing-grid article').filter({ has: page.getByRole('heading', { name: 'Investor' }) });
  await expect(page.getByRole('button', { name: 'Monthly' })).toHaveAttribute('aria-pressed', 'true');
  await expect(investor).toContainText('1,999');
  await expect(investor).toContainText('per month');
  await page.getByRole('button', { name: 'Annual' }).click();
  await expect(page.getByRole('button', { name: 'Annual' })).toHaveAttribute('aria-pressed', 'true');
  await expect(investor).toContainText('23,988');
  await expect(investor).toContainText('per year');
  await page.getByRole('button', { name: 'Monthly' }).click();
  await expect(investor).toContainText('1,999');
});

// The host must not change: the sign-in cookie and the API's origin check both depend on it.
for (const path of ['/dashboard', '/admin/inquiries']) {
  test(`signed-out visit to ${path} goes to login on the same host`, async ({ page, baseURL }) => {
    await page.goto(path);
    await expect(page).toHaveURL(new URL(`/login?next=${encodeURIComponent(path)}`, baseURL).href);
    await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible();
    await page.waitForLoadState('networkidle');
  });
}
