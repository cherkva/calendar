'use strict';
// Draws the pictures that Facebook, Viber and others show beside a link to our sites, 1200 by 630 pixels each.
//
//   node social/make.js 2028     the calendar and the printed sheet of 2028, and puts them on the pages of this repository
//   node social/make.js sites    the pictures without a year, for the other sites, whose repositories are beside this one
//
// Facebook keeps a picture under its address, so a changed picture needs a new name. The old one stays: old posts still show it.
// It needs Playwright with Chromium (npm install --no-save playwright && npx playwright install chromium), which nothing else here does.
const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { createServer } = require('node:http');
const { chromium } = require('playwright');

const root = resolve(__dirname, '..'), what = process.argv[2], year = +what;
if (what !== 'sites' && !Number.isInteger(year)) { console.error('Which year? For example: node social/make.js 2028'); process.exit(1); }
const PICTURES = what === 'sites'
  ? [['home', 'bg', '../cherkva.github.io/social'], ['home', 'en', '../cherkva.github.io/social'], ['typikon', 'bg', '../typikon/site/social'], ['epistle', 'bg', '../epistle/site/social'], ['dev', 'en', '../cherkva.dev/social']]
  : ['calendar', 'print'].flatMap(card => ['bg', 'en'].map(lang => [card, lang, 'social', `-${year}`]));
const PAGES = ['index.html', 'en/index.html', 'print/index.html', 'print/en/index.html', 'decisions/index.html'];
const TYPES = { html: 'text/html', js: 'text/javascript', woff2: 'font/woff2', svg: 'image/svg+xml' };

(async () => {
  const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname.replace(/\/$/, '/index.html');
    try { const file = readFileSync(join(root, path)); res.setHeader('Content-Type', TYPES[path.split('.').pop()] || 'text/plain'); res.end(file); } catch { res.statusCode = 404; res.end(); }
  });
  await new Promise(done => server.listen(0, 'localhost', done));
  const site = `http://localhost:${server.address().port}`, browser = await chromium.launch();
  for (const [card, lang, folder, suffix = ''] of PICTURES) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    // The wheel and the sheet are the ones on the pages themselves.
    let wheel, sheet;
    if (card === 'calendar') { await page.goto(`${site}/?lang=${lang}#${year}-01-01`); wheel = await page.locator('#wheel').innerHTML(); }
    if (card === 'print') {
      await page.goto(`${site}/print/?lang=${lang}&year=${year}`); await page.evaluate(() => document.fonts.ready.then(() => {}));
      sheet = `data:image/png;base64,${(await page.locator('.sheet').screenshot()).toString('base64')}`;
    }
    await page.goto(`${site}/social/cards.html`);
    await page.evaluate(o => draw(o), { card, lang, year, wheel, sheet });
    const file = join(root, folder, `${card}-${lang}${suffix}.png`);
    mkdirSync(join(root, folder), { recursive: true });
    await page.screenshot({ path: file }); await page.close();
    console.log(file);
  }
  await browser.close(); server.close();
  if (what !== 'sites') for (const p of PAGES) {
    const file = join(root, p);
    writeFileSync(file, readFileSync(file, 'utf8').replace(/(\/social\/(?:calendar|print)-(?:bg|en)-)\d+\.png/g, `$1${year}.png`));
  }
})();
