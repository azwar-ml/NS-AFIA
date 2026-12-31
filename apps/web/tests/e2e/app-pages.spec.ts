import { expect, test, type Page } from '@playwright/test';

// The admin and customer screens are checked on their /preview pages: invented people, no sign-in and no API.
const previews = [
  { path: '/preview/admin/users', heading: 'Users' },
  { path: '/preview/admin/system', heading: 'System' },
  { path: '/preview/admin/inquiries', heading: 'Inquiries' },
  { path: '/preview/free/portfolio', heading: 'Portfolio' },
  { path: '/preview/investor/portfolio', heading: 'Portfolio' },
];
const EMOJI = /\p{Extended_Pictographic}/u;
const rows = (page: Page) => page.locator('.app-table tbody tr');
const summary = (page: Page) => page.locator('.app-pagination p');
// Scoped to the page list, so the Next.js developer button never matches.
const pager = (page: Page, name: 'Next' | 'Previous') => page.getByRole('navigation', { name: 'Pages' }).getByRole('button', { name });

/** The first action on a page is repeated until the page has started listening. */
async function searchFor(page: Page, text: string, expected: number) {
  await expect(async () => {
    await page.getByRole('searchbox', { name: 'Search by name or email' }).fill(text);
    await expect(rows(page)).toHaveCount(expected, { timeout: 1500 });
  }).toPass();
}

for (const { path, heading } of previews) {
  test(`${path} opens with the sample bar, no emoji and no indexing`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('note').filter({ hasText: 'Preview with sample data' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    const text = await page.locator('body').innerText();
    expect(text.match(EMOJI)).toBeNull();
    expect(text).not.toMatch(/\bLive\b/);
  });

  for (const width of [390, 1440]) {
    test(`${path} does not scroll sideways at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
  }
}

test('the users table searches, filters and pages with sample people', async ({ page }) => {
  await page.goto('/preview/admin/users');
  await expect(summary(page)).toHaveText('1 to 8 of 18');
  await expect(page.locator('.app-table tbody')).toContainText('@example.com');

  await searchFor(page, 'investor', 3);
  await expect(summary(page)).toHaveText('1 to 3 of 3');
  await searchFor(page, 'example.student@', 1);
  await searchFor(page, 'no such person', 0);
  await expect(page.getByText('No one matches this search')).toBeVisible();
  await page.getByRole('button', { name: 'Clear search and filters' }).click();
  await expect(rows(page)).toHaveCount(8);

  await page.getByRole('combobox', { name: 'Plan', exact: true }).selectOption({ label: 'Professional' });
  await expect(summary(page)).toHaveText('1 to 3 of 3');
  await page.getByRole('combobox', { name: 'Role', exact: true }).selectOption({ label: 'Super administrator' });
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText('Sample Owner');
  await page.getByRole('combobox', { name: 'Plan', exact: true }).selectOption({ label: 'All plans' });
  await page.getByRole('combobox', { name: 'Role', exact: true }).selectOption({ label: 'All roles' });

  await pager(page, 'Next').click();
  await expect(summary(page)).toHaveText('9 to 16 of 18');
  await pager(page, 'Next').click();
  await expect(summary(page)).toHaveText('17 to 18 of 18');
  await expect(pager(page, 'Next')).toBeDisabled();
  await pager(page, 'Previous').click();
  await expect(summary(page)).toHaveText('9 to 16 of 18');
});

test('a plan change asks first, and the question opens and cancels by keyboard', async ({ page }) => {
  await page.goto('/preview/admin/users');
  await searchFor(page, 'reader one', 1);
  const plan = page.getByRole('combobox', { name: 'Plan for Example Reader One' });
  const dialog = page.getByRole('dialog');

  await plan.focus();
  await plan.selectOption({ label: 'Investor' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Example Reader One (example.reader.one@example.com) moves from the Free plan to the Investor plan.');
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(plan).toHaveValue('FREE');

  await plan.selectOption({ label: 'Investor' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(plan).toHaveValue('FREE');

  await plan.selectOption({ label: 'Investor' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Yes, change it' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Example Reader One is now on the Investor plan.')).toBeVisible();
  await expect(plan).toHaveValue('PRO');
});

test('lowering your own role is refused with a calm message', async ({ page }) => {
  await page.goto('/preview/admin/users');
  await searchFor(page, 'sample owner', 1);
  const role = page.getByRole('combobox', { name: 'Role for Sample Owner' });
  await role.selectOption({ label: 'Member' });
  await page.getByRole('dialog').getByRole('button', { name: 'Yes, change it' }).click();
  await expect(page.getByText('You cannot lower your own role.')).toBeVisible();
  // A refusal is information, not an alarm: nothing in the page body is announced as an alert.
  await expect(page.locator('main [role="alert"]')).toHaveCount(0);
  await expect(role).toHaveValue('SUPERADMIN');
});

test('the system screen never shows a check that did not run as passed', async ({ page }) => {
  await page.goto('/preview/admin/system');
  const ai = page.locator('.ap-checks li').filter({ hasText: 'AI writing service' });
  await expect(ai.locator('.ap-check')).toHaveText('Not checked');
  await expect(ai.locator('.ap-check')).toHaveAttribute('data-state', 'unknown');
  // The preview asks no service, so all five checks say so and none is shown as passed.
  await expect(page.locator('.ap-checks .ap-check')).toHaveCount(5);
  await expect(page.locator('.ap-checks .ap-check[data-state="unknown"]')).toHaveCount(5);
  await expect(page.locator('.ap-checks')).not.toContainText('Working');
  await expect(page.getByText('This preview does not check any service')).toBeVisible();
  await expect(page.getByText('No completed check to show a time for.')).toBeVisible();
  // The example records are marked as examples and carry no time later than now.
  await expect(page.locator('main').getByText('Example', { exact: true })).toHaveCount(2);
  const year = new Date().getFullYear();
  for (const cell of await page.locator('.app-table td.ap-row-lead').allInnerTexts()) {
    const [, day, month, shown] = /^(\d+) (\w+) (\d{4})/.exec(cell) ?? [];
    expect(Date.parse(`${day} ${month} ${shown} UTC`)).toBeLessThan(Date.now());
    expect(Number(shown)).toBeLessThanOrEqual(year);
  }
});

test('the portfolio page follows the plan rules', async ({ page }) => {
  await page.goto('/preview/free/portfolio');
  await expect(page.getByText('Portfolio tracking is not part of your plan')).toBeVisible();
  await page.goto('/preview/investor/portfolio');
  await expect(page.getByText('Your Investor plan includes 1 portfolio.')).toBeVisible();
});
