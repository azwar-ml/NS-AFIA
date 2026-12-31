import { expect, test, type Page } from '@playwright/test';

/** Category slugs with the number of articles each must hold. 37 in all. */
const categories: [slug: string, count: number][] = [
  ['macro-policy', 8],
  ['market-structure', 7],
  ['sector-deep-dives', 5],
  ['institutional-flows', 2],
  ['company-analysis', 5],
  ['educational', 10],
];
const total = categories.reduce((sum, [, count]) => sum + count, 0);
const banned = ['Equity Mechanism', 'Jamil'];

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

/** Waits for React, so the filter buttons and the search box respond. */
async function openHydrated(page: Page, path: string) {
  const response = await page.goto(path);
  expect(response?.status(), path).toBe(200);
  await page.waitForLoadState('networkidle');
}

const cards = (page: Page) => page.locator('.research-results .research-card');
const count = (page: Page) => page.getByTestId('research-count');
const search = (page: Page) => page.getByRole('searchbox', { name: 'Search research' });

async function expectNoBannedText(page: Page) {
  const text = await page.locator('body').innerText();
  for (const word of banned) expect(text, `page text must not contain "${word}"`).not.toContain(word);
}

test.describe('/research', () => {
  test('lists every article, newest first, with one featured', async ({ page }) => {
    await openHydrated(page, '/research');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Research on the Pakistan Stock Exchange');
    await expect(page).toHaveTitle('Research | NS-AFIA');
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', /\/research$/);
    await expect(count(page)).toHaveText(`${total} articles`);
    await expect(cards(page)).toHaveCount(total);
    await expect(page.locator('.research-results .research-card.is-featured')).toHaveCount(1);

    const dates = await cards(page).locator('time').evaluateAll(times => times.map(time => time.getAttribute('datetime') ?? ''));
    expect(dates).toHaveLength(total);
    expect(dates).toEqual([...dates].sort().reverse());
    for (const card of await cards(page).all()) {
      // Cards past the first twelve are hidden until "Show more", so the link is looked up as an element, not by role.
      await expect(card.locator('a')).toHaveCount(1);
      await expect(card.locator('.research-card-meta')).toContainText(/\d+ min read/);
    }
    await expect(page.getByRole('link', { name: 'How we do research' })).toHaveAttribute('href', '/research/methodology');
    await expectNoBannedText(page);
  });

  test('category filters show the right counts and narrow the list', async ({ page }) => {
    await openHydrated(page, '/research');
    const filters = page.getByRole('group', { name: 'Filter by category' });
    const all = filters.getByRole('button', { name: /^All/ });
    await expect(all).toHaveAttribute('aria-pressed', 'true');
    await expect(all.locator('.research-filter-count')).toHaveText(String(total));

    const buttons = filters.locator('button[data-category]');
    expect(await buttons.evaluateAll(list => list.map(button => button.getAttribute('data-category')))).toEqual(categories.map(([slug]) => slug));
    expect(await buttons.locator('.research-filter-count').allInnerTexts()).toEqual(categories.map(([, size]) => String(size)));

    for (const [slug, size] of categories) {
      const button = filters.locator(`button[data-category="${slug}"]`);
      await button.click();
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await expect(cards(page)).toHaveCount(size);
      await expect(count(page)).toContainText(size === 1 ? '1 article' : `${size} articles`);
      for (const href of await cards(page).getByRole('link').evaluateAll(links => links.map(link => link.getAttribute('href') ?? ''))) {
        expect(href.startsWith(`/research/${slug}/`), href).toBe(true);
      }
    }
    await all.click();
    await expect(cards(page)).toHaveCount(total);
  });

  test('the numbers on the category filters follow the search', async ({ page }) => {
    await openHydrated(page, '/research');
    const filters = page.getByRole('group', { name: 'Filter by category' });
    await search(page).fill('cement');
    const found = await cards(page).count();
    expect(found).toBeGreaterThan(0);
    expect(found).toBeLessThan(total);
    await expect(filters.getByRole('button', { name: /^All/ }).locator('.research-filter-count')).toHaveText(String(found));

    // Every button shows the number of articles it will list, and the numbers add up to the search total.
    const buttons = filters.locator('button[data-category]');
    const shownCounts = (await buttons.locator('.research-filter-count').allInnerTexts()).map(Number);
    expect(shownCounts.reduce((sum, value) => sum + value, 0)).toBe(found);
    for (let index = 0; index < shownCounts.length; index += 1) {
      await buttons.nth(index).click();
      await expect(cards(page)).toHaveCount(shownCounts[index]);
    }
  });

  test('filters work from the keyboard and the count is announced politely', async ({ page }) => {
    await openHydrated(page, '/research');
    await expect(count(page)).toHaveAttribute('aria-live', 'polite');
    await search(page).focus();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: /^All/ })).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(page.locator(`button[data-category="${categories[0][0]}"]`)).toHaveAttribute('aria-pressed', 'true');
    await expect(cards(page)).toHaveCount(categories[0][1]);
  });

  test('search by a title word, a ticker and a topic narrows the list', async ({ page }) => {
    await openHydrated(page, '/research');
    // A word from one title, a ticker and a topic tag.
    for (const term of ['settlement', 'UBL', 'cement']) {
      await search(page).fill(term);
      await expect(count(page)).toContainText(`for “${term}”`);
      const shown = await cards(page).count();
      expect(shown, `"${term}" should match some articles`).toBeGreaterThan(0);
      expect(shown, `"${term}" should not match every article`).toBeLessThan(total);
      await expect(count(page)).toContainText(shown === 1 ? '1 article' : `${shown} articles`);
    }
    // Upper or lower case gives the same result.
    await search(page).fill('ubl');
    const lower = await cards(page).count();
    await search(page).fill('UBL');
    await expect(cards(page)).toHaveCount(lower);

    // Search and a category work together.
    await page.locator('button[data-category="educational"]').click();
    await expect(count(page)).toContainText('in Learn');
    expect(await cards(page).count()).toBeLessThan(lower);
    await page.getByRole('button', { name: /^All/ }).click();
    await search(page).fill('');
    await expect(cards(page)).toHaveCount(total);
  });

  test('a nonsense word shows the empty state, and it can be cleared', async ({ page }) => {
    await openHydrated(page, '/research');
    await search(page).fill('zzqxv-nothing-here');
    await expect(cards(page)).toHaveCount(0);
    await expect(page.getByTestId('research-empty')).toBeVisible();
    await expect(page.getByTestId('research-empty')).toContainText('No articles match your search');
    await expect(count(page)).toContainText('No articles');
    await page.getByRole('button', { name: 'Show all articles' }).click();
    await expect(cards(page)).toHaveCount(total);
    await expect(search(page)).toHaveValue('');
  });
});

test('/research shows twelve articles at a time and keeps every link in the page', async ({ page }) => {
  await openHydrated(page, '/research');
  const items = page.locator('.research-grid > li');
  const visible = page.locator('.research-grid > li:visible');
  const more = page.getByTestId('research-more');
  // One article is the featured card above the list, so the list holds the rest.
  await expect(items).toHaveCount(total - 1);
  await expect(visible).toHaveCount(12);
  await expect(more).toHaveText('Show 12 more articles');
  await more.click();
  await expect(visible).toHaveCount(24);
  await more.click();
  await expect(visible).toHaveCount(total - 1);
  await expect(more).toHaveCount(0);

  // A search starts again from the first twelve and hides the button when everything fits.
  await page.getByRole('searchbox').fill('cement');
  await expect(more).toHaveCount(0);
  await page.getByRole('searchbox').fill('');
  await expect(visible).toHaveCount(12);
});

test.describe('category pages', () => {
  for (const [slug, size] of categories) {
    test(`/research/${slug} has ${size} articles`, async ({ page }) => {
      await openHydrated(page, `/research/${slug}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.locator('.inner-lead')).not.toBeEmpty();
      await expect(count(page)).toHaveText(size === 1 ? '1 article' : `${size} articles`);
      await expect(page.locator('.research-grid .research-card')).toHaveCount(size);
      await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', new RegExp(`/research/${slug}$`));
      await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Research' })).toHaveAttribute('href', '/research');
      await expectNoBannedText(page);
    });
  }

  test('an unknown category is a 404', async ({ page }) => {
    const response = await page.goto('/research/not-a-category');
    expect(response?.status()).toBe(404);
  });
});

test('the homepage shows the three newest research cards', async ({ page }) => {
  await openHydrated(page, '/');
  const section = page.locator('#latest-research');
  await expect(section.getByRole('heading', { level: 2, name: 'Latest research' })).toBeVisible();
  await expect(section.locator('.research-card')).toHaveCount(3);
  await expect(section.getByRole('heading', { level: 3 })).toHaveCount(3);
  await expect(section.getByRole('link', { name: 'All research' })).toHaveAttribute('href', '/research');
  await expectNoBannedText(page);
});

test('the header has Research right after Product, and the footer links to research', async ({ page }) => {
  await openHydrated(page, '/research');
  const labels = await page.locator('#site-navigation a:not(.nav-mobile-signin)').allInnerTexts();
  expect(labels.slice(0, 2)).toEqual(['Product', 'Research']);
  await expect(page.locator('#site-navigation').getByRole('link', { name: 'Research' })).toHaveAttribute('aria-current', 'page');
  const footer = page.locator('.site-footer');
  await expect(footer.getByRole('link', { name: 'Research', exact: true })).toHaveAttribute('href', '/research');
  await expect(footer.getByRole('link', { name: 'Methodology' })).toHaveAttribute('href', '/research/methodology');
  await expect(footer.getByRole('link', { name: 'Demo' })).toHaveAttribute('href', '/demo');
});

test('the header fits on one row at 1024px', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 800 });
  await openHydrated(page, '/research');
  const box = async (selector: string) => (await page.locator(selector).boundingBox())!;
  const [nav, actions, row] = [await box('#site-navigation'), await box('.nav-actions'), await box('.site-nav')];
  expect(nav.x + nav.width).toBeLessThanOrEqual(actions.x);
  expect(actions.x + actions.width).toBeLessThanOrEqual(row.x + row.width + 1);
});

test.describe('no sideways scroll', () => {
  for (const width of [360, 768, 1024, 1440]) {
    test(`${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ['/research', '/research/macro-policy']) {
        await openHydrated(page, path);
        const sizes = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
        expect(sizes.scroll, `${path} at ${width}px`).toBeLessThanOrEqual(sizes.client);
      }
    });
  }
});
