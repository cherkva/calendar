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
  assert.match(read('fonts/OFL.txt'), /SIL OPEN FONT LICENSE Version 1\.1/i);
});

test('the fonts have every character of the names', () => {
  const ranges = [...read('index.html').matchAll(/font-family:"Sofia Sans";[^}]*unicode-range:([^}]*)}/g)].flatMap(m => m[1].split(','))
    .map(r => r.replace('U+', '').split('-').map(h => parseInt(h, 16))).map(([a, b = a]) => [a, b]);
  const missing = new Set();
  const text = JSON.stringify([2024, 2026, 2027, 2028].map(y => cal.year(y)));
  for (const c of text) if (!ranges.some(([a, b]) => c.codePointAt(0) >= a && c.codePointAt(0) <= b)) missing.add(c);
  assert.deepEqual([...missing], []);
});

test('every fast has a sign of its own in the month, so that colour is not the only mark', () => {
  const signs = new Map([...read('index.html').split('const SIGNS = {')[1].split('};')[0].matchAll(/(\w+): '([^']+)'/g)].map(m => [m[1], m[2]]));
  assert.deepEqual([...signs.keys()].sort(), cal.fastingLevels.map(l => l.id).filter(id => id !== 'none').sort());
  assert.equal(new Set(signs.values()).size, signs.size);
});

test('text sizes follow the size chosen in the browser', () => {
  for (const page of PAGES) {
    const css = read(page).split('<style>')[1].split('</style>')[0].split('\n').filter(l => !l.startsWith('#wheel')).join('\n'); // the wheel is a drawing with its own units
    assert.ok(!/font(-size)?:[^;}]*\dpx/.test(css), page);
  }
});
