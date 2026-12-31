import { expect, test, type Page } from '@playwright/test';
import { questions } from '../../src/components/public-site/content';
import { glossaryTerms } from '../../src/components/public-site/glossary';
import { isAdviceQuestion } from '../../src/lib/site-search/advice';
import { editDistance, prepareIndex, search, tokenise, wordMatch } from '../../src/lib/site-search/scorer';
import type { SearchIndex } from '../../src/lib/site-search/types';

// The homepage question box: a search over published pages that runs in the browser, with no AI and no API.

test.describe('scorer, without a browser', () => {
  // Invented entries, so these tests do not change when an article is published.
  const index = prepareIndex({
    version: 1,
    entries: [
      { kind: 'faq', title: 'Who writes the research?', text: 'Articles are published by NS-AFIA Research.', href: '/faq' },
      { kind: 'faq', title: 'How is data verified?', text: 'Prices come from the PSX website and each reading is checked.', href: '/faq' },
      { kind: 'answer', title: 'What is the KSE-100?', text: 'The main index of the Pakistan Stock Exchange.', href: '/markets' },
      { kind: 'methodology', title: 'Which sources count', text: 'Primary sources are preferred for published figures.', href: '/research/methodology#which-sources-count' },
      { kind: 'article', title: 'A unit of a property trust is not a flat', text: 'What a unit holder owns.', href: '/research/market-structure/unit', category: 'market-structure', keywords: ['REIT', 'NAV'] },
      { kind: 'article', title: 'Reading a results notice', text: 'Earnings per share fell while revenue rose.', href: '/research/educational/results', category: 'educational', keywords: ['dividend'] },
    ],
  });
  const best = (question: string) => search(index, question)[0]?.entry.href ?? null;

  test('short forms and their long forms become the same word', () => {
    for (const [short, long] of [
      ['PSX', 'Pakistan Stock Exchange'],
      ['KSE100', 'KSE-100'],
      ['kse 100', 'KSE-100'],
      ['KMI30', 'KMI-30'],
      ['SBP', 'State Bank of Pakistan'],
      ['EPS', 'earnings per share'],
      ['P/E', 'price-to-earnings'],
      ['p/e', 'price to earnings'],
      ['NAV', 'net asset value'],
      ['ETFs', 'exchange-traded funds'],
      ['REITs', 'real estate investment trust'],
      ['IPO', 'initial public offering'],
      ['T-bill', 'treasury bills'],
      ['tbills', 'T-bills'],
    ]) {
      expect(tokenise(short), `${short} and ${long}`).toEqual(tokenise(long));
      expect(tokenise(short)).toHaveLength(1);
    }
  });

  test('question words are dropped and plurals are cut', () => {
    expect(tokenise('What is the KSE-100?')).toEqual(['kse100']);
    expect(tokenise('wat are companies')).toEqual(['company']);
    expect(tokenise('Who is it for?')).toEqual([]);
    // "eps" must not lose its last letter to the plural rule.
    expect(tokenise('EPS')).toEqual(['eps']);
  });

  test('counts letter changes, with a swap of two neighbours as one', () => {
    expect(editDistance('verified', 'verified', 2)).toBe(0);
    expect(editDistance('verifed', 'verified', 2)).toBe(1);
    expect(editDistance('dividned', 'dividend', 2)).toBe(1);
    expect(editDistance('methdlogy', 'methodology', 2)).toBe(2);
    expect(editDistance('cement', 'banking', 2)).toBe(3);
  });

  test('accepts one wrong letter from 5 letters and two from 8, and nothing looser', () => {
    expect(wordMatch('reserch', 'research')).toBeGreaterThan(0);
    expect(wordMatch('methdlogy', 'methodology')).toBeGreaterThan(0);
    expect(wordMatch('kse10', 'kse100')).toBeGreaterThan(0);
    expect(wordMatch('invest', 'investor')).toBeGreaterThan(0);
    expect(wordMatch('price', 'pricing')).toBeGreaterThan(0);
    // Too short to guess, a different word, or a number.
    expect(wordMatch('date', 'data')).toBe(0);
    expect(wordMatch('sign', 'signal')).toBe(0);
    expect(wordMatch('plan', 'plant')).toBe(0);
    expect(wordMatch('reserch', 'reserve')).toBe(0);
    expect(wordMatch('2025', '2026')).toBe(0);
    // A correct spelling always beats a corrected one.
    expect(wordMatch('research', 'research')).toBeGreaterThan(wordMatch('reserch', 'research'));
  });

  test('finds the right entry for plain, misspelled and short-form questions', () => {
    expect(best('who writes the research')).toBe('/faq');
    expect(search(index, 'who writes the research')[0].entry.title).toBe('Who writes the research?');
    expect(search(index, 'how is data verifed')[0].entry.title).toBe('How is data verified?');
    expect(best('wat is kse100')).toBe('/markets');
    expect(best('KSE 100')).toBe('/markets');
    expect(best('which sorces count')).toBe('/research/methodology#which-sources-count');
    expect(best('REIT')).toBe('/research/market-structure/unit');
    expect(best('real estate investment trusts')).toBe('/research/market-structure/unit');
    expect(best('what is eps')).toBe('/research/educational/results');
    expect(best('dividned')).toBe('/research/educational/results');
  });

  test('returns nothing instead of a weak match', () => {
    expect(search(index, 'qwerty zzz')).toEqual([]);
    expect(search(index, '')).toEqual([]);
    expect(search(index, 'what is it')).toEqual([]);
    // One known word beside an unknown one is not enough.
    expect(search(index, 'weather research')).toEqual([]);
    expect(search(index, 'bitcoin reit')).toEqual([]);
    // A question made only of question words still finds the published question it repeats.
    const withShortTitle = prepareIndex({ version: 1, entries: [{ kind: 'faq', title: 'Who is it for?', text: 'Investors and analysts.', href: '/faq' }] });
    expect(search(withShortTitle, 'who is it for')[0].entry.title).toBe('Who is it for?');
  });

  test('recognises questions that ask for advice', () => {
    for (const question of [
      'should I buy FFC',
      'Should we sell OGDC now?',
      'shoud i buy ffc',
      'which stock will go up',
      'is LUCK a good buy',
      'is it a good time to buy',
      'guaranteed profit',
      'garanteed returns',
      'target price of HBL',
      'sell or hold',
      'buy or sell UBL?',
      'best shares to buy now',
      'what to buy today',
      'Will NS-AFIA tell me what to buy?',
      'will the KSE-100 crash',
      'do you give signals',
      'recommend a stock',
      'price prediction for 2027',
      'is this investment advice',
    ]) {
      expect(isAdviceQuestion(question), question).toBe(true);
    }
    for (const question of [
      'what is eps',
      'who writes the research',
      'why did the stock fall',
      'When PSX fell, banks were buying',
      'Buying a REIT unit is not buying an apartment',
      'which sources count',
      'what is a risk warning',
      'can I buy a paid plan',
      'how do I read a P/E ratio',
    ]) {
      expect(isAdviceQuestion(question), question).toBe(false);
    }
  });
});

test.describe('in the browser', () => {
  const problems = new WeakMap<Page, string[]>();

  // The same guard as home-sections.spec.ts: a page error or console error fails the test. The API is off on purpose.
  test.beforeEach(async ({ page }) => {
    const found: string[] = [];
    problems.set(page, found);
    page.on('pageerror', error => found.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) found.push(message.text());
    });
  });
  test.afterEach(({ page }) => { expect(problems.get(page)).toEqual([]); });

  async function openBox(page: Page) {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const section = page.locator('#assistant');
    await section.scrollIntoViewIfNeeded();
    return { section, box: section.getByLabel('Your question'), thread: section.locator('.assistant-thread'), spoken: section.locator('[aria-live=polite]') };
  }

  async function ask(page: Page, question: string) {
    const box = page.locator('#assistant').getByLabel('Your question');
    await box.fill(question);
    await box.press('Enter');
  }

  test('the index is a small static file made of published pages, not full articles', async ({ request }) => {
    const response = await request.get('/search-index.json');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/json');
    const body = await response.body();
    expect(body.byteLength).toBeLessThan(60_000);

    const index = JSON.parse(body.toString('utf8')) as SearchIndex;
    expect(index.version).toBe(1);
    const count = (kind: string) => index.entries.filter(entry => entry.kind === kind).length;
    expect(count('faq')).toBe(questions.length);
    expect(count('methodology')).toBeGreaterThan(3);
    expect(count('article')).toBeGreaterThan(10);
    for (const entry of index.entries) {
      expect(entry.href, entry.title).toMatch(/^\/[a-z0-9/#-]*$/);
      expect(entry.title.length, entry.title).toBeGreaterThan(0);
      expect(entry.text.length, entry.title).toBeGreaterThan(0);
      // A summary or a short section, never an article body.
      expect(entry.text.length, entry.title).toBeLessThan(1200);
      expect(`${entry.title} ${entry.text}`, entry.title).not.toMatch(/\blive\b/i);
    }
    // Every FAQ answer is in the index word for word.
    for (const [question, answer] of questions) {
      expect(index.entries.find(entry => entry.kind === 'faq' && entry.title === question)?.text).toBe(answer);
    }
  });

  test('common market terms get their glossary answer, and the same words are on /glossary', async ({ request, page }) => {
    const index = JSON.parse((await (await request.get('/search-index.json')).body()).toString('utf8')) as SearchIndex;
    const ready = prepareIndex(index);
    const asked: [string, string][] = [
      ['what is EPS', 'eps'], ['what does earnings per share mean', 'eps'], ['what is P/E', 'pe-ratio'], ['what is a dividend', 'dividend'],
      ['what is dividend yield', 'dividend-yield'], ['what is market capitalisation', 'market-capitalisation'], ['what is market cap', 'market-capitalisation'],
      ['what is free float', 'free-float'], ['what is index weight', 'index-weight'], ['what is book value', 'book-value'], ['what is volume', 'volume'],
      ['what is LDCP', 'ldcp'], ['what is a circuit breaker', 'circuit-breaker'], ['what is KSE-30', 'kse-30'], ['what is KMI-30', 'kmi-30'],
    ];
    for (const [question, slug] of asked) expect(search(ready, question)[0]?.entry.href, question).toBe('/glossary#' + slug);
    // The KSE-100 has an older prepared answer too. Either one explains the index.
    expect(['/glossary#kse-100', '/markets']).toContain(search(ready, 'what is KSE-100')[0]?.entry.href);

    expect(glossaryTerms).toHaveLength(14);
    await page.goto('/glossary');
    await expect(page.getByRole('heading', { level: 1, name: 'Glossary of market terms.' })).toBeVisible();
    for (const item of glossaryTerms) {
      // Each answer in the index is the text of the page, word for word, and its link lands on the term.
      const entry = index.entries.find(found => found.href === '/glossary#' + item.slug);
      expect(entry?.text, item.term).toBe(item.meaning + '\nLimit: ' + item.limit);
      const card = page.locator('#' + item.slug);
      await expect(card.getByRole('heading', { level: 2 })).toHaveText(item.term);
      await expect(card).toContainText(item.meaning);
      await expect(card).toContainText(item.limit);
      // No advice wording in a glossary answer.
      expect(isAdviceQuestion(item.question), item.term).toBe(false);
      expect(item.meaning + ' ' + item.limit, item.term).not.toMatch(/\b(?:buy|sell|hold|should|recommend)\b/i);
    }
  });

  test('the index is fetched once, and only after the visitor uses the box', async ({ page }) => {
    const fetched: string[] = [];
    page.on('request', request => { if (request.url().includes('/search-index.json')) fetched.push(request.url()); });
    const { thread } = await openBox(page);
    expect(fetched).toHaveLength(0);
    await ask(page, 'who writes the research');
    await expect(thread).toContainText('Articles are published by NS-AFIA Research');
    await ask(page, 'REIT');
    await expect(thread).toContainText('From the research library');
    expect(fetched).toHaveLength(1);
  });

  test('typed questions get the matching published text with a link to its page', async ({ page }) => {
    const { thread, spoken } = await openBox(page);

    await ask(page, 'who writes the research');
    await expect(spoken).toContainText('From the FAQ');
    await expect(spoken).toContainText('Who writes the research?');
    await expect(spoken).toContainText(questions.find(([question]) => question === 'Who writes the research?')![1]);
    await expect(spoken.getByRole('link', { name: 'See all questions' })).toHaveAttribute('href', '/faq');

    // A spelling mistake and a short form written without its hyphen.
    await ask(page, 'wat is kse100');
    await expect(spoken).toContainText('Prepared answer');
    await expect(spoken).toContainText('main index of the Pakistan Stock Exchange');
    await expect(spoken).not.toContainText('Articles are published by NS-AFIA Research');

    await ask(page, 'how is data verifed');
    await expect(spoken).toContainText('How is data verified?');

    // A common term gets its glossary answer, not an article that only mentions the term.
    await ask(page, 'what is eps');
    await expect(spoken).toContainText('Prepared answer');
    await expect(spoken).toContainText('profit after tax for a period, divided by the number of its shares');
    await expect(spoken.getByRole('link', { name: 'Open the glossary' })).toHaveAttribute('href', '/glossary#eps');

    await ask(page, 'earnings announcement and the annual report');
    await expect(spoken).toContainText('From the research library');
    await expect(spoken.getByRole('link', { name: 'Read the article' })).toHaveAttribute('href', /^\/research\/[a-z-]+\/[a-z0-9-]+$/);

    await ask(page, 'REIT');
    await expect(spoken).toContainText(/REIT/);
    await expect(spoken.getByRole('link', { name: 'Read the article' })).toHaveAttribute('href', /^\/research\//);

    await ask(page, 'which sources count');
    await expect(spoken).toContainText('From the research methodology');
    await expect(spoken.getByRole('link')).toHaveAttribute('href', '/research/methodology#which-sources-count');
    await expect(thread).not.toContainText('No answer found');
  });

  test('every link in an answer opens a real page, and a methodology link lands on its heading', async ({ page, request }) => {
    const { thread } = await openBox(page);
    const hrefs = new Set<string>();
    for (const question of ['which sources count', 'what do you never publish', 'kse-100', 'REIT', 'is it free', 'should I buy FFC', 'qwerty zzz']) {
      await ask(page, question);
      await expect(thread.locator('.assistant-bubble.is-visitor')).toContainText(question);
      await expect(thread.locator('.assistant-bubble[data-kind]')).toBeVisible();
      for (const href of await thread.getByRole('link').evaluateAll(links => links.map(link => link.getAttribute('href') ?? ''))) hrefs.add(href);
    }
    expect(hrefs.size).toBeGreaterThan(6);
    for (const href of hrefs) {
      const [path, anchor] = href.split('#');
      const response = await request.get(path);
      expect(response.status(), href).toBeLessThan(400);
      if (anchor) expect(await response.text(), href).toContain(`id="${anchor}"`);
    }
  });

  test('advice questions get one fixed reply before any search', async ({ page }) => {
    const { thread, spoken } = await openBox(page);
    for (const question of ['should I buy FFC', 'which stock will go up', 'is LUCK a good buy', 'guaranteed profit', 'target price', 'sell or hold']) {
      await ask(page, question);
      await expect(thread.locator('.assistant-bubble.is-visitor')).toContainText(question);
      await expect(spoken.locator('[data-kind=advice]')).toContainText('NS-AFIA does not give buy or sell advice.');
      await expect(spoken.getByRole('link', { name: 'All Learn articles' })).toHaveAttribute('href', '/research/educational');
      await expect(spoken.getByRole('link', { name: 'Risk disclosure' })).toHaveAttribute('href', '/risk-disclosure');
      // Learning articles only, and no search result beside the reply.
      const articleLinks = await spoken.locator('.assistant-learn a').evaluateAll(links => links.map(link => link.getAttribute('href') ?? ''));
      expect(articleLinks.length).toBeGreaterThan(0);
      for (const href of articleLinks) expect(href).toMatch(/^\/research\/educational\//);
      await expect(thread.locator('.assistant-more')).toHaveCount(0);
    }
  });

  test('a question with no good match says so and offers the contact page', async ({ page }) => {
    const { thread, spoken } = await openBox(page);
    for (const question of ['qwerty zzz', 'weather in Karachi tomorrow', 'how to cook biryani']) {
      await ask(page, question);
      await expect(thread.locator('.assistant-bubble.is-visitor')).toContainText(question);
      await expect(spoken.locator('[data-kind=none]')).toContainText('No answer found');
      await expect(spoken.locator('[data-kind=none]')).toContainText('NS-AFIA does not guess');
      await expect(spoken.getByRole('link', { name: 'Contact us' })).toHaveAttribute('href', '/contact');
      await expect(thread.locator('a[href^="/research/"]')).toHaveCount(0);
      await expect(thread.locator('.assistant-more')).toHaveCount(0);
    }
    await ask(page, '   ');
    await expect(spoken).toHaveText('Type a question first.');
  });

  test('a failed download is shown as a failure, and the advice reply still stands', async ({ page }) => {
    let blocked = true;
    await page.route('**/search-index.json', route => (blocked ? route.abort() : route.continue()));
    const { thread, spoken } = await openBox(page);

    await ask(page, 'who writes the research');
    await expect(spoken.locator('[data-kind=problem]')).toContainText('Search did not load');
    await expect(spoken.getByRole('link', { name: 'Contact us' })).toHaveAttribute('href', '/contact');
    await expect(thread).not.toContainText('Articles are published by NS-AFIA Research');

    await ask(page, 'should I buy FFC');
    await expect(spoken).toContainText('NS-AFIA does not give buy or sell advice.');
    await expect(spoken.getByRole('link', { name: 'Risk disclosure' })).toBeVisible();

    // Once the file can be reached, "Try again" searches without reloading the page.
    await ask(page, 'who writes the research');
    await expect(spoken.locator('[data-kind=problem]')).toBeVisible();
    blocked = false;
    await spoken.getByRole('button', { name: 'Try again' }).click();
    await expect(spoken).toContainText('Articles are published by NS-AFIA Research');
  });

  test('the box works from the keyboard and shows where focus is', async ({ page }) => {
    const { section, box, spoken } = await openBox(page);
    await expect(section.getByRole('search', { name: 'Search the published pages' })).toBeVisible();
    await box.focus();
    await page.keyboard.type('who writes the research');
    await page.keyboard.press('Tab');
    const button = section.getByRole('button', { name: 'Search' });
    await expect(button).toBeFocused();
    expect(await button.evaluate(element => getComputedStyle(element).outlineStyle)).not.toBe('none');
    await page.keyboard.press('Enter');
    await expect(spoken).toContainText('Articles are published by NS-AFIA Research');
    // Tab moves on to the link of the answer, then to the example questions.
    await page.keyboard.press('Tab');
    await expect(spoken.getByRole('link', { name: 'See all questions' })).toBeFocused();
    expect(await spoken.getByRole('link', { name: 'See all questions' }).evaluate(element => getComputedStyle(element).outlineStyle)).not.toBe('none');
  });

  for (const theme of ['dark', 'light'] as const) {
    for (const width of [360, 1440]) {
      test(`no sideways scroll at ${width} px in the ${theme} theme, with an answer on screen`, async ({ browser }) => {
        const context = await browser.newContext({ viewport: { width, height: 800 } });
        await context.addInitScript(chosen => localStorage.setItem('nsafia-site-theme', chosen), theme);
        const page = await context.newPage();
        const { thread } = await openBox(page);
        for (const question of ['which sources count', 'should I buy FFC', `${'unbrokenword'.repeat(8)} qwerty`]) {
          await ask(page, question);
          await expect(thread.locator('.assistant-bubble[data-kind]')).toBeVisible();
          expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), question).toBeLessThanOrEqual(0);
          expect(await thread.evaluate(element => element.scrollWidth - element.clientWidth), question).toBeLessThanOrEqual(0);
        }
        // Dark is the default and sets no attribute.
        expect(await page.locator('html').getAttribute('data-site-theme')).toBe(theme === 'light' ? 'light' : null);
        await context.close();
      });
    }
  }
});
