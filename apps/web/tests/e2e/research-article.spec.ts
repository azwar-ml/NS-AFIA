import { expect, test } from '@playwright/test';

/** One article from each category. The titles are checked against the files in content/research. */
const articles = [
  { path: '/research/macro-policy/exports-rose-trade-gap-widened', title: 'Exports Rose, Yet July’s Trade Gap Widened to $3.95bn', date: '6 Aug 2026' },
  { path: '/research/market-structure/july-return-hid-the-route', title: 'July Ended 2.3% Lower. The Route Was +4.0%, −8.8%, Then +3.0%.', date: '1 Aug 2026' },
  { path: '/research/sector-deep-dives/cement-psdp-dispatch-timing-gap', title: 'Cement Demand Is Strong. The Public Sector Development Programme Impact Is Still Early.', date: '4 Jul 2026' },
  { path: '/research/institutional-flows/banks-flow-split-july-8-2026', title: 'When PSX Fell, Banks Were Buying', date: '8 Jul 2026' },
  { path: '/research/company-analysis/acpl-sales-profit-bridge', title: 'Attock Cement’s Sales Rose 33%, but Profit Nearly Doubled: The FY26 Earnings Bridge', date: '12 Aug 2026' },
  { path: '/research/educational/dividend-percentage-is-not-return', title: 'A 2,130% Dividend Is Not a 2,130% Return', date: '2 Aug 2026' },
];

const hasSidewaysScroll = () => document.documentElement.scrollWidth > document.documentElement.clientWidth;

for (const article of articles) {
  test(`article opens: ${article.path}`, async ({ page }) => {
    const response = await page.goto(article.path);
    expect(response?.status()).toBe(200);

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(article.title);
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Research', exact: true })).toBeVisible();
    await expect(page.getByTestId('article-byline')).toHaveText('NS-AFIA Research');
    await expect(page.getByTestId('article-date')).toContainText(article.date);
    await expect(page.getByTestId('article-reading-time')).toHaveText(/^\d+ min read$/);

    // The contents list links to headings that exist on the page.
    const contents = page.getByTestId('article-contents');
    await expect(contents).toBeVisible();
    const links = contents.getByRole('link');
    expect(await links.count()).toBeGreaterThan(2);
    const firstTarget = await links.first().getAttribute('href');
    expect(firstTarget).toMatch(/^#[a-z0-9-]+$/);
    await expect(page.locator(`[id="${firstTarget!.slice(1)}"]`)).toBeVisible();

    await expect(page.getByTestId('article-closing')).toContainText('Education and analysis, not investment advice.');

    const relatedPaths = await page.getByTestId('article-related').locator('li a').evaluateAll((items) => items.map((item) => item.getAttribute('href')));
    expect(relatedPaths).toHaveLength(3);
    expect(new Set(relatedPaths).size).toBe(3);
    expect(relatedPaths).not.toContain(article.path);
    for (const path of relatedPaths) expect(path).toMatch(/^\/research\/[a-z-]+\/[a-z0-9-]+$/);

    // Search engines get the article data, with the house byline.
    const data = JSON.parse((await page.locator('script[type="application/ld+json"]').first().textContent()) ?? '{}');
    expect(data['@type']).toBe('Article');
    expect(data.author.name).toBe('NS-AFIA Research');
    expect(data.publisher.name).toBe('NS-AFIA');

    expect(await page.evaluate(hasSidewaysScroll)).toBe(false);
  });
}

test('a wide table scrolls inside its own box on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/research/company-analysis/acpl-sales-profit-bridge');

  // On a phone the contents list is a closed block that opens.
  const contents = page.getByTestId('article-contents-narrow');
  await expect(contents).toBeVisible();
  await expect(page.getByTestId('article-contents')).toBeHidden();
  await contents.locator('summary').click();
  await expect(contents.getByRole('link').first()).toBeVisible();

  // A table with four short columns fits the phone: every column shows and nothing asks the reader to scroll.
  const fitting = page.locator('.ra-table-scroll').first();
  await expect(fitting.locator('thead th')).toHaveCount(4);
  const fit = await fitting.evaluate((element) => ({ inner: element.scrollWidth, outer: element.clientWidth }));
  expect(fit.inner).toBeLessThanOrEqual(fit.outer);
  await expect(page.getByTestId('table-scroll-hint')).toHaveCount(0);
  expect(await page.evaluate(hasSidewaysScroll)).toBe(false);

  // A table with five columns is too wide: it scrolls inside its own box and a line above it says so.
  await page.goto('/research/sector-deep-dives/ep-sector-breakdown-q3-fy26');
  const box = page.locator('.ra-table-scroll').filter({ has: page.locator('thead th:nth-child(5)') }).first();
  await box.scrollIntoViewIfNeeded();
  await expect(box).toHaveAttribute('tabindex', '0');
  const size = await box.evaluate((element) => ({ inner: element.scrollWidth, outer: element.clientWidth }));
  expect(size.inner).toBeGreaterThan(size.outer);
  await expect(page.getByTestId('table-scroll-hint').first()).toHaveText('Scroll sideways to see more.');

  // The keyboard can reach the box and move it.
  await box.focus();
  await expect(box).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => box.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);

  expect(await page.evaluate(hasSidewaysScroll)).toBe(false);
});

test('a figure fits a phone and opens at full size in a new tab', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/research/macro-policy/exports-rose-trade-gap-widened');
  const figure = page.getByTestId('figure-full-size').first();
  await figure.scrollIntoViewIfNeeded();
  await expect(figure).toHaveAttribute('href', /^\/research\/figures\/.+\.svg$/);
  await expect(figure).toHaveAttribute('target', '_blank');
  const size = await figure.evaluate((element) => ({ inner: element.scrollWidth, outer: element.clientWidth }));
  expect(size.inner).toBeLessThanOrEqual(size.outer);
  expect(await page.evaluate(hasSidewaysScroll)).toBe(false);
});

test('the cards under an article do not repeat an article the text already links', async ({ page }) => {
  await page.goto('/research/company-analysis/pakgen-share-owns-now');
  const related = page.getByTestId('article-related');
  await expect(related.locator('.research-card')).toHaveCount(3);
  await expect(related.locator('a[href="/research/company-analysis/slm-import-substitution-dollar-exposure"]')).toHaveCount(0);
});

test('the methodology page opens', async ({ page }) => {
  const response = await page.goto('/research/methodology');
  expect(response?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Research methodology');
  await expect(page.getByRole('heading', { level: 2, name: 'Which sources count' })).toBeVisible();
  await expect(page.getByRole('table')).toBeVisible();
  await expect(page.getByTestId('article-contents').getByRole('link', { name: 'What we never publish' })).toBeVisible();
  expect(await page.evaluate(hasSidewaysScroll)).toBe(false);
});

test('an address that is not an article is a 404', async ({ page }) => {
  const response = await page.goto('/research/macro-policy/no-such-article');
  expect(response?.status()).toBe(404);
});
