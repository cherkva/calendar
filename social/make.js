'use strict';
// Draws the pictures that Facebook, Viber and others show beside a link to our sites, 2400 by 1260 pixels each.
// That is twice the 1200 by 630 that Facebook asks for at least, so that they stay sharp on phones and other dense screens.
//
//   node social/make.js 2028     the calendar and the printed sheet of 2028, and puts them on the pages of this repository
//   node social/make.js sites    the pictures without a year, for the other sites, whose repositories are beside this one; "sites matins" draws only that one
//
// Facebook keeps a picture under its address, so a changed picture needs a new name: raise VERSION. The old one stays: old posts still show it.
// It needs Playwright with Chromium (npm install --no-save playwright && npx playwright install chromium), which nothing else here does.
const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { createServer } = require('node:http');
const { deflateSync, inflateSync, crc32 } = require('node:zlib');
const { chromium } = require('playwright');

const VERSION = 2, NEWER = { matins: 3 }; // NEWER: the pictures that were changed alone since then
const root = resolve(__dirname, '..'), what = process.argv[2], only = process.argv[3], year = +what;
if (what !== 'sites' && !Number.isInteger(year)) { console.error('Which year? For example: node social/make.js 2028'); process.exit(1); }
const PICTURES = what === 'sites'
  ? [['home', 'bg', '../cherkva.github.io/social'], ['home', 'en', '../cherkva.github.io/social'], ['typikon', 'bg', '../typikon/site/social'], ['epistle', 'bg', '../epistle/site/social'], ...['liturgy', 'vespers', 'matins', 'hours', 'gospel', 'old-testament', 'psalter', 'hymns'].map(card => [card, 'bg', '../cherkva.github.io/social']),
    ['dev', 'en', '../cherkva.dev/social']]
  : ['calendar', 'print'].flatMap(card => ['bg', 'en'].map(lang => [card, lang, 'social', `-${year}`]));
const PAGES = ['index.html', 'en/index.html', 'print/index.html', 'print/en/index.html', 'decisions/index.html'];
const TYPES = { html: 'text/html', js: 'text/javascript', woff2: 'font/woff2', svg: 'image/svg+xml' };

// The same picture in a smaller file, because WhatsApp shows none above 600 KB. Flat colours pack best without the filters that Chromium uses.
function pack(png) {
  const width = png.readUInt32BE(16), height = png.readUInt32BE(20), size = png[25] === 6 ? 4 : 3, row = width * size, data = [];
  for (let at = 8; at < png.length; at += 12 + png.readUInt32BE(at)) if (png.toString('latin1', at + 4, at + 8) === 'IDAT') data.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)));
  const from = inflateSync(Buffer.concat(data)), to = Buffer.alloc((row + 1) * height);
  for (let y = 0; y < height; y++) {
    const start = y * (row + 1) + 1, filter = from[start - 1];
    for (let i = start; i < start + row; i++) {
      const left = i - start < size ? 0 : to[i - size], up = y ? to[i - row - 1] : 0, corner = y && i - start >= size ? to[i - row - 1 - size] : 0, near = left + up - corner;
      const [a, b, c] = [left, up, corner].map(v => Math.abs(near - v));
      to[i] = from[i] + [0, left, up, (left + up) >> 1, a <= b && a <= c ? left : b <= c ? up : corner][filter];
    }
  }
  const chunk = (type, body) => {
    const out = Buffer.alloc(12 + body.length);
    out.writeUInt32BE(body.length); out.write(type, 4, 'latin1'); body.copy(out, 8); out.writeUInt32BE(crc32(out.subarray(4, 8 + body.length)), 8 + body.length);
    return out;
  };
  return Buffer.concat([png.subarray(0, 33), chunk('IDAT', deflateSync(to, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

(async () => {
  const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname.replace(/\/$/, '/index.html');
    try { const file = readFileSync(join(root, path)); res.setHeader('Content-Type', TYPES[path.split('.').pop()] || 'text/plain'); res.end(file); } catch { res.statusCode = 404; res.end(); }
  });
  await new Promise(done => server.listen(0, 'localhost', done));
  const site = `http://localhost:${server.address().port}`, browser = await chromium.launch();
  for (const [card, lang, folder, suffix = ''] of PICTURES.filter(([card]) => !only || card === only)) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
    // The wheel and the sheet are the ones on the pages themselves.
    let wheel, sheet;
    if (card === 'calendar') { await page.goto(`${site}/?lang=${lang}#${year}-01-01`); wheel = await page.locator('#wheel').innerHTML(); }
    if (card === 'print') {
      await page.goto(`${site}/print/?lang=${lang}&year=${year}`);
      sheet = await page.evaluate(() => ({ html: document.querySelector('.sheet').outerHTML, css: document.querySelector('style').textContent }));
    }
    await page.goto(`${site}/social/cards.html`);
    await page.evaluate(o => draw(o), { card, lang, year, wheel, sheet });
    const file = join(root, folder, `${card}-${lang}${suffix}-v${NEWER[card] ?? VERSION}.png`);
    mkdirSync(join(root, folder), { recursive: true });
    writeFileSync(file, pack(await page.screenshot())); await page.close();
    console.log(file);
  }
  await browser.close(); server.close();
  if (what !== 'sites') for (const p of PAGES) {
    const file = join(root, p);
    writeFileSync(file, readFileSync(file, 'utf8').replace(/(\/social\/(?:calendar|print)-(?:bg|en)-)[\w-]+\.png/g, `$1${year}-v${VERSION}.png`));
  }
})();
