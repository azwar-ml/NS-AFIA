import { expect, test, type Page } from '@playwright/test';
import { exampleValuation, type ValuationInputs } from '../../src/lib/valuation';

// The first group is plain arithmetic: no browser and no server. Every figure is an invented example, never a company's.
const base: ValuationInputs = { startingCashFlow: 100, growthPercent: 0, discountPercent: 10, terminalGrowthPercent: 0, years: 5, sharesMillion: 100 };
const problem = (inputs: Partial<ValuationInputs>) => {
  const result = exampleValuation({ ...base, ...inputs });
  return result.ok ? 'worked' : result.problem;
};

test.describe('the example valuation sum', () => {
  test('a flat cash flow of 100 at 10% is worth 1,000 (checked by hand)', () => {
    // Cash flow 100 a year for ever, discount 10%, no growth. A level payment for ever is worth payment ÷ rate = 100 ÷ 0.10 = 1,000.
    // Split at year 5:
    //   year 1  100 ÷ 1.1      =  90.9091
    //   year 2  100 ÷ 1.21     =  82.6446
    //   year 3  100 ÷ 1.331    =  75.1315
    //   year 4  100 ÷ 1.4641   =  68.3013
    //   year 5  100 ÷ 1.61051  =  62.0921
    //   five years added up    = 379.0787
    //   terminal value at year 5 = 100 × (1 + 0) ÷ (0.10 − 0) = 1,000;  today = 1,000 ÷ 1.61051 = 620.9213
    //   total = 379.0787 + 620.9213 = 1,000.0000;  per share = 1,000 ÷ 100 million shares = Rs 10
    const result = exampleValuation(base);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.rows.map(row => row.year)).toEqual([1, 2, 3, 4, 5]);
    for (const row of result.rows) expect(row.cashFlow).toBeCloseTo(100, 10);
    const today = [90.9091, 82.6446, 75.1315, 68.3013, 62.0921];
    result.rows.forEach((row, index) => expect(row.presentValue).toBeCloseTo(today[index], 4));
    expect(result.rows[4].discountFactor).toBeCloseTo(0.620921, 6);
    expect(result.presentValueOfCashFlows).toBeCloseTo(379.0787, 4);
    expect(result.terminalValue).toBeCloseTo(1000, 8);
    expect(result.presentValueOfTerminal).toBeCloseTo(620.9213, 4);
    expect(result.total).toBeCloseTo(1000, 8);
    expect(result.perShare).toBeCloseTo(10, 8);
  });

  test('growth equal to the discount rate, over 5 and over 10 years (checked by hand)', () => {
    // Cash flow 100, growth 10%, discount 10%, terminal growth 5%.
    // Growth and discount cancel: year t is 100 × 1.1^t ÷ 1.1^t = 100 today, so N years are worth 100 × N.
    // Terminal value today = 100 × 1.1^N × 1.05 ÷ (0.10 − 0.05) ÷ 1.1^N = 100 × 1.05 ÷ 0.05 = 2,100, whatever N is.
    //   5 years:  500 + 2,100 = 2,600.  Year 5 cash flow = 100 × 1.61051 = 161.051;  terminal value = 161.051 × 21 = 3,382.071
    //   10 years: 1,000 + 2,100 = 3,100.  Year 10 cash flow = 100 × 1.1^10 = 259.3742
    //   With 200 million shares: 2,600 ÷ 200 = Rs 13.00 and 3,100 ÷ 200 = Rs 15.50
    const inputs = { ...base, growthPercent: 10, terminalGrowthPercent: 5, sharesMillion: 200 };
    const five = exampleValuation({ ...inputs, years: 5 });
    const ten = exampleValuation({ ...inputs, years: 10 });
    expect(five.ok && ten.ok).toBe(true);
    if (!five.ok || !ten.ok) return;

    expect(five.rows).toHaveLength(5);
    expect(five.rows[0].cashFlow).toBeCloseTo(110, 8);
    expect(five.rows[4].cashFlow).toBeCloseTo(161.051, 6);
    for (const row of five.rows) expect(row.presentValue).toBeCloseTo(100, 8);
    expect(five.presentValueOfCashFlows).toBeCloseTo(500, 8);
    expect(five.terminalValue).toBeCloseTo(3382.071, 6);
    expect(five.presentValueOfTerminal).toBeCloseTo(2100, 8);
    expect(five.total).toBeCloseTo(2600, 8);
    expect(five.perShare).toBeCloseTo(13, 8);

    expect(ten.rows).toHaveLength(10);
    expect(ten.rows[9].year).toBe(10);
    expect(ten.rows[9].cashFlow).toBeCloseTo(259.3742, 4);
    expect(ten.presentValueOfCashFlows).toBeCloseTo(1000, 8);
    expect(ten.presentValueOfTerminal).toBeCloseTo(2100, 8);
    expect(ten.total).toBeCloseTo(3100, 8);
    expect(ten.perShare).toBeCloseTo(15.5, 8);
  });

  test('the parts always add up to the total', () => {
    const result = exampleValuation({ startingCashFlow: 250, growthPercent: 8, discountPercent: 15, terminalGrowthPercent: 4, years: 10, sharesMillion: 40 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const added = result.rows.reduce((sum, row) => sum + row.presentValue, 0);
    expect(result.presentValueOfCashFlows).toBeCloseTo(added, 8);
    expect(result.total).toBeCloseTo(result.presentValueOfCashFlows + result.presentValueOfTerminal, 8);
    expect(result.perShare).toBeCloseTo(result.total / 40, 8);
    // A higher discount rate gives a lower total.
    const dearer = exampleValuation({ startingCashFlow: 250, growthPercent: 8, discountPercent: 16, terminalGrowthPercent: 4, years: 10, sharesMillion: 40 });
    expect(dearer.ok && dearer.total < result.total).toBe(true);
  });

  test('a discount rate equal to or below terminal growth gives a calm message and no numbers', () => {
    for (const [discountPercent, terminalGrowthPercent] of [[5, 5], [4, 5], [0.5, 10], [10, 10.000001]]) {
      const result = exampleValuation({ ...base, discountPercent, terminalGrowthPercent });
      expect(result.ok, `${discountPercent} against ${terminalGrowthPercent}`).toBe(false);
      if (result.ok) continue;
      expect(result.problem).toBe('discount-not-above-terminal');
      expect(result.message).toContain('The discount rate must be higher than the terminal growth rate.');
      expect(Object.keys(result).sort()).toEqual(['message', 'ok', 'problem']);
    }
    // Just above is accepted, and the result is a real number.
    const close = exampleValuation({ ...base, discountPercent: 5.5, terminalGrowthPercent: 5 });
    expect(close.ok && Number.isFinite(close.total) && close.total > 0).toBe(true);
  });

  test('zero and negative inputs are refused, each for its own reason', () => {
    expect(problem({ startingCashFlow: 0 })).toBe('cash-flow');
    expect(problem({ startingCashFlow: -100 })).toBe('cash-flow');
    expect(problem({ sharesMillion: 0 })).toBe('shares');
    expect(problem({ sharesMillion: -5 })).toBe('shares');
    expect(problem({ discountPercent: 0 })).toBe('discount');
    expect(problem({ discountPercent: -3, terminalGrowthPercent: -5 })).toBe('discount');
    expect(problem({ growthPercent: -100 })).toBe('growth');
    expect(problem({ terminalGrowthPercent: -100 })).toBe('terminal-growth');
    for (const years of [0, -5, 1, 7, 5.5, 20]) expect(problem({ years }), `years ${years}`).toBe('years');
    // Zero growth and a shrinking cash flow are fine: the sum still works.
    expect(problem({ growthPercent: 0 })).toBe('worked');
    expect(problem({ growthPercent: -10 })).toBe('worked');
    expect(problem({ terminalGrowthPercent: -2 })).toBe('worked');
  });

  test('nothing that is not a number gets through, and no result holds NaN or Infinity', () => {
    const keys = Object.keys(base) as (keyof ValuationInputs)[];
    for (const key of keys) {
      for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) expect(problem({ [key]: bad }), `${key} ${bad}`).toBe('not-a-number');
    }
    expect(problem({ startingCashFlow: '100' as unknown as number })).toBe('not-a-number');
    expect(problem({ startingCashFlow: Number.MAX_VALUE, growthPercent: 30, years: 10 })).toBe('too-large');
    expect(problem({ sharesMillion: Number.MIN_VALUE, startingCashFlow: 1e300 })).toBe('too-large');
    for (const years of [5, 10]) {
      const result = exampleValuation({ ...base, years, growthPercent: 30, discountPercent: 5.5, terminalGrowthPercent: 5, sharesMillion: 0.001 });
      expect(result.ok).toBe(true);
      if (!result.ok) continue;
      const numbers = [result.presentValueOfCashFlows, result.terminalValue, result.presentValueOfTerminal, result.total, result.perShare, ...result.rows.flatMap(row => [row.cashFlow, row.discountFactor, row.presentValue])];
      for (const value of numbers) expect(Number.isFinite(value)).toBe(true);
    }
  });
});

// The page is checked on its preview: no sign-in and no API.
const PREVIEW = '/preview/free/valuation';
const total = (page: Page) => page.locator('.app-stat').filter({ hasText: /^Total/ }).locator('.app-stat-value');
const slider = (page: Page, name: string) => page.getByRole('slider', { name, exact: true });

test.describe('the valuation tool page', () => {
  test('the preview opens with its labels and the worked example', async ({ page }) => {
    const response = await page.goto(PREVIEW);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1, name: 'Valuation tool' })).toBeVisible();
    await expect(page.locator('.app-page-header .app-pill')).toHaveText('Preview');
    await expect(page.getByText('This is an example to show how the method works. It is not a valuation of any company and not investment advice.')).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Valuation tool' })).toHaveAttribute('aria-current', 'page');
    // On a sub-page the section's home is no longer marked as the current page.
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current', 'page');

    // The starting example: 100 growing 8% a year for 5 years, discounted at 15%, terminal growth 4%, 100 million shares.
    // The page must show what the code works out, rounded to one decimal.
    const expected = exampleValuation({ startingCashFlow: 100, growthPercent: 8, discountPercent: 15, terminalGrowthPercent: 4, years: 5, sharesMillion: 100 });
    if (!expected.ok) throw new Error(expected.message);
    await expect(total(page)).toHaveText(expected.total.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
    await expect(page.locator('.app-table tbody tr')).toHaveCount(8);

    const text = await page.locator('#app-main').innerText();
    expect(text).toContain('PKR million');
    expect(text).not.toMatch(/NaN|Infinity|undefined/);
    expect(text).not.toMatch(/\bLive\b/);
    expect(text).not.toMatch(/\b(buy|sell|hold|undervalued|overvalued|fair value)\b/i);
    expect(text.match(/\p{Extended_Pictographic}/u)).toBeNull();
  });

  test('moving a slider with the keyboard changes the result, and a bad pair of rates shows a calm message', async ({ page }) => {
    await page.goto(PREVIEW);
    const before = await total(page).innerText();
    const growth = slider(page, 'Growth rate');
    // The first action is repeated until the page has started listening.
    await expect(async () => {
      await growth.focus();
      await page.keyboard.press('ArrowRight');
      await expect(growth).toHaveValue('8.5', { timeout: 1500 });
    }).toPass();
    await expect(total(page)).not.toHaveText(before);
    const expected = exampleValuation({ startingCashFlow: 100, growthPercent: 8.5, discountPercent: 15, terminalGrowthPercent: 4, years: 5, sharesMillion: 100 });
    if (!expected.ok) throw new Error(expected.message);
    await expect(total(page)).toHaveText(expected.total.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));

    // Ten years gives ten rows, plus the three summary rows.
    await page.getByRole('radio', { name: '10 years' }).check();
    await expect(page.locator('.app-table tbody tr')).toHaveCount(13);

    // Discount rate at its lowest (5%) and terminal growth at its highest (10%): no result, no table, a plain reason.
    await slider(page, 'Discount rate').focus();
    await page.keyboard.press('Home');
    await slider(page, 'Terminal growth rate').focus();
    await page.keyboard.press('End');
    await expect(page.getByText('The discount rate must be higher than the terminal growth rate.')).toBeVisible();
    await expect(page.locator('.app-stat')).toHaveCount(0);
    await expect(page.locator('.app-table')).toHaveCount(0);
    expect(await page.locator('#app-main').innerText()).not.toMatch(/NaN|Infinity/);

    // An empty box is not treated as zero, and the reset brings the example back.
    await page.getByRole('button', { name: 'Reset the example' }).click();
    await expect(total(page)).toHaveText(before);
    await page.getByLabel('Example free cash flow this year (PKR million)').fill('');
    await expect(page.getByText('No result to show.')).toBeVisible();
    expect(await page.locator('#app-main').innerText()).not.toMatch(/NaN|Infinity/);
  });

  for (const width of [390, 1440]) {
    test(`the page does not scroll sideways at ${width}px and its controls are easy to touch`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(PREVIEW);
      await expect(page.getByRole('heading', { level: 1, name: 'Valuation tool' })).toBeVisible();
      await page.getByRole('radio', { name: '10 years' }).check();
      await expect(page.locator('.app-table tbody tr')).toHaveCount(13);
      expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
      for (const control of await page.locator('#app-main').locator('input[type=range], input[type=number], .vt-year, button').all()) {
        const box = await control.boundingBox();
        expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
      }
    });
  }
});
