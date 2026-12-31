import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { parseKse100Html, topByIndexWeight } from '../../src/lib/market/parse';

/*
 * The homepage stock table, fed by the local stand-in for PSX (invented companies, see fixtures/).
 * To run against a server that is already up, set E2E_BASE_URL, and point MARKET_FIXTURE_FILE and
 * MARKET_COUNT_URL at the page and the counter that server reads from.
 */
const fixtureFile = process.env.MARKET_FIXTURE_FILE ?? path.join(__dirname, 'fixtures', 'kse100.html');
const countUrl = process.env.MARKET_COUNT_URL ?? `http://127.0.0.1:${process.env.PSX_FIXTURE_PORT ?? 3298}/count`;

const parsed = parseKse100Html(readFileSync(fixtureFile, 'utf8'));
if (!parsed.ok) throw new Error(`The fixture page fails the "${parsed.check}" check.`);
const expected = topByIndexWeight(parsed.rows);

const twoDecimals = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const wholeNumber = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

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

async function openHome(page: Page) {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
}

async function requestCount(): Promise<number> {
  const response = await fetch(countUrl);
  expect(response.ok, `${countUrl} should answer`).toBe(true);
  return Number(await response.text());
}

test('the table shows the 15 largest companies from the page that was read', async ({ page }) => {
  await openHome(page);
  const section = page.locator('#top-stocks');
  await expect(section).toContainText('The 15 largest KSE-100 companies by index weight.');
  const rows = section.locator('table tbody tr');
  await expect(rows).toHaveCount(15);
  expect(await rows.locator('th[scope=row]').allInnerTexts()).toEqual(expected.map(row => row.symbol));

  for (const [index, company] of expected.entries()) {
    const row = rows.nth(index);
    await expect(row.locator('.top-stocks-col-name')).toContainText(company.name);
    await expect(row.locator('.top-stocks-col-price')).toHaveText(twoDecimals.format(company.price));
    await expect(row.locator('.top-stocks-col-weight')).toHaveText(`${twoDecimals.format(company.indexWeight)}%`);
    await expect(row.locator('.top-stocks-col-volume')).toHaveText(wholeNumber.format(company.volume));
    // Direction is written as a sign and a word, not only as a colour.
    const word = company.change > 0 ? 'Up' : company.change < 0 ? 'Down' : 'No change';
    const sign = company.change > 0 ? '+' : company.change < 0 ? '−' : '';
    await expect(row.locator('.top-stocks-col-change')).toHaveText(`${word}: ${sign}${twoDecimals.format(Math.abs(company.change))}`);
    await expect(row.locator('.top-stocks-col-percent')).toHaveText(`${sign}${twoDecimals.format(Math.abs(company.changePercent))}%`);
    // The name opens the company page on this site. The icon after it opens the company on PSX.
    await expect(row.getByRole('link', { name: company.name, exact: true })).toHaveAttribute('href', `/markets/${company.symbol}`);
    const link = row.getByRole('link', { name: `${company.symbol} on PSX (opens in a new tab)` });
    await expect(link).toHaveAttribute('href', `https://dps.psx.com.pk/company/${company.symbol}`);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', /noopener/);
  }
});

test('the source line names PSX, the reading time and the daily update', async ({ page }) => {
  await openHome(page);
  const source = page.locator('#top-stocks .top-stocks-source');
  await expect(source).toHaveText(/^Source: PSX \(opens in a new tab\)\. Read on \d{1,2} [A-Z][a-z]{2} \d{4}, \d{2}:\d{2} PKT\. Updated once every trading day\.$/);
  const link = source.getByRole('link', { name: /PSX/ });
  await expect(link).toHaveAttribute('href', 'https://dps.psx.com.pk/indices/KSE100');
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', /noopener/);
});

test('a company opens its facts with a link to the chart on PSX', async ({ page }) => {
  await openHome(page);
  const company = expected[3];
  const opener = page.locator('#top-stocks table').getByRole('button', { name: new RegExp(`^${company.symbol},`) });
  await opener.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('heading')).toContainText(company.symbol);
  await expect(dialog.getByRole('heading')).toContainText(company.name);
  const facts: [string, string][] = [
    ['Price (PKR)', twoDecimals.format(company.price)],
    ['Previous close (PKR)', twoDecimals.format(company.previousClose)],
    ['Change (PKR)', twoDecimals.format(Math.abs(company.change))],
    ['Change %', `${twoDecimals.format(Math.abs(company.changePercent))}%`],
    ['Index weight', `${twoDecimals.format(company.indexWeight)}%`],
    ['Volume (shares)', wholeNumber.format(company.volume)],
    ['Free-float market value (PKR million)', wholeNumber.format(company.marketCapMillions)],
  ];
  for (const [label, value] of facts) {
    const fact = dialog.locator('.top-stocks-facts > div').filter({ has: page.getByText(label, { exact: true }) });
    await expect(fact.locator('dd'), label).toContainText(value);
  }
  await expect(dialog).toContainText(/Source: PSX\. Read on .+ PKT\./);
  await expect(dialog.getByRole('link', { name: `Open the ${company.symbol} page` })).toHaveAttribute('href', `/markets/${company.symbol}`);
  const link = dialog.getByRole('link', { name: /See the chart on PSX/ });
  await expect(link).toHaveAttribute('href', `https://dps.psx.com.pk/company/${company.symbol}`);
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', /noopener/);
  // No drawn chart and no chart library: the only chart is the one on PSX.
  await expect(page.locator('canvas')).toHaveCount(0);
  await expect(dialog).not.toContainText(/TradingView/i);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test('nothing on the homepage is called a sample and no chart is drawn', async ({ page }) => {
  await openHome(page);
  const section = page.locator('#top-stocks');
  await expect(section).not.toContainText(/sample/i);
  await expect(section).not.toContainText('Prices are not available right now.');
  await expect(section.locator('canvas, svg.top-stocks-spark')).toHaveCount(0);
  expect(await page.locator('body').innerText()).not.toMatch(/Sample data|TradingView/);
});

test('phone: a compact list with the same companies and no sideways scroll', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openHome(page);
  const section = page.locator('#top-stocks');
  await expect(section.getByRole('table')).toBeHidden();
  const items = section.locator('.top-stocks-list').getByRole('listitem');
  await expect(items).toHaveCount(15);
  await expect(items.first()).toContainText(expected[0].symbol);
  await expect(items.first()).toContainText(twoDecimals.format(expected[0].price));
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const box = await items.first().getByRole('button').boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(44);
});

test('ten page loads do not ask PSX again', async ({ page }) => {
  await openHome(page);
  const before = await requestCount();
  for (let load = 0; load < 10; load += 1) {
    await page.goto('/');
    await expect(page.locator('#top-stocks table tbody tr')).toHaveCount(15);
  }
  const after = await requestCount();
  expect(after).toBe(before);
  // One reading per trading day. It is made while the site is built, or not at all when a build earlier the same day saved it.
  if (!process.env.E2E_BASE_URL) expect(after).toBeLessThanOrEqual(1);
});
