import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { parseKse100Html, topByIndexWeight } from '../../src/lib/market/parse';

/*
 * The public company pages, /markets/SYMBOL, fed by the local stand-in for PSX (invented companies, see fixtures/).
 * To run against a server that is already up, set E2E_BASE_URL, and point MARKET_FIXTURE_FILE and
 * MARKET_COUNT_URL at the page and the counter that server reads from.
 */
const fixtureFile = process.env.MARKET_FIXTURE_FILE ?? path.join(__dirname, 'fixtures', 'kse100.html');
const countUrl = process.env.MARKET_COUNT_URL ?? `http://127.0.0.1:${process.env.PSX_FIXTURE_PORT ?? 3298}/count`;

const parsed = parseKse100Html(readFileSync(fixtureFile, 'utf8'));
if (!parsed.ok) throw new Error(`The fixture page fails the "${parsed.check}" check.`);
const expected = topByIndexWeight(parsed.rows);
const inReading = new Set(expected.map(row => row.symbol));

const twoDecimals = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const wholeNumber = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const upToTwoDecimals = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

/** A real company that the fallback list names and a research article is about. It is not in the invented reading. */
const named = { symbol: 'UBL', name: 'United Bank Limited', article: '/research/company-analysis/ubl-h1-2026-earnings-quality' };
/** An article about a company that has no page here: its symbol must stay plain text. */
const articleWithoutCompanyPage = { path: '/research/company-analysis/acpl-sales-profit-bridge', symbol: 'ACPL' };

const problems = new WeakMap<Page, string[]>();

// A page error or console error fails the test. The API is off on purpose.
test.beforeEach(async ({ page }) => {
  const found: string[] = [];
  problems.set(page, found);
  page.on('pageerror', error => found.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) found.push(message.text());
  });
});
test.afterEach(({ page }) => { expect(problems.get(page)).toEqual([]); });

async function requestCount(): Promise<number> {
  const response = await fetch(countUrl);
  expect(response.ok, `${countUrl} should answer`).toBe(true);
  return Number(await response.text());
}

const sidewaysScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

// The largest company does not move, the others shown here rise or fall: all three directions are covered.
const samples = [expected[0], expected.find(row => row.change > 0), expected.find(row => row.change < 0)].flatMap(row => (row ? [row] : []));

for (const company of samples) {
  test(`${company.symbol}: the page shows the figures PSX gave and where they came from`, async ({ page }) => {
    const response = await page.goto(`/markets/${company.symbol}`);
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(`${company.name} (${company.symbol}) | NS-AFIA`);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', new RegExp(`/markets/${company.symbol}$`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(company.name);

    const word = company.change > 0 ? 'Up' : company.change < 0 ? 'Down' : 'No change';
    const sign = company.change > 0 ? '+' : company.change < 0 ? '−' : '';
    const figures = page.getByTestId('company-figures');
    const facts: [fact: string, label: string, value: string][] = [
      ['price', 'Price (PKR)', twoDecimals.format(company.price)],
      ['change', 'Change (PKR)', `${word}: ${sign}${twoDecimals.format(Math.abs(company.change))}`],
      ['change-percent', 'Change %', `${sign}${twoDecimals.format(Math.abs(company.changePercent))}%`],
      ['previous-close', 'Previous close (PKR)', twoDecimals.format(company.previousClose)],
      ['index-weight', 'KSE-100 index weight', `${twoDecimals.format(company.indexWeight)}%`],
      ['volume', 'Volume (shares)', wholeNumber.format(company.volume)],
      ['free-float', 'Free float (million shares)', upToTwoDecimals.format(company.freeFloatMillions)],
      ['market-value', 'Free-float market value (PKR million)', wholeNumber.format(company.marketCapMillions)],
    ];
    // The PSX column is price times free-float shares, and the page says so.
    await expect(figures.locator('[data-note="free-float-value"]')).toContainText('price times the shares that the public can trade');
    for (const [fact, label, value] of facts) {
      const group = figures.locator(`[data-fact="${fact}"]`);
      await expect(group.locator('dt'), fact).toHaveText(label);
      await expect(group.locator('dd'), fact).toHaveText(value);
    }
    // The page read by the tests gives every figure, so nothing is marked as missing.
    await expect(figures).not.toContainText('Not available');

    const source = page.locator('.company-page .top-stocks-source');
    await expect(source).toHaveText(/^Source: PSX \(opens in a new tab\)\. Read on \d{1,2} [A-Z][a-z]{2} \d{4}, \d{2}:\d{2} PKT\. Updated once every trading day\.$/);
    const sourceLink = source.getByRole('link', { name: /PSX/ });
    await expect(sourceLink).toHaveAttribute('href', 'https://dps.psx.com.pk/indices/KSE100');
    await expect(sourceLink).toHaveAttribute('target', '_blank');
    await expect(sourceLink).toHaveAttribute('rel', /noopener/);

    const psxLink = page.getByTestId('company-psx-link');
    await expect(psxLink).toHaveAttribute('href', `https://dps.psx.com.pk/company/${company.symbol}`);
    await expect(psxLink).toHaveAttribute('target', '_blank');
    await expect(psxLink).toHaveAttribute('rel', /noopener/);
    await expect(page.locator('.company-page').getByRole('link', { name: 'Back to the market table' })).toHaveAttribute('href', '/markets');
  });
}

test('the page says what is not available yet, and gives no chart, score or opinion', async ({ page }) => {
  const company = expected[1];
  await page.goto(`/markets/${company.symbol}`);
  const missing = page.getByTestId('company-not-yet');
  await expect(missing.getByRole('heading', { level: 2 })).toHaveText('Not available yet');
  for (const title of ['Company accounts', 'Ratios', 'Price history']) await expect(missing.getByRole('heading', { level: 3, name: title, exact: true })).toBeVisible();
  await expect(missing.getByText('Planned', { exact: true })).toHaveCount(3);

  const main = page.locator('main');
  // No drawn chart and no chart library: the only chart is the one on PSX.
  await expect(main.locator('canvas, img, iframe')).toHaveCount(0);
  const text = await main.innerText();
  expect(text).not.toMatch(/\blive\b/i);
  expect(text).not.toMatch(/\b(buy|sell|hold)\b/i);
  expect(text).not.toMatch(/\b(score|rating|target price|recommend\w*|sample)\b/i);
  expect(text).not.toMatch(/TradingView/i);
  // No article names an invented company, and the page says so instead of leaving the section empty.
  await expect(page.getByTestId('company-research')).toContainText(`No NS-AFIA research article names ${company.symbol} yet.`);
  await expect(page.getByTestId('company-research').getByRole('link', { name: 'All research' })).toHaveAttribute('href', '/research');
});

test('a company an article is about lists that article, and the article links back', async ({ page }) => {
  const response = await page.goto(`/markets/${named.symbol}`);
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(`${named.name} (${named.symbol}) | NS-AFIA`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(named.name);
  await expect(page.getByTestId('company-psx-link')).toHaveAttribute('href', `https://dps.psx.com.pk/company/${named.symbol}`);
  if (!inReading.has(named.symbol)) {
    // Known by name only: the page says so and shows no figure.
    await expect(page.getByTestId('company-figures')).toHaveCount(0);
    await expect(page.locator('.company-page .top-stocks-empty')).toContainText('No figures for this company in the current reading.');
  }

  const research = page.getByTestId('company-research');
  await expect(research.locator(`a[href="${named.article}"]`)).toHaveCount(1);
  await research.locator(`a[href="${named.article}"]`).click();
  await page.waitForURL(`**${named.article}`);
  const companies = page.getByTestId('article-companies');
  const back = companies.getByRole('link', { name: `${named.symbol} company page` });
  await expect(back).toHaveAttribute('href', `/markets/${named.symbol}`);
  const box = await back.boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(44);
  await back.click();
  await page.waitForURL(`**/markets/${named.symbol}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(named.name);
});

test('an article does not link a company that has no page', async ({ page }) => {
  test.skip(inReading.has(articleWithoutCompanyPage.symbol), 'this reading has a page for the company');
  await page.goto(articleWithoutCompanyPage.path);
  const companies = page.getByTestId('article-companies');
  await expect(companies).toContainText(articleWithoutCompanyPage.symbol);
  await expect(companies.getByRole('link')).toHaveCount(0);
});

for (const address of ['/markets/NOPE1', '/markets/not-a-symbol', '/markets/ABCDEFGHIJKLMNOP']) {
  test(`an unknown symbol gets a friendly page, not an error: ${address}`, async ({ page }) => {
    const response = await page.goto(address);
    expect(response?.status()).toBe(404);
    const notice = page.getByTestId('company-not-found');
    await expect(notice.getByRole('heading', { level: 1 })).toHaveText('We have no page for that company.');
    await expect(notice.getByRole('link', { name: 'See the market table' })).toHaveAttribute('href', '/markets');
    await expect(notice.getByRole('link', { name: 'Read the research' })).toHaveAttribute('href', '/research');
    await expect(page.locator('main')).not.toContainText(/did not load|something went wrong/i);
    await expect(page.getByTestId('company-figures')).toHaveCount(0);
    // The site header and footer are still there.
    await expect(page.getByRole('banner').getByRole('link', { name: 'Markets' }).first()).toBeAttached();
  });
}

for (const tablePage of ['/', '/markets']) {
  test(`the stock table on ${tablePage} links every company to its page`, async ({ page }) => {
    await page.goto(tablePage);
    await page.waitForLoadState('networkidle');
    const rows = page.locator('#top-stocks table tbody tr');
    await expect(rows).toHaveCount(15);
    expect(await rows.locator('a[href^="/markets/"]').evaluateAll(links => links.map(link => link.getAttribute('href')))).toEqual(expected.map(row => `/markets/${row.symbol}`));

    const company = expected[4];
    await rows.nth(4).getByRole('link', { name: company.name, exact: true }).click();
    await page.waitForURL(`**/markets/${company.symbol}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(company.name);
    // The link opened the page and not the facts view of the row.
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.locator('.company-page').getByRole('link', { name: 'Back to the market table' }).click();
    await page.waitForURL('**/markets');
    await expect(page.locator('#top-stocks table tbody tr')).toHaveCount(15);
  });
}

test('phone: the facts view of a company links to its page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const company = expected[2];
  await page.locator('#top-stocks .top-stocks-list').getByRole('listitem').nth(2).getByRole('button').click();
  const link = page.getByRole('dialog').getByRole('link', { name: `Open the ${company.symbol} page` });
  await expect(link).toHaveAttribute('href', `/markets/${company.symbol}`);
  const box = await link.boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(44);
  await link.click();
  await page.waitForURL(`**/markets/${company.symbol}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(company.name);
  await expect(page.getByTestId('company-figures').locator('[data-fact=price] dd')).toHaveText(twoDecimals.format(company.price));
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
});

test('no sideways scroll at any width, in both themes', async ({ page }) => {
  const company = expected[3];
  for (const theme of ['dark', 'light']) {
    await page.goto(`/markets/${company.symbol}`);
    await page.evaluate(value => localStorage.setItem('nsafia-site-theme', value), theme);
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const address of [`/markets/${company.symbol}`, `/markets/${named.symbol}`, '/markets/NOPE1']) {
        await page.goto(address);
        // Dark is the default and has no attribute. Light is marked on the page.
        if (theme === 'light') await expect(page.locator('html')).toHaveAttribute('data-site-theme', 'light');
        else await expect(page.locator('html')).not.toHaveAttribute('data-site-theme', 'light');
        expect(await sidewaysScroll(page), `${address} at ${width}px, ${theme}`).toBeLessThanOrEqual(0);
      }
    }
  }
});

test('company pages do not ask PSX again', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#top-stocks table tbody tr')).toHaveCount(15);
  const before = await requestCount();
  for (const company of expected) {
    const response = await page.goto(`/markets/${company.symbol}`);
    expect(response?.status(), company.symbol).toBe(200);
    await expect(page.getByTestId('company-figures').locator('[data-fact=price] dd')).toHaveText(twoDecimals.format(company.price));
  }
  // A name-only page, an unknown symbol and an article that names companies read the same saved result.
  await page.goto(`/markets/${named.symbol}`);
  await page.goto('/markets/NOPE1');
  await page.goto(named.article);
  await expect(page.getByTestId('article-companies')).toBeVisible();
  const after = await requestCount();
  expect(after).toBe(before);
  // One reading per trading day. It is made while the site is built, or not at all when a build earlier the same day saved it.
  if (!process.env.E2E_BASE_URL) expect(after).toBeLessThanOrEqual(1);
});
