import { expect, test, type Page } from '@playwright/test';
import { ENTERPRISE, FEATURES, PLANS, limitLabel } from '@ns-afia/plan-rules';
import { questions } from '../../src/components/public-site/content';

const problems = new WeakMap<Page, string[]>();

// The same guard as public-site.spec.ts: a page error or console error fails the test. The API is off on purpose.
test.beforeEach(async ({ page }) => {
  const found: string[] = [];
  problems.set(page, found);
  page.on('pageerror', error => found.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) found.push(message.text());
  });
});
test.afterEach(({ page }) => { expect(problems.get(page)).toEqual([]); });

async function openHydrated(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
}

/** Relative luminance of a CSS colour such as "rgb(8, 20, 18)", from 0 (black) to 1 (white). */
function luminance(colour: string) {
  const [r, g, b] = (colour.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number).map(value => {
    const channel = value / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test('homepage sections come in the agreed order', async ({ page }) => {
  await openHydrated(page, '/');
  const order = await page.locator('main > *').evaluateAll(sections => sections.map(section => section.id || section.className.split(' ')[0]));
  // The walkthrough sits between the stock table and "what works today" once its address is set.
  expect(order).toEqual(['site-hero', 'top-stocks', 'latest-research', 'today', 'pricing', 'questions', 'assistant']);
  await expect(page.getByRole('contentinfo')).toBeVisible();
});

test('walkthrough section stays hidden while its address is empty', async ({ page }) => {
  await openHydrated(page, '/');
  await expect(page.locator('#walkthrough')).toHaveCount(0);
  await expect(page.locator('video')).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'See the preview' })).toHaveAttribute('href', '/product#platform');
});

for (const [width, file] of [[1440, 'psx-hero-1080.mp4'], [390, 'psx-hero-720.mp4']] as const) {
  test(`hero starts the new video by itself at ${width}px`, async ({ page }) => {
    const media: string[] = [];
    page.on('request', request => { if (/\.(mp4|webm)(\?|$)/.test(request.url())) media.push(new URL(request.url()).pathname); });
    await page.setViewportSize({ width, height: 844 });
    await openHydrated(page, '/');
    const video = page.locator('.site-hero video');
    await expect(video).toHaveAttribute('src', new RegExp(`/videos/${file.replace('.', '\\.')}$`));
    expect(await video.evaluate((element: HTMLVideoElement) => [element.muted, element.loop, element.controls])).toEqual([true, true, false]);
    await expect(page.locator('.site-hero img')).toHaveAttribute('src', '/images/psx-hero-poster.webp');
    expect(media.every(path => path === `/videos/${file}`)).toBe(true);
    await expect(page.getByText('Play motion')).toHaveCount(0);
    expect(await page.content()).not.toContain('psx-research-motion');
    // The test browser cannot decode H.264, so the video reports an error here. That is not a page problem.
    problems.set(page, []);
  });
}

test.describe('header is dark in both themes', () => {
  for (const theme of ['dark', 'light']) {
    test(`${theme}: clear over the hero, dark and blurred after scrolling, dark on inner pages`, async ({ page }) => {
      await page.addInitScript(value => localStorage.setItem('nsafia-site-theme', value), theme);
      await openHydrated(page, '/');
      const header = page.locator('.site-header');
      const style = () => header.evaluate(element => { const s = getComputedStyle(element); return { colour: s.backgroundColor, image: s.backgroundImage, blur: s.backdropFilter, text: s.color }; });
      const top = await style();
      expect(top.colour).toBe('rgba(0, 0, 0, 0)');
      expect(top.image).toContain('gradient');
      expect(luminance(top.text)).toBeGreaterThan(0.7);
      await page.mouse.wheel(0, 900);
      await expect(header).toHaveClass(/is-scrolled/);
      await expect.poll(async () => (await style()).colour).toBe('rgba(8, 20, 18, 0.9)');
      const scrolled = await style();
      expect(scrolled.blur).toContain('blur');
      expect(luminance(scrolled.text)).toBeGreaterThan(0.7);
      for (const path of ['/pricing', '/faq', '/product']) {
        await openHydrated(page, path);
        const inner = await style();
        expect(luminance(inner.colour), `${path} header background`).toBeLessThan(0.02);
        expect(luminance(inner.text), `${path} header text`).toBeGreaterThan(0.7);
      }
    });

    test(`${theme}: the phone menu is dark too`, async ({ page }) => {
      await page.addInitScript(value => localStorage.setItem('nsafia-site-theme', value), theme);
      await page.setViewportSize({ width: 900, height: 800 });
      await openHydrated(page, '/pricing');
      await page.getByRole('button', { name: 'Open menu' }).click();
      const menu = page.locator('#site-navigation');
      await expect(menu).toBeVisible();
      expect(luminance(await menu.evaluate(element => getComputedStyle(element).backgroundColor))).toBeLessThan(0.02);
      expect(luminance(await menu.getByRole('link', { name: 'Product' }).evaluate(element => getComputedStyle(element).color))).toBeGreaterThan(0.4);
    });
  }
});

test.describe('top 15 stocks', () => {
  test('desktop: a table of PSX figures with the source link', async ({ page }) => {
    await openHydrated(page, '/');
    const section = page.locator('#top-stocks');
    await expect(section.getByRole('heading', { level: 2 })).toHaveText('Top 15 stocks');
    await expect(section).not.toContainText(/sample/i);
    const table = section.getByRole('table');
    await expect(table).toBeVisible();
    await expect(table.locator('tbody tr')).toHaveCount(15);
    await expect(section).toContainText('The 15 largest KSE-100 companies by index weight.');
    await expect(section).not.toContainText('KMI-30');
    for (const heading of ['Symbol', 'Company', 'Price', 'Change', 'Change %', 'Index weight', 'Volume']) await expect(table.getByRole('columnheader', { name: new RegExp(`^${heading}`) }).first()).toBeVisible();
    await expect(table.locator('tbody tr a[href^="https://dps.psx.com.pk/company/"]')).toHaveCount(15);
    const source = section.locator('.top-stocks-source').getByRole('link', { name: /PSX/ });
    await expect(source).toHaveAttribute('href', 'https://dps.psx.com.pk/indices/KSE100');
    await expect(source).toHaveAttribute('target', '_blank');
    await expect(source).toHaveAttribute('rel', /noopener/);
    await expect(section.locator('.top-stocks-source')).toContainText(/Source: PSX.*Read on .+ PKT\. Updated once every trading day\./);
    await expect(section.locator('img')).toHaveCount(0);
  });

  test('a stock opens its facts with a link to the chart on PSX', async ({ page }) => {
    await openHydrated(page, '/');
    const open = page.locator('#top-stocks table tbody').getByRole('button').first();
    const symbol = (await open.innerText()).trim();
    await open.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('heading')).toContainText(symbol);
    for (const fact of ['Previous close (PKR)', 'Price (PKR)', 'Change (PKR)', 'Change %', 'Index weight', 'Volume (shares)', 'Free-float market value (PKR million)']) await expect(dialog.getByText(fact, { exact: true })).toBeVisible();
    await expect(dialog).not.toContainText(/sample/i);
    // The chart is on PSX: nothing is drawn here.
    await expect(dialog.locator('canvas')).toHaveCount(0);
    const link = dialog.getByRole('link', { name: /See the chart on PSX/ });
    await expect(link).toHaveAttribute('href', `https://dps.psx.com.pk/company/${symbol}`);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', /noopener/);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(open).toBeFocused();
  });

  test('phone: a compact list, and the page does not scroll sideways', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openHydrated(page, '/');
    const section = page.locator('#top-stocks');
    await expect(section.getByRole('table')).toBeHidden();
    const cards = section.getByRole('listitem');
    await expect(cards).toHaveCount(15);
    const list = section.getByRole('list');
    expect(await list.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const symbol = (await cards.nth(2).locator('.top-stocks-item-symbol').innerText()).trim();
    await cards.nth(2).getByRole('button').click();
    await expect(page.getByRole('dialog').getByRole('heading')).toContainText(symbol);
    await expect(page.getByRole('dialog').getByRole('link', { name: /See the chart on PSX/ })).toHaveAttribute('href', `https://dps.psx.com.pk/company/${symbol}`);
    await page.getByRole('button', { name: 'Close details' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
  });
});

test('the homepage never says "Live"', async ({ page }) => {
  await openHydrated(page, '/');
  expect(await page.locator('body').innerText()).not.toMatch(/\blive\b/i);
  const labels = await page.locator('[aria-label], [alt], [title]').evaluateAll(elements => elements.map(element => [element.getAttribute('aria-label'), element.getAttribute('alt'), element.getAttribute('title')].join(' ')));
  expect(labels.filter(label => /\blive\b/i.test(label))).toEqual([]);
});

test.describe('pricing', () => {
  test('homepage shows the plan cards and links to the comparison', async ({ page }) => {
    await openHydrated(page, '/');
    const section = page.locator('#pricing');
    await expect(section.locator('.pricing-grid article')).toHaveCount(4);
    await expect(section.getByRole('table')).toHaveCount(0);
    await expect(section.getByText('Provisional', { exact: true })).toHaveCount(3);
    await expect(section.getByRole('link', { name: 'Compare every feature' })).toHaveAttribute('href', '/pricing');
    await expect(section).not.toContainText(/\bBuy\b/);
  });

  test('the selected billing period looks different from the other', async ({ page }) => {
    await openHydrated(page, '/pricing');
    const segment = (name: string) => page.locator('label').filter({ has: page.getByRole('radio', { name }) });
    const fill = (name: string) => segment(name).evaluate(element => getComputedStyle(element).backgroundColor);
    await expect(page.getByRole('radio', { name: 'Monthly' })).toBeChecked();
    expect(await fill('Monthly')).not.toBe(await fill('Annual'));
    const selected = await fill('Monthly');
    await page.getByRole('radio', { name: 'Annual' }).check();
    await expect.poll(() => fill('Annual')).toBe(selected);
    expect(await fill('Monthly')).not.toBe(selected);
    // Arrow keys move the choice, as with any radio group.
    await page.getByRole('radio', { name: 'Annual' }).press('ArrowLeft');
    await expect(page.getByRole('radio', { name: 'Monthly' })).toBeChecked();
  });

  test('the comparison names every feature and marks each plan', async ({ page }) => {
    await openHydrated(page, '/pricing');
    const table = page.getByRole('table');
    // The rows come from the shared plan rules, which the API also reads. A feature or limit that differs fails here.
    await expect(table.locator('tbody tr')).toHaveCount(FEATURES.length + ENTERPRISE.extras.length);
    for (const feature of FEATURES) {
      const cells = table.getByRole('row').filter({ has: page.getByRole('rowheader', { name: new RegExp(`^${feature.name} ${feature.status}$`) }) }).getByRole('cell');
      await expect(cells).toHaveCount(PLANS.length + 1);
      for (const [index, plan] of PLANS.entries()) await expect(cells.nth(index)).toHaveText(limitLabel(plan.id, feature.key));
    }
    await expect(page.locator('main')).not.toContainText('Capability');
    for (const plan of ['Free', 'Investor', 'Professional', 'Enterprise']) await expect(table.getByRole('columnheader', { name: plan })).toBeVisible();
    const row = table.getByRole('row', { name: /Backtesting/ });
    await expect(row.getByRole('cell')).toHaveText([/Not included/, /Not included/, /Included/, /Included/]);
    await expect(page.locator('.pricing-grid article').filter({ hasText: 'Start here' })).toHaveCount(1);
    await expect(page.locator('main').getByText('Provisional', { exact: true })).toHaveCount(3);
  });
});

test.describe('questions', () => {
  test('one answer is open at a time and the keyboard works', async ({ page }) => {
    await openHydrated(page, '/');
    const list = page.locator('#questions .faq-list');
    const items = list.locator('details');
    await expect(items).toHaveCount(8);
    const open = () => items.evaluateAll(all => all.map((item, index) => (item as HTMLDetailsElement).open ? index : -1).filter(index => index >= 0));
    expect(await open()).toEqual([]);
    await items.nth(0).locator('summary').click();
    expect(await open()).toEqual([0]);
    await expect(items.nth(0).locator('p')).toBeVisible();
    await items.nth(2).locator('summary').click();
    expect(await open()).toEqual([2]);
    await page.keyboard.press('ArrowDown');
    await expect(items.nth(3).locator('summary')).toBeFocused();
    await page.keyboard.press('Enter');
    expect(await open()).toEqual([3]);
    await page.keyboard.press('End');
    await expect(items.nth(7).locator('summary')).toBeFocused();
    await page.keyboard.press('Home');
    await expect(items.nth(0).locator('summary')).toBeFocused();
    await page.keyboard.press('Space');
    expect(await open()).toEqual([0]);
    await page.keyboard.press('Space');
    expect(await open()).toEqual([]);
    await expect(page.locator('#questions').getByRole('link', { name: 'All questions' })).toHaveAttribute('href', '/faq');
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0);
  });

  test('/faq lists every question and describes them for search engines', async ({ page }) => {
    await openHydrated(page, '/faq');
    await expect(page.locator('.faq-list details')).toHaveCount(questions.length);
    const data = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent() ?? '{}');
    expect(data['@context']).toBe('https://schema.org');
    expect(data['@type']).toBe('FAQPage');
    expect(data.mainEntity.map((entry: { name: string }) => entry.name)).toEqual(questions.map(([question]) => question));
    expect(data.mainEntity[0].acceptedAnswer).toEqual({ '@type': 'Answer', text: questions[0][1] });
    await expect(page.locator('main')).not.toContainText(/60 seconds/);
  });

  test('answers open without JavaScript', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/faq');
    const first = page.locator('.faq-list details').first();
    await first.locator('summary').click();
    await expect(first.locator('p')).toBeVisible();
    await context.close();
  });
});

test('the question box is marked Available, says it is not AI and keeps the AI assistant Planned', async ({ page }) => {
  await openHydrated(page, '/');
  const section = page.locator('#assistant');
  await expect(section.getByRole('heading', { level: 2 })).toHaveText('Ask a question');
  await expect(section.getByText('Prepared answers from published pages, not AI')).toBeVisible();
  // The search works today. The AI assistant is a later feature and keeps its own label.
  await expect(section.locator('.assistant-copy > .status-label')).toHaveText('Available');
  await expect(section.locator('.assistant-planned')).toContainText('Planned');
  await expect(section.locator('.assistant-planned')).toContainText('AI research assistant');
  await expect(section.locator('.assistant-planned')).toContainText('Not built yet');
  // A real form: a labelled box and a button. Nothing is fetched or linked until the visitor uses it.
  await expect(section.getByRole('search').getByLabel('Your question')).toBeEditable();
  await expect(section.getByRole('button', { name: 'Search' })).toBeVisible();
  await expect(section.getByRole('link')).toHaveCount(0);
});

test('the example questions are shortcuts that fill the box and show a prepared answer', async ({ page }) => {
  await openHydrated(page, '/');
  const section = page.locator('#assistant');
  const thread = section.locator('.assistant-thread');
  const choices = section.getByRole('group', { name: 'Example questions' }).getByRole('button');
  await expect(choices).toHaveCount(4);
  await choices.nth(0).click();
  await expect(section.getByLabel('Your question')).toHaveValue('What is the KSE-100?');
  await expect(thread).toContainText('main index of the Pakistan Stock Exchange');
  await expect(thread.getByRole('link', { name: 'Open the price table' })).toHaveAttribute('href', '/markets');
  // The last example asks for advice, so it gets the fixed reply and no search result.
  await choices.nth(3).click();
  await expect(thread).toContainText('NS-AFIA does not give buy or sell advice.');
  await expect(thread).not.toContainText('main index of the Pakistan Stock Exchange');
  await expect(thread.getByRole('link', { name: 'Risk disclosure' })).toHaveAttribute('href', '/risk-disclosure');
});

test.describe('motion', () => {
  test('a section fades in once when it scrolls into view', async ({ page }) => {
    await openHydrated(page, '/');
    const section = page.locator('#assistant');
    await expect(section).toHaveAttribute('data-reveal', 'wait');
    await section.scrollIntoViewIfNeeded();
    await expect(section).toHaveAttribute('data-reveal', 'in');
    await expect.poll(() => section.evaluate(element => getComputedStyle(element).opacity)).toBe('1');
    await page.mouse.wheel(0, -4000);
    await expect(section).toHaveAttribute('data-reveal', 'in');
  });

  test('nothing is hidden or animated for visitors who prefer reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openHydrated(page, '/');
    await expect(page.locator('[data-reveal=wait]')).toHaveCount(0);
    expect(await page.locator('[data-reveal]').evaluateAll(sections => sections.map(section => getComputedStyle(section).opacity))).toEqual(['1', '1', '1', '1', '1', '1']);
  });
});

test('/product keeps the sections that left the homepage', async ({ page }) => {
  await openHydrated(page, '/product');
  for (const heading of ['What NS-AFIA is', 'See how it is laid out', 'From evidence to explanation', 'Shariah screening that shows its working', 'Look around before you sign up']) {
    await expect(page.getByRole('heading', { level: 2, name: heading })).toBeVisible();
  }
  await expect(page.locator('.trust-strip')).toContainText('Missing evidence is never a pass');
  await expect(page.locator('#platform .showcase')).toBeVisible();
  await expect(page.locator('.screen-panel')).toBeVisible();
});

test('no public link is broken', async ({ page, request }) => {
  const targets = new Map<string, string>();
  for (const path of ['/', '/product', '/pricing', '/faq']) {
    await openHydrated(page, path);
    for (const href of await page.locator('a[href]').evaluateAll(links => links.map(link => link.getAttribute('href') ?? ''))) {
      if (!targets.has(href)) targets.set(href, path);
    }
  }
  const broken: string[] = [];
  for (const [href, from] of targets) {
    if (/^https:\/\/dps\.psx\.com\.pk\/(indices\/KSE100|company\/[A-Z0-9]+)$/.test(href)) continue; // checked by hand, not from a test
    if (!href.startsWith('/') && !href.startsWith('#')) { broken.push(`${href} on ${from}: unexpected outside link`); continue; }
    const [path, anchor] = href.split('#');
    const response = await request.get(path || from);
    if (response.status() >= 400) { broken.push(`${href} on ${from}: ${response.status()}`); continue; }
    if (anchor && !new RegExp(`id="${anchor}"`).test(await response.text())) broken.push(`${href} on ${from}: no #${anchor}`);
  }
  expect(broken).toEqual([]);
});
