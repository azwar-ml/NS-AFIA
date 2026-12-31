import { expect, test } from '@playwright/test';

/** The three previews use the real app shell with sample people. They need no API and no sign-in. */
const previews = [
  { path: '/preview/free', person: 'Sample Reader', heading: 'Welcome, Sample Reader' },
  { path: '/preview/investor', person: 'Sample Investor', heading: 'Welcome, Sample Investor' },
  { path: '/preview/admin', person: 'Sample Owner', heading: 'Overview' },
];
const emoji = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/u;

for (const preview of previews) {
  for (const width of [390, 1440]) {
    test(`${preview.path} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(preview.path);
      await expect(page.getByRole('heading', { level: 1, name: preview.heading })).toBeVisible();
      await expect(page.getByText('Preview with sample data')).toBeVisible();
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);

      const sideways = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
      expect(sideways).toBe(false);

      const text = await page.locator('.app-root').innerText();
      expect(text).not.toContain('KMI-30 Alpha');
      expect(text).not.toMatch(emoji);
      // The shell's own words. Article titles belong to the research library and are not judged here.
      expect(await page.locator('#app-sidebar').innerText() + await page.locator('.app-topbar').innerText()).not.toMatch(/\bLive\b/);
    });
  }
}

test('the navigation works by keyboard on a wide screen', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/preview/free');
  const home = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Home' });
  await expect(home).toHaveAttribute('aria-current', 'page');
  await home.focus();
  await page.keyboard.press('Tab');
  // The next stop is another part of the navigation, not something outside it.
  expect(await page.evaluate(() => !!document.activeElement?.closest('#app-sidebar'))).toBe(true);

  // The account menu opens with the keyboard and closes on Escape, giving focus back to its button.
  const account = page.getByRole('button', { name: /^Account: Sample Reader/ });
  await account.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('link', { name: 'Leave the preview' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('link', { name: 'Leave the preview' })).toBeHidden();
  await expect(account).toBeFocused();

  // The box says it finds pages, says plainly that company search is not built, and finds pages of the app.
  await page.getByRole('searchbox', { name: 'Find a page in the app' }).fill('hom');
  await expect(page.getByText('Company search is planned.')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Pages' }).getByRole('link', { name: 'Home' })).toBeVisible();
});

test('the menu is a drawer on a phone: focus stays inside and Escape closes it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/preview/investor');
  const sidebar = page.locator('#app-sidebar');
  const open = page.getByRole('button', { name: 'Open menu' });
  await expect(sidebar).toBeHidden();
  await open.focus();
  await page.keyboard.press('Enter');
  await expect(sidebar).toBeVisible();
  for (let step = 0; step < 14; step += 1) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('#app-sidebar'))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(sidebar).toBeHidden();
  await expect(open).toBeFocused();
});

test('the theme switch uses the public site setting', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/preview/admin');
  await page.getByRole('button', { name: 'Use light theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-site-theme', 'light');
  expect(await page.evaluate(() => localStorage.getItem('nsafia-site-theme'))).toBe('light');
  await page.getByRole('button', { name: 'Use dark theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-site-theme', 'dark');
});

test('/terminal now leads to /dashboard, which asks a signed-out visitor to sign in', async ({ page }) => {
  await page.goto('/terminal');
  await expect(page).toHaveURL(/\/dashboard$|\/login\?next=%2Fdashboard/);
});

test('/health now leads to /admin/system', async ({ page }) => {
  await page.goto('/health');
  await expect(page).toHaveURL(/\/admin\/system$|\/login\?next=%2Fadmin%2Fsystem/);
});
