/*
 * Writes kse100.html: INVENTED TEST DATA in the shape of the PSX KSE-100 page.
 * 100 made-up companies with made-up numbers. Nothing here comes from PSX and no real price may be added.
 * Run: node tests/e2e/fixtures/make-kse100-fixture.js
 */
const fs = require('fs');
const path = require('path');

const sectors = [['C', 'Cement'], ['B', 'Bank'], ['E', 'Energy'], ['T', 'Textile'], ['F', 'Fertilizer'], ['P', 'Power'], ['G', 'Glass'], ['S', 'Steel'], ['M', 'Medicine'], ['K', 'Kitchenware']];
const letters = 'ABCDEFGHIJ';
// The 15 largest weights, all different so the order is certain. The other 85 companies get 0.55 each: 99.55 in all.
const topWeights = [6, 5.5, 5, 4.5, 4.2, 3.9, 3.6, 3.3, 3, 2.8, 2.6, 2.4, 2.2, 2, 1.8];

const grouped = (value, digits) => value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const cell = (text, order, extra = '') => `<td class="right${extra}"${order === undefined ? '' : ` data-order="${order}"`}>${text}</td>`;

const rows = [];
for (const [sectorIndex, [code, sector]] of sectors.entries()) {
  for (const [letterIndex, letter] of [...letters].entries()) {
    const index = sectorIndex * 10 + letterIndex;
    const symbol = `EX${code}${letter}`;
    const name = sector === 'Fertilizer' && letter === 'A' ? 'Example Oil &amp; Fertilizer Company A' : `Example ${sector} Company ${letter}`;
    // 37 shares no factor with 100, so each company gets its own place from 0 to 99.
    const place = (index * 37) % 100;
    const weight = place < topWeights.length ? topWeights[place] : 0.55;
    const previousClose = 40 + ((index * 53) % 400) + (index % 4) * 0.25 + (index % 10 === 3 ? 1200 : 0);
    // Up, down and unchanged all appear. Company 0 is the largest and does not move.
    const change = index === 0 ? 0 : (((index * 7) % 11) - 5) * 0.35;
    const price = previousClose + change;
    const percent = (change / previousClose) * 100;
    const volume = index === 5 ? 0 : ((index * 7919) % 90000) * 37 + 500;
    const freeFloat = 50 + ((index * 31) % 900);
    // PSX gives MARKET CAP (M) as the price times the free-float shares, so the invented value follows the same rule.
    const marketCap = Math.round(price * freeFloat);
    const direction = change > 0 ? ' change__text--pos' : change < 0 ? ' change__text--neg' : '';
    const icon = change > 0 ? '<i class="icon-up-dir"></i> ' : change < 0 ? '<i class="icon-down-dir"></i> ' : '';
    rows.push(
      '<tr>' +
        `<td data-order="${symbol}"><a class="tbl__symbol" href="/company/${symbol}" data-title="${name}" target="_blank"><strong>${symbol}</strong></a></td>` +
        `<td>${name}</td>` +
        cell(grouped(previousClose, 2), previousClose.toFixed(2)) +
        cell(grouped(price, 2), price.toFixed(2)) +
        cell(icon + change.toFixed(2), change.toFixed(2), direction) +
        cell(`${icon}${percent.toFixed(2)}%`, percent.toFixed(3), direction) +
        cell(`${weight.toFixed(2)}%`) +
        cell((weight * change).toFixed(2), (weight * change).toFixed(4), direction) +
        cell(grouped(volume, 0), volume) +
        cell(grouped(freeFloat, 0), freeFloat * 1_000_000) +
        cell(grouped(marketCap, 0), marketCap * 1_000_000) +
        '</tr>',
    );
  }
}

const headings = ['SYMBOL', 'NAME', 'LDCP', 'CURRENT', 'CHANGE', 'CHANGE (%)', 'IDX WTG (%)', 'IDX POINT ', 'VOLUME', 'FREEFLOAT (M)', 'MARKET CAP (M)'];
const html =
  '<!-- INVENTED TEST DATA. Not from PSX. 100 made-up companies and made-up numbers, written by make-kse100-fixture.js. Never put a real price in this file. -->\n' +
  '<h2 style="margin-top:0;">KSE 100 INDEX Constituents</h2><div class="tbl__wrapper"><table class="tbl" data-page-length="25"><thead class="tbl__head"><tr>' +
  headings.map((heading, index) => (index === 0 ? `<th>${heading}</th>` : index === 1 ? `<th style="width:180px;">${heading}</th>` : `<th class="right">${heading}</th>`)).join('') +
  '</tr></thead><tbody class="tbl__body">\n' +
  rows.join('\n') +
  '\n</tbody></table></div>\n';

fs.writeFileSync(path.join(__dirname, 'kse100.html'), html);
console.log(`wrote ${rows.length} invented rows`);
