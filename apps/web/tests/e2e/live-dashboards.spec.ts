import { readFileSync } from 'node:fs';
import { expect, test, type Browser, type Page } from '@playwright/test';

/**
 * Watchlist and notes against a real API and a real test database. It is skipped in the normal run, where the API
 * is switched off. Start the test version first (scripts/start-test.ps1), then run:
 *
 *   E2E_BASE_URL=http://localhost:3110  E2E_OUTBOX=<folder the API writes emails to>
 *   E2E_SEEDED_PASSWORD=<the password of the seeded test people, from update/day/TEST_SIGN_IN.txt>
 *
 * The people are the seeded test people (example.com addresses). The companies are the invented ones of the PSX
 * fixture, plus made-up symbols that are in no reading. The test cleans up what it wrote, except one thing:
 * the ended-plan person cannot write, so their one seeded note is deleted for good by the last test.
 * Seed it again before the next run, or that test marks itself "fixme".
 */
const password = process.env.E2E_SEEDED_PASSWORD ?? '';

test.skip(!process.env.E2E_OUTBOX || !process.env.E2E_BASE_URL, 'Needs a running test version: see the comment at the top of this file.');
test.skip(!password, 'E2E_SEEDED_PASSWORD is not set: see the comment at the top of this file.');
test.describe.configure({ mode: 'serial' });

const FREE = 'free.test@example.com';
const INVESTOR = 'investor.test@example.com';
const ENDED = 'ended.test@example.com';

const stamp = Date.now().toString(36);
/** Made-up symbols: well formed, but in no PSX reading. */
const OUTSIDE = ['ZZTESTA', 'ZZTESTB', 'ZZTESTC', 'ZZTESTD'];
const INVESTOR_ONLY = `ZI${stamp}`.toUpperCase().slice(0, 12);

type Answer = { status: number; body: any };
type NoteRow = { id: string; title: string; symbol: string | null; body: string };

async function signIn(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

/**
 * One request to the API from inside the signed-in page, so it carries that person's cookies and nothing else.
 * When the short access token has run out it asks for a new one once, as the app does.
 */
async function call(page: Page, method: string, path: string, data?: object): Promise<Answer> {
  return page.evaluate(async ({ method, path, data }) => {
    const once = () => fetch('/api' + path, {
      method, credentials: 'same-origin', cache: 'no-store',
      headers: data ? { 'Content-Type': 'application/json' } : undefined, body: data ? JSON.stringify(data) : undefined,
    });
    let response = await once();
    if (response.status === 401) { await fetch('/api/auth/refresh', { method: 'POST', credentials: 'same-origin' }); response = await once(); }
    const text = await response.text();
    let body: unknown = null;
    try { body = JSON.parse(text); } catch { /* an empty answer, for example 204 */ }
    return { status: response.status, body };
  }, { method, path, data });
}

async function emptyWatchlist(page: Page) {
  const list = await call(page, 'GET', '/watchlist');
  expect(list.status).toBe(200);
  for (const item of list.body.items as { symbol: string }[]) expect((await call(page, 'DELETE', `/watchlist/${item.symbol}`)).status).toBe(204);
}

/** Two companies of the saved reading, read from the market table of the home page. */
async function companiesInReading(page: Page): Promise<string[]> {
  await page.goto('/dashboard');
  const cells = page.locator('.app-table .app-symbol strong');
  await expect(cells.first()).toBeVisible();
  const symbols = (await cells.allInnerTexts()).map(text => text.trim());
  expect(symbols.length).toBeGreaterThanOrEqual(2);
  return symbols.slice(0, 2);
}

const noSidewaysScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const limitLine = (page: Page) => page.locator('[data-part="limit"]');
const row = (page: Page, symbol: string) => page.locator(`tr[data-symbol="${symbol}"]`);
const noteItem = (page: Page, title: string) => page.locator('.ap-note').filter({ has: page.getByRole('heading', { name: title, exact: true }) });

async function addCompany(page: Page, symbol: string) {
  await page.getByLabel('PSX symbol').fill(symbol);
  await page.getByRole('button', { name: 'Add', exact: true }).click();
}
async function newPerson(browser: Browser, email: string) {
  const page = await (await browser.newContext()).newPage();
  await signIn(page, email);
  return page;
}

test('Free: the watchlist fills to its limit of 5, the sixth company is refused, one is removed, prices come from the reading', async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page, FREE);
  await emptyWatchlist(page);
  const [first, second] = await companiesInReading(page);

  // The page is reached from the navigation and starts empty, with the plan's limit in view.
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Watchlist' }).click();
  await expect(page).toHaveURL(/\/watchlist$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Watchlist' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Watchlist' })).toHaveAttribute('aria-current', 'page');
  await expect(limitLine(page)).toContainText('0 of 5 companies');
  await expect(page.getByText('No companies yet')).toBeVisible();

  // A text that cannot be a symbol is refused on the page, with words.
  await addCompany(page, 'AB CD');
  await expect(page.getByRole('alert').filter({ hasText: '1 to 12 letters or digits' })).toBeVisible();
  await expect(limitLine(page)).toContainText('0 of 5 companies');

  // A company in the reading shows its price and change, the reading time and the source, and links to its page.
  await addCompany(page, first.toLowerCase());
  await expect(page.getByRole('status').filter({ hasText: `${first} was added` })).toBeVisible();
  await expect(limitLine(page)).toContainText('1 of 5 companies');
  await expect(row(page, first).locator('td').nth(0)).toHaveText(/^[\d,]+\.\d{2}$/);
  await expect(row(page, first).locator('td').nth(1)).toHaveText(/[\d,]+\.\d{2}[\s\S]*[\d,]+\.\d{2}%/);
  await expect(row(page, first).getByRole('link', { name: first })).toHaveAttribute('href', `/markets/${first}`);
  await expect(page.locator('.app-table-note')).toContainText(/Source: PSX, read on .*PKT/);
  await expect(page.locator('.app-table-note').getByRole('link', { name: 'PSX' })).toHaveAttribute('href', /psx\.com\.pk/);

  // The same price as the market table shows: the page takes it from the one saved reading.
  const price = (await row(page, first).locator('td').nth(0).innerText()).trim();

  // A company outside the reading is kept, and says plainly that it has no price.
  await addCompany(page, OUTSIDE[0]);
  await expect(row(page, OUTSIDE[0])).toContainText('Not in the saved reading');
  await expect(row(page, OUTSIDE[0]).getByRole('link')).toHaveCount(0);
  await addCompany(page, second);
  await expect(row(page, second)).toBeVisible();
  await addCompany(page, OUTSIDE[1]);
  await expect(limitLine(page)).toContainText('4 of 5 companies');

  // The fifth is added behind the page's back, so the page still offers the box. The API refuses the sixth and the page says why.
  expect((await call(page, 'POST', '/watchlist', { symbol: OUTSIDE[2] })).status).toBe(201);
  await addCompany(page, OUTSIDE[3]);
  await expect(page.getByRole('alert').filter({ hasText: 'watchlist is full' })).toBeVisible();
  await expect(limitLine(page)).toContainText('5 of 5 companies');
  await expect(row(page, OUTSIDE[3])).toHaveCount(0);
  await expect(page.getByLabel('PSX symbol')).toBeDisabled();
  await expect(page.getByText('Your list is full. Remove a company to add another.')).toBeVisible();
  const sixth = await call(page, 'POST', '/watchlist', { symbol: OUTSIDE[3] });
  expect(sixth.status).toBe(403);
  expect(sixth.body.code).toBe('PLAN_LIMIT');

  // Removing one frees a place.
  await page.getByRole('button', { name: `Remove ${OUTSIDE[0]}` }).click();
  await expect(page.getByRole('status').filter({ hasText: `${OUTSIDE[0]} was removed` })).toBeVisible();
  await expect(row(page, OUTSIDE[0])).toHaveCount(0);
  await expect(limitLine(page)).toContainText('4 of 5 companies');
  await expect(page.getByLabel('PSX symbol')).toBeEnabled();
  expect(await page.locator('#app-main').innerText()).not.toMatch(/\bLive\b/);

  // A phone: nothing scrolls sideways.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(row(page, first)).toBeVisible();
  expect(await noSidewaysScroll(page)).toBe(true);
  await page.setViewportSize({ width: 1440, height: 900 });

  // The small card on the home page shows the same price, and leads to the watchlist.
  await page.goto('/dashboard');
  const card = page.locator('.app-card').filter({ has: page.getByRole('heading', { name: 'Watchlist' }) });
  await expect(card).toContainText('4 of 5 companies');
  await expect(card.locator('li').filter({ hasText: first })).toContainText(price);
  await expect(card.locator('li').filter({ hasText: OUTSIDE[1] })).toContainText('Not in the saved reading');
  await expect(card).toContainText(/Source: PSX, read on/);
  await card.getByRole('link', { name: 'Open watchlist' }).click();
  await expect(page).toHaveURL(/\/watchlist$/);
});

test('Free: notes cannot be written, on the page and through the API', async ({ page }) => {
  // Signed out, both pages send the visitor to sign in, and signing in brings them back to the page they asked for.
  await page.goto('/watchlist');
  await expect(page).toHaveURL(/\/login\?next=%2Fwatchlist$/);
  await page.goto('/notes');
  await expect(page).toHaveURL(/\/login\?next=%2Fnotes$/);
  await page.getByLabel('Email address').fill(FREE);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/notes$/);
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Notes' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { level: 1, name: 'Notes' })).toBeVisible();
  await expect(page.getByText('Writing notes is not part of your plan')).toBeVisible();
  await expect(page.getByRole('link', { name: 'See what each plan includes' })).toHaveAttribute('href', '/pricing');
  await expect(page.locator('form[data-form="new-note"]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Save note' })).toHaveCount(0);
  await expect(page.getByLabel('Title')).toHaveCount(0);

  const refused = await call(page, 'POST', '/notes', { title: `E2E free ${stamp}`, body: 'This must not be saved.' });
  expect(refused.status).toBe(403);
  expect(refused.body.code).toBe('PLAN_FEATURE');
  expect((await call(page, 'GET', `/notes?q=${stamp}`)).body.total).toBe(0);
});

test('Investor: writes, edits, searches, links to a company, downloads and deletes a note. Free sees none of it', async ({ page, browser }) => {
  test.setTimeout(180_000);
  await signIn(page, INVESTOR);
  // Notes left behind by an earlier run that stopped half way.
  const old = await call(page, 'GET', '/notes?q=E2E&pageSize=100');
  expect(old.status).toBe(200);
  for (const note of (old.body.items as NoteRow[]).filter(item => item.title.startsWith('E2E '))) expect((await call(page, 'DELETE', `/notes/${note.id}`)).status).toBe(204);
  const [company] = await companiesInReading(page);

  const before = (await call(page, 'GET', '/notes')).body as { used: number; limit: number; canWrite: boolean };
  expect(before.canWrite).toBe(true);
  expect(before.limit).toBeGreaterThan(0);

  const title = `E2E note ${stamp}`;
  const changed = `E2E changed ${stamp}`;
  const other = `E2E other ${stamp}`;
  const needle = `needle-${stamp}`;

  // Write, with a company.
  await page.goto('/notes');
  await expect(limitLine(page)).toContainText(`${before.used} of ${before.limit} notes`);
  const form = page.locator('form[data-form="new-note"]');
  await form.getByLabel('Title').fill(title);
  await form.getByLabel('Company symbol (optional)').fill(company.toLowerCase());
  await form.getByLabel('Note', { exact: true }).fill(`First line\nSecond line with ${needle}`);
  await form.getByRole('button', { name: 'Save note' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Your note was saved.' })).toBeVisible();
  await expect(noteItem(page, title)).toContainText(`Second line with ${needle}`);
  await expect(noteItem(page, title).getByRole('link', { name: `${company}: company page` })).toHaveAttribute('href', `/markets/${company}`);
  await expect(limitLine(page)).toContainText(`${before.used + 1} of ${before.limit} notes`);
  await expect(form.getByLabel('Title')).toHaveValue('');
  const saved = ((await call(page, 'GET', `/notes?q=${needle}`)).body.items as NoteRow[])[0];
  expect(saved.title).toBe(title);
  expect(saved.symbol).toBe(company);

  // A symbol that is not one is refused before anything is sent.
  await form.getByLabel('Title').fill(other);
  await form.getByLabel('Company symbol (optional)').fill('NOT A SYMBOL');
  await form.getByRole('button', { name: 'Save note' }).click();
  await expect(form.getByRole('alert').filter({ hasText: '1 to 12 letters or digits' })).toBeVisible();
  await form.getByLabel('Company symbol (optional)').fill('');
  await form.getByLabel('Note', { exact: true }).fill('Nothing special in this one.');
  await form.getByRole('button', { name: 'Save note' }).click();
  await expect(noteItem(page, other)).toBeVisible();

  // Edit: a new title, and the company taken away.
  await page.getByRole('button', { name: `Edit the note: ${title}` }).click();
  const edit = page.locator('form[data-form="edit-note"]');
  await expect(edit.getByLabel('Title')).toHaveValue(title);
  await expect(edit.getByLabel('Company symbol (optional)')).toHaveValue(company);
  await edit.getByLabel('Title').fill(changed);
  await edit.getByLabel('Company symbol (optional)').fill('');
  await edit.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Your changes were saved.' })).toBeVisible();
  await expect(noteItem(page, changed)).toContainText(needle);
  await expect(noteItem(page, title)).toHaveCount(0);
  await expect(noteItem(page, changed).getByRole('link')).toHaveCount(0);
  const afterEdit = (await call(page, 'GET', `/notes/${saved.id}`)).body as NoteRow;
  expect(afterEdit.title).toBe(changed);
  expect(afterEdit.symbol).toBeNull();

  // Search looks in the text and in the title.
  const search = page.getByRole('searchbox', { name: 'Search your notes' });
  await search.fill(needle);
  await expect(page.getByRole('status').filter({ hasText: `1 note matches “${needle}”` })).toBeVisible();
  await expect(noteItem(page, changed)).toBeVisible();
  await expect(noteItem(page, other)).toHaveCount(0);
  await search.fill(`other ${stamp}`);
  await expect(noteItem(page, other)).toBeVisible();
  await expect(noteItem(page, changed)).toHaveCount(0);
  await search.fill(`nothing-like-${stamp}`);
  await expect(page.getByText('No note matches your search')).toBeVisible();
  await page.getByRole('button', { name: 'Clear the search' }).click();
  await expect(noteItem(page, changed)).toBeVisible();
  await expect(noteItem(page, other)).toBeVisible();

  // Download: a text file made in the browser, with both notes in it.
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download my notes' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^ns-afia-notes-\d{4}-\d{2}-\d{2}\.txt$/);
  const file = readFileSync(await download.path(), 'utf8');
  expect(file).toContain(`Title: ${changed}`);
  expect(file).toContain(`Second line with ${needle}`);
  expect(file).toContain(`Title: ${other}`);
  await expect(page.getByRole('status').filter({ hasText: 'saved as a text file' })).toBeVisible();

  // A phone: nothing scrolls sideways.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(noteItem(page, changed)).toBeVisible();
  expect(await noSidewaysScroll(page)).toBe(true);
  await page.setViewportSize({ width: 1440, height: 900 });

  // The Investor keeps one company that the Free person does not have.
  await page.goto('/watchlist');
  await addCompany(page, INVESTOR_ONLY);
  await expect(row(page, INVESTOR_ONLY)).toBeVisible();
  await expect(limitLine(page)).toContainText(/\d+ of \d+ companies/);
  for (const symbol of OUTSIDE) await expect(row(page, symbol)).toHaveCount(0);

  // Another person, in another browser: none of it is there, by the page or by the note's own address.
  const free = await newPerson(browser, FREE);
  await free.goto('/notes');
  await expect(free.getByRole('heading', { level: 1, name: 'Notes' })).toBeVisible();
  await expect(free.getByText('Writing notes is not part of your plan')).toBeVisible();
  await expect(free.getByText(changed)).toHaveCount(0);
  await expect(free.getByText(other)).toHaveCount(0);
  expect((await call(free, 'GET', `/notes/${saved.id}`)).status).toBe(404);
  expect((await call(free, 'GET', `/notes?q=${stamp}`)).body.total).toBe(0);
  expect(JSON.stringify((await call(free, 'GET', '/notes/export')).body)).not.toContain(stamp);
  expect([403, 404]).toContain((await call(free, 'PATCH', `/notes/${saved.id}`, { title: 'Taken over' })).status);
  expect((await call(free, 'DELETE', `/notes/${saved.id}`)).status).toBe(404);
  await free.goto('/watchlist');
  await expect(limitLine(free)).toContainText('of 5 companies');
  await expect(row(free, INVESTOR_ONLY)).toHaveCount(0);
  const freeList = JSON.stringify((await call(free, 'GET', '/watchlist')).body);
  expect(freeList).not.toContain(INVESTOR_ONLY);
  // The Free person still holds the companies of the first test, which the Investor's page did not show above.
  expect(freeList).toContain(OUTSIDE[1]);
  expect((await call(free, 'DELETE', `/watchlist/${INVESTOR_ONLY}`)).status).toBe(404);
  await emptyWatchlist(free);
  await free.context().close();

  // The other person's tries changed nothing.
  expect(((await call(page, 'GET', `/notes/${saved.id}`)).body as NoteRow).title).toBe(changed);
  await page.getByRole('button', { name: `Remove ${INVESTOR_ONLY}` }).click();
  await expect(row(page, INVESTOR_ONLY)).toHaveCount(0);

  // Delete asks first. Cancel keeps the note.
  await page.goto('/notes');
  await page.getByRole('button', { name: `Delete the note: ${changed}` }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete this note?' });
  await expect(dialog).toContainText(changed);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await expect(noteItem(page, changed)).toBeVisible();
  for (const name of [changed, other]) {
    await page.getByRole('button', { name: `Delete the note: ${name}` }).click();
    await dialog.getByRole('button', { name: 'Delete the note' }).click();
    await expect(noteItem(page, name)).toHaveCount(0);
    await expect(page.getByRole('status').filter({ hasText: 'The note was deleted.' })).toBeVisible();
  }
  expect((await call(page, 'GET', `/notes/${saved.id}`)).status).toBe(404);
  await expect(limitLine(page)).toContainText(`${before.used} of ${before.limit} notes`);
});

test('Ended plan: the old note can be read, downloaded and deleted, but nothing can be written', async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page, ENDED);
  const mine = (await call(page, 'GET', '/notes')).body as { items: NoteRow[]; used: number; canWrite: boolean };
  // This person cannot write, so the note has to be seeded in the test database. This test deletes it at the end.
  test.fixme(mine.items.length === 0, 'The ended-plan test person has no note. Seed one in the test database, then run again.');
  const note = mine.items[0];
  expect(mine.canWrite).toBe(false);

  // Readable, with no way to write or change.
  await page.goto('/notes');
  await expect(noteItem(page, note.title)).toBeVisible();
  await expect(page.getByText('Writing notes is not part of your plan')).toBeVisible();
  await expect(page.getByText('Your paid plan has ended, so notes cannot be written or changed.')).toBeVisible();
  await expect(page.locator('form[data-form="new-note"]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Save note' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Edit the note/ })).toHaveCount(0);
  await expect(limitLine(page)).toContainText(`${mine.used} ${mine.used === 1 ? 'note' : 'notes'}`);

  // The API refuses both, whatever the page shows.
  const written = await call(page, 'POST', '/notes', { title: `E2E ended ${stamp}`, body: 'This must not be saved.' });
  expect(written.status).toBe(403);
  expect((await call(page, 'PATCH', `/notes/${note.id}`, { title: 'Changed after the plan ended' })).status).toBe(403);
  expect(((await call(page, 'GET', `/notes/${note.id}`)).body as NoteRow).title).toBe(note.title);

  // Downloadable.
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download my notes' }).click()]);
  expect(readFileSync(await download.path(), 'utf8')).toContain(`Title: ${note.title}`);

  // Deletable, after the same question.
  await page.getByRole('button', { name: `Delete the note: ${note.title}` }).click();
  await page.getByRole('dialog', { name: 'Delete this note?' }).getByRole('button', { name: 'Delete the note' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'The note was deleted.' })).toBeVisible();
  await expect(noteItem(page, note.title)).toHaveCount(0);
  expect((await call(page, 'GET', `/notes/${note.id}`)).status).toBe(404);
});
