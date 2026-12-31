import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { earlierTradingDays, formatReadAt, parseKse100Html, readNumber, topByIndexWeight, tradingDayKey } from '../../src/lib/market/parse';

// Plain tests: no browser and no server. The page read here is invented test data, never a real PSX price.
const fixture = readFileSync(path.join(__dirname, 'fixtures', 'kse100.html'), 'utf8');

/** Replaces the first match and fails loudly if the fixture no longer contains it. */
function change(html: string, find: string | RegExp, replacement: string): string {
  const changed = html.replace(find, replacement);
  expect(changed, `the fixture should contain ${find}`).not.toBe(html);
  return changed;
}

const bodyRows = (html: string): string[] => html.match(/<tr><td data-order=.*<\/tr>/g) ?? [];

function failedCheck(html: string): string {
  const result = parseKse100Html(html);
  return result.ok ? 'passed' : result.check;
}

test.describe('reading the KSE-100 page', () => {
  test('the invented page passes every check', () => {
    const result = parseKse100Html(fixture);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.rows).toHaveLength(100);
    const first = result.rows[0];
    expect(first).toMatchObject({ symbol: 'EXCA', name: 'Example Cement Company A', psxUrl: 'https://dps.psx.com.pk/company/EXCA' });
    // Free float and free-float market value are read from their own columns, in millions as the page gives them.
    // In the invented data the value is the price times the free float, as on PSX: 40.00 x 50 = 2,000.
    expect(first).toMatchObject({ freeFloatMillions: 50, marketCapMillions: 2000 });
    // Text such as "1,234.50" and "-0.30%" becomes a plain number, and "&amp;" in a name becomes "&".
    const large = result.rows.find(row => row.symbol === 'EXCD');
    expect(large?.previousClose).toBeGreaterThan(1000);
    expect(large).toMatchObject({ freeFloatMillions: 143, marketCapMillions: 200415 });
    expect(result.rows.find(row => row.symbol === 'EXFA')?.name).toBe('Example Oil & Fertilizer Company A');
    expect(result.rows.some(row => row.change < 0 && row.changePercent < 0)).toBe(true);
    expect(result.rows.some(row => row.volume === 0)).toBe(true);
    for (const row of result.rows) expect(row.price - row.previousClose).toBeCloseTo(row.change, 2);
  });

  test('numbers are read strictly', () => {
    expect(readNumber('1,234.50')).toBe(1234.5);
    expect(readNumber(' -0.30% ')).toBe(-0.3);
    expect(readNumber('12,345,678')).toBe(12345678);
    for (const text of ['', '-', 'N/A', '1,23', '1.2.3', '12abc', 'Infinity', '1e5']) expect(readNumber(text), text).toBeNaN();
  });

  test('a changed heading stops the reading', () => {
    expect(failedCheck(change(fixture, '<th class="right">LDCP</th>', '<th class="right">CLOSE</th>'))).toBe('headings');
    // The same headings in another order are refused as well.
    expect(failedCheck(change(fixture, '<th class="right">LDCP</th><th class="right">CURRENT</th>', '<th class="right">CURRENT</th><th class="right">LDCP</th>'))).toBe('headings');
  });

  test('too few or too many rows stop the reading', () => {
    const rows = bodyRows(fixture);
    expect(rows).toHaveLength(100);
    expect(failedCheck(fixture.replace(rows.slice(50).join('\n'), ''))).toBe('row-count');
    const extra = Array.from({ length: 11 }, (_, index) => rows[0].split('EXCA').join(`EXZ${index}`)).join('\n');
    expect(failedCheck(change(fixture, rows[0], `${extra}\n${rows[0]}`))).toBe('row-count');
  });

  test('a symbol that appears twice stops the reading', () => {
    const rows = bodyRows(fixture);
    expect(failedCheck(change(fixture, rows[1], rows[0]))).toBe('duplicate-symbol');
  });

  test('a price of zero stops the reading', () => {
    const rows = bodyRows(fixture);
    const cells: string[] = rows[0].match(/<td class="right"[^>]*>[^<]*<\/td>/g) ?? [];
    // cells[0] is the previous close and cells[1] the price.
    expect(failedCheck(change(fixture, rows[0], rows[0].replace(cells[1], '<td class="right" data-order="0">0.00</td>')))).toBe('prices');
    expect(failedCheck(change(fixture, rows[0], rows[0].replace(cells[0], '<td class="right" data-order="0">0.00</td>')))).toBe('prices');
  });

  test('a cell that is not a number stops the reading', () => {
    expect(failedCheck(change(fixture, /<td class="right" data-order="500">500<\/td>/, '<td class="right">N/A</td>'))).toBe('numbers');
  });

  test('a free float that is not a number, or is below zero, stops the reading', () => {
    const cell = '<td class="right" data-order="143000000">143</td>';
    expect(failedCheck(change(fixture, cell, '<td class="right">-</td>'))).toBe('numbers');
    expect(failedCheck(change(fixture, cell, '<td class="right">-143</td>'))).toBe('numbers');
  });

  test('index weights that add up to 80 stop the reading', () => {
    // 85 companies carry 0.55 each. Lowering 39 of them to 0.05 takes 19.5 off the total of 99.55.
    let html = fixture;
    for (let index = 0; index < 39; index += 1) html = change(html, '<td class="right">0.55%</td>', '<td class="right">0.05%</td>');
    const result = parseKse100Html(html);
    expect(result.ok ? 'passed' : `${result.check}: ${result.detail}`).toBe('weights: index weights add up to 80.05');
  });

  test('a page without the table stops the reading', () => {
    expect(failedCheck('<html><body><h1>Service unavailable</h1></body></html>')).toBe('table');
    expect(failedCheck('')).toBe('table');
  });

  test('the top 15 are the largest index weights, largest first', () => {
    const result = parseKse100Html(fixture);
    if (!result.ok) throw new Error(result.check);
    const top = topByIndexWeight(result.rows);
    expect(top).toHaveLength(15);
    expect(top.map(row => row.indexWeight)).toEqual([6, 5.5, 5, 4.5, 4.2, 3.9, 3.6, 3.3, 3, 2.8, 2.6, 2.4, 2.2, 2, 1.8]);
    expect(top[0].symbol).toBe('EXCA');
    const smallestShown = top[top.length - 1].indexWeight;
    const shown = new Set(top.map(row => row.symbol));
    for (const row of result.rows) if (!shown.has(row.symbol)) expect(row.indexWeight).toBeLessThan(smallestShown);
    // Equal weights fall back to the symbol, so the order never depends on the order of the page.
    const equal = topByIndexWeight([...result.rows].reverse().filter(row => row.indexWeight === 0.55), 3);
    expect(equal.map(row => row.symbol)).toEqual([...equal.map(row => row.symbol)].sort());
  });
});

test.describe('the Karachi trading day', () => {
  // Karachi is five hours ahead of UTC. 8 January 2027 is a Friday.
  const karachi = (date: string, time: string) => new Date(`${date}T${time}:00+05:00`);

  test('the day changes at 09:47 on a weekday', () => {
    expect(tradingDayKey(karachi('2027-01-08', '09:46'))).toBe('2027-01-07');
    expect(tradingDayKey(karachi('2027-01-08', '09:47'))).toBe('2027-01-08');
    expect(tradingDayKey(karachi('2027-01-08', '09:48'))).toBe('2027-01-08');
    expect(tradingDayKey(karachi('2027-01-08', '23:59'))).toBe('2027-01-08');
  });

  test('Saturday and Sunday belong to Friday', () => {
    for (const time of ['00:00', '09:48', '23:59']) {
      expect(tradingDayKey(karachi('2027-01-09', time)), `Saturday ${time}`).toBe('2027-01-08');
      expect(tradingDayKey(karachi('2027-01-10', time)), `Sunday ${time}`).toBe('2027-01-08');
    }
  });

  test('Monday before 09:47 still belongs to Friday', () => {
    expect(tradingDayKey(karachi('2027-01-11', '09:46'))).toBe('2027-01-08');
    expect(tradingDayKey(karachi('2027-01-11', '09:47'))).toBe('2027-01-11');
  });

  test('the key does not depend on the clock of the server', () => {
    // The same moment written in UTC: Friday 04:48 UTC is Friday 09:48 in Karachi.
    expect(tradingDayKey(new Date('2027-01-08T04:48:00Z'))).toBe('2027-01-08');
    expect(tradingDayKey(new Date('2027-01-07T20:00:00Z'))).toBe('2027-01-07');
  });

  test('earlier trading days skip the weekend', () => {
    expect(earlierTradingDays('2027-01-11', 3)).toEqual(['2027-01-08', '2027-01-07', '2027-01-06']);
    expect(earlierTradingDays('not a date', 3)).toEqual([]);
  });

  test('the reading time is written in Karachi time', () => {
    expect(formatReadAt(new Date('2026-12-31T05:02:00Z'))).toBe('31 Dec 2026, 10:02 PKT');
    expect(formatReadAt(new Date('2026-12-31T20:30:00Z'))).toBe('1 Jan 2027, 01:30 PKT');
  });
});
