'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');
const { join, dirname } = require('node:path');
const cal = require('../bg-orthodox-calendar.js');

const PAGES = ['index.html', 'decisions/index.html', 'print/index.html'];
const read = p => readFileSync(join(__dirname, '..', p), 'utf8');

test('the pages take their fonts from this repository, with the licence beside them', () => {
  for (const page of PAGES) {
    const html = read(page), files = [...html.matchAll(/(?:url\(|href=")([^)"]*\.woff2)/g)].map(m => m[1]);
    assert.ok(!/fonts\.(googleapis|gstatic)\.com/.test(html), page);
    assert.ok(files.length >= 8, page);
    for (const f of files) assert.ok(existsSync(join(__dirname, '..', dirname(page), f)), `${page}: ${f}`);
  }
  for (const f of ['OFL.txt', 'OFL-Ponomar.txt']) assert.match(read('fonts/' + f), /SIL OPEN FONT LICENSE Version 1\.1/i);
});

test('the fonts have every character of the names', () => {
  const ranges = [...read('index.html').matchAll(/font-family:"Sofia Sans";[^}]*unicode-range:([^}]*)}/g)].flatMap(m => m[1].split(','))
    .map(r => r.replace('U+', '').split('-').map(h => parseInt(h, 16))).map(([a, b = a]) => [a, b]);
  const missing = new Set();
  const text = JSON.stringify([2024, 2026, 2027, 2028].map(y => cal.year(y)), (key, v) => key === 'cu' ? undefined : v); // Church Slavonic has a font of its own
  for (const c of text) if (!ranges.some(([a, b]) => c.codePointAt(0) >= a && c.codePointAt(0) <= b)) missing.add(c);
  assert.deepEqual([...missing], []);
});

test('the page shows the Church Slavonic names, marked as such, in one whole font', () => {
  const html = read('index.html'), faces = [...html.matchAll(/@font-face\{font-family:Ponomar;[^}]*\}/g)].map(m => m[0]);
  assert.equal(faces.length, 1); // in two files the marks above the letters lose their place
  assert.ok(!faces[0].includes('unicode-range'));
  assert.match(html, /\[lang=cu\]\{font-family:Ponomar,/);
  assert.match(html, /<p id="slavonic" lang="cu"><\/p>/);
  assert.match(html, /<span lang="cu">\$\{esc\(o\.name\.cu\)\}<\/span>/);
});

test('every fast has a sign of its own in the month, so that colour is not the only mark', () => {
  const signs = new Map([...read('index.html').split('const SIGNS = {')[1].split('};')[0].matchAll(/(\w+): '([^']+)'/g)].map(m => [m[1], m[2]]));
  assert.deepEqual([...signs.keys()].sort(), cal.fastingLevels.map(l => l.id).filter(id => id !== 'none').sort());
  assert.equal(new Set(signs.values()).size, signs.size);
});

test('white text on a fast can be read, and a fast can be told from the page, in light and in dark', () => {
  const css = read('index.html').split('<style>')[1].split('</style>')[0], [light, dark] = [css.split(':root{')[1], css.split('dark){:root{')[1]].map(t => t.split('}')[0]);
  const colour = (name, scheme) => new RegExp(`--${name}:#([0-9a-f]{6})`).exec(scheme)?.[1];
  const lum = hex => [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4).reduce((s, c, i) => s + c * [.2126, .7152, .0722][i], 0);
  const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  for (const scheme of [light, dark]) for (const level of ['fish', 'oil', 'strict']) {
    const c = colour(level, scheme) ?? colour(level, light);
    assert.ok(contrast(c, 'ffffff') >= 4.5, `white on ${level} #${c}`);
    assert.ok(contrast(c, colour('bg', scheme)) >= 3, `${level} #${c} on the page`);
  }
});

test('every page leads to the home page and to the Typikon', () => {
  for (const page of PAGES) {
    const nav = read(page).split('<nav aria-label="Сайт"')[1].split('</nav>')[0];
    for (const url of ['https://cherkva.org/', 'https://cherkva.org/typikon/']) assert.ok(nav.includes(`href="${url}"`), `${page}: ${url}`);
  }
});

test('text sizes follow the size chosen in the browser', () => {
  for (const page of PAGES) {
    const css = read(page).split('<style>')[1].split('</style>')[0].split('\n').filter(l => !l.startsWith('#wheel')).join('\n'); // the wheel is a drawing with its own units
    assert.ok(!/font(-size)?:[^;}]*\dpx/.test(css), page);
  }
});

test('every page has a title, a text and a sharp picture for Facebook and the like, and the picture is here', () => {
  for (const page of [...PAGES, 'en/index.html', 'print/en/index.html']) {
    const html = read(page), tag = name => html.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]+)">`))?.[1];
    for (const t of ['og:title', 'og:description', 'og:image:alt']) assert.ok(tag(t), `${page}: ${t}`);
    assert.equal(tag('twitter:card'), 'summary_large_image', page);
    assert.equal(tag('og:locale'), page.includes('en/') ? 'en_US' : 'bg_BG', page);
    const [, file] = /^https:\/\/cherkva\.org\/calendar\/(social\/[\w-]+\.png)$/.exec(tag('og:image')) ?? [];
    assert.ok(file, `${page}: ${tag('og:image')}`);
    const png = readFileSync(join(__dirname, '..', file));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [+tag('og:image:width'), +tag('og:image:height')], file);
    assert.equal(png.readUInt32BE(16), 2400, `${file} is not twice the least that Facebook asks for`);
    assert.ok(png.length < 600_000, `${file} is too large for WhatsApp`);
  }
});

test('a shared day or year stays in the address: these pages name no other address as their own', () => {
  for (const page of ['index.html', 'print/index.html', 'en/index.html', 'print/en/index.html']) assert.ok(!/property="og:url"|rel="canonical"/.test(read(page)), page);
});

test('an icon has the same drawing on every page, and every icon in use has a drawing', () => {
  const drawings = new Map(), shared = [...read('share.js').matchAll(/\bi-([a-z]+)/g)].map(m => m[1]);
  for (const page of PAGES) {
    const html = read(page), here = new Map([...html.matchAll(/^\.i-([a-z]+)\{--i:(url\("[^"]+"\))\}$/gm)].map(m => [m[1], m[2]]));
    const used = [...html.split('</style>')[1].matchAll(/class=\\?"[^"\\]*\bi i-([a-z]+)/g)].map(m => m[1]).concat(html.includes('share.js"') ? shared : []);
    assert.deepEqual([...new Set(used)].sort(), [...here.keys()].sort(), page);
    for (const [name, url] of here) assert.equal(url, drawings.get(name) ?? (drawings.set(name, url), url), `${page}: ${name}`);
  }
});
