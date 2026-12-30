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
    await expect(page.getByLabel('Inquiry type')).toHaveValue('Enterprise');
    await openHydrated(page, '/pricing');
    await page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Investor', exact: true }) }).getByRole('link').click();
    await expect(page.getByLabel('Inquiry type')).toHaveValue('Investor');
  });
});

test('unknown address shows the 404 page', async ({ page }) => {
  const response = await page.goto('/no-such-page');
  expect(response?.status()).toBe(404);
  expect(await response?.text()).toContain('We can’t find that page.</h1>');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('We can’t find that page.');
  await expect(page).toHaveTitle('Page not found | NS-AFIA');
  await expect(page.getByRole('contentinfo')).toBeVisible();
  await page.getByRole('link', { name: 'Go to the homepage' }).click();
  await expect(page).toHaveURL(/\/$/);
});

// Breaks something each page needs, to reach its error screen.
for (const [path, breakage] of [
  ['/pricing', () => { Object.defineProperty(Intl, 'NumberFormat', { value: () => { throw new Error('Broken on purpose'); }, configurable: true }); }],
  ['/forgot-password', () => { Storage.prototype.getItem = () => { throw new Error('Broken on purpose'); }; }],
] as [string, () => void][]) {
  test(`a crash on ${path} shows the public error page`, async ({ page }) => {
    await page.addInitScript(breakage);
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('This page did not load.');
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
    await expect(page.getByText('Terminal Connection Lost')).toBeHidden();
    problems.set(page, []);
  });
}

test('public pages never call the API to load', async ({ page }) => {
  const calls: string[] = [];
  page.on('request', request => { if (['xhr', 'fetch'].includes(request.resourceType()) && !request.url().includes('_rsc=')) calls.push(request.url()); });
  for (const path of ['/', '/pricing', '/contact', '/no-such-page']) await openHydrated(page, path);
  expect(calls).toEqual([]);
});

test('header offers the workspace after signing in on this browser', async ({ page }) => {
  await openHydrated(page, '/');
  await expect(page.getByRole('banner').getByRole('link', { name: 'Get started' })).toHaveAttribute('href', '/register');
  await page.evaluate(() => localStorage.setItem('nsafia-signed-in', '1'));
  await page.reload();
  await expect(page.getByRole('banner').getByRole('link', { name: 'Workspace' })).toHaveAttribute('href', '/dashboard');
  await expect(page.getByRole('banner').getByRole('link', { name: 'Sign in' })).toHaveCount(0);
});

test('a missing figure is never shown as a pass', async ({ page }) => {
  await openHydrated(page, '/product');
  const example = page.locator('.screen-panel');
  await expect(example).toContainText('Meets all six tests');
  await example.getByRole('button', { name: 'Missing one figure' }).click();
  await expect(example).toContainText('Insufficient evidence');
  await expect(example).not.toContainText('Meets all six tests');
});

test('home can be used by keyboard', async ({ page }) => {
  await openHydrated(page, '/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main-content$/);
});

test('the product preview can be used by keyboard', async ({ page }) => {
  await openHydrated(page, '/product');
  const planned = page.locator('.preview-tabs').getByRole('button', { name: 'Portfolio' });
  await planned.focus();
  await page.keyboard.press('Enter');
  await expect(planned).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.preview-frame')).toContainText('Planned');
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
  await expect(menu.getByRole('link', { name: 'Product' })).toBeFocused();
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
  const investor = page.locator('.pricing-grid article').filter({ has: page.getByRole('heading', { name: 'Investor', exact: true }) });
  await expect(page.getByRole('radio', { name: 'Monthly' })).toBeChecked();
  await expect(investor).toContainText('1,999');
  await expect(investor).toContainText('per month');
  await page.getByRole('radio', { name: 'Annual' }).check();
  await expect(page.getByRole('radio', { name: 'Monthly' })).not.toBeChecked();
  await expect(investor).toContainText('23,988');
  await expect(investor).toContainText('per year');
  await page.getByRole('radio', { name: 'Monthly' }).check();
  await expect(investor).toContainText('1,999');
});

// The host must not change: the sign-in cookie and the API's origin check both depend on it.
for (const path of ['/dashboard', '/admin/inquiries']) {
  test(`signed-out visit to ${path} goes to login on the same host`, async ({ page, baseURL }) => {
    await page.goto(path);
    await expect(page).toHaveURL(new URL(`/login?next=${encodeURIComponent(path)}`, baseURL).href);
    await expect(page.getByRole('heading', { name: 'Sign in to NS-AFIA' })).toBeVisible();
    await page.waitForLoadState('networkidle');
  });
}

// Before React takes over, or if it never does, the browser submits the form itself. That must not leak what was typed.
for (const scripts of ['turned off', 'blocked']) {
  test.describe(`forms with scripts ${scripts}`, () => {
    test.use({ javaScriptEnabled: scripts !== 'turned off' });
    for (const path of ['login', 'register', 'reset-password', 'contact']) {
      test(`/${path} keeps typed values out of the address`, async ({ page }) => {
        if (scripts === 'blocked') await page.route(/\.js(\?|$)/, route => route.abort());
        const secret = 'Typed-Secret-4821';
        const addresses: string[] = [];
        page.on('request', request => addresses.push(request.url()));
        await page.goto(`/${path}`);
        const form = page.locator('main form');
        const typed = form.locator(path === 'contact' ? 'textarea' : 'input[type=password]');
        for (const field of await typed.all()) await field.fill(secret);
        for (const field of await form.locator('input[required]:not([type=password]):not([type=checkbox])').all()) {
          await field.fill(await field.getAttribute('type') === 'email' ? 'reader@example.com' : 'Reader');
        }
        for (const box of await form.locator('input[type=checkbox]').all()) await box.check();
        await form.locator('input[type=email]').press('Enter');
        // Submits even where the button is disabled: the worst case.
        await Promise.all([page.waitForEvent('load'), form.evaluate((element: HTMLFormElement) => element.submit())]);
        expect(addresses.concat(page.url()).filter(address => /Typed-Secret|reader(@|%40)/.test(address))).toEqual([]);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      });
    }
  });
}
