'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const cal = require('../bg-orthodox-calendar.js');
const { sheet, feasts, SIGNS } = require('../print/sheet.js');
const page = p => readFileSync(join(__dirname, '..', p), 'utf8');

// Old and new style, the year of the change, early and late Pascha, leap years, and the first and last year.
const YEARS = [1583, 1950, 1968, 1983, 2000, 2010, 2024, 2026, 2027, 2028, 2040, 2100, 2799];
const months = html => html.split('<section class="month">').slice(1);

test('every day of the year is on the sheet once, under its weekday, with its fasting rule', () => {
  for (const y of YEARS) for (const lang of ['bg', 'en']) {
    const days = new Map(cal.year(y).days.map(d => [d.date, d])), seen = [];
    months(sheet(cal, y, lang)).forEach((month, m) => {
      const weeks = [...month.matchAll(/<tr>((?:<td[\s\S]*?<\/td>)+)<\/tr>/g)].map(w => w[1].match(/<td[\s\S]*?<\/td>/g));
      for (const week of weeks) {
        assert.equal(week.length, 7);
        week.forEach((cell, i) => {
          const c = /^<td class="([^"]+)" data-date="([^"]+)"><b>(\d+)<\/b>/.exec(cell);
          if (!c) return assert.equal(cell, '<td></td>');
          const d = days.get(c[2]), classes = c[1].split(' '), memorial = d.observances.some(o => o.type === 'memorial');
          assert.equal(+c[2].slice(5, 7), m + 1);
          assert.equal(+c[3], +c[2].slice(8));
          assert.equal(d.weekday.index, (i + 1) % 7, c[2]);
          assert.deepEqual(classes, [d.fasting.level, d.red && 'red', d.rank === 'great' && 'great', memorial && 'memorial'].filter(Boolean), c[2]);
          assert.deepEqual([...cell.matchAll(/<path [^>]*d="([^"]+)"/g)].map(p => p[1]), d.fasting.level === 'none' ? [] : [SIGNS[d.fasting.level]], c[2]);
          assert.equal(cell.includes(d.fasting.name[lang]), d.fasting.level !== 'none', c[2]);
          seen.push(c[2]);
        });
      }
    });
    assert.deepEqual(seen, [...days.keys()]);
  }
});

test('the list has every great feast and memorial Saturday of the year, in its month', () => {
  for (const y of YEARS) {
    const year = cal.year(y), html = months(sheet(cal, y, 'bg')), listed = new Set();
    for (const f of feasts(year)) {
      assert.ok(html[+f.date.slice(5, 7) - 1].includes(`data-date="${f.date}"><b>${+f.date.slice(8)}`), f.date);
      assert.equal(f.date.slice(0, 7), f.to.slice(0, 7));
      for (const d of cal.range(f.date, f.to)) listed.add(d.date);
    }
    for (const d of year.days) if (d.rank === 'great' || d.observances.some(o => o.type === 'memorial')) assert.ok(listed.has(d.date), d.date);
  }
});

test('the days of Pascha are one line, also when a saint falls on them, and two when the month ends', () => {
  const pascha = y => feasts(cal.year(y)).filter(f => f.id === 'pascha' || /^bright-/.test(f.id || '')).map(f => `${f.date} ${f.to.slice(8)}`);
  assert.deepEqual(pascha(2027), ['2027-05-02 04']);
  assert.deepEqual(pascha(2040), ['2040-05-06 08']); // St George's Day
  assert.deepEqual(pascha(2000), ['2000-04-30 30', '2000-05-01 01', '2000-05-02 02']);
});

test('the fasts at the top have the dates of the calendar', () => {
  assert.match(sheet(cal, 2027, 'bg'), /Велики пост <b>15 март – 1 май<\/b>.*Петров пост <b>28 юни<\/b>.*Богородичен пост <b>1–14 август<\/b>/);
  assert.match(sheet(cal, 2027, 'en'), /Nativity Fast <b>15 November – 24 December<\/b>.*Bright Week <b>2–8 May<\/b>.*<b>25 December – 4 January 2028<\/b>/);
  assert.ok(!sheet(cal, 2024, 'bg').includes('Петров пост')); // a late Pascha leaves no Apostles' Fast
  assert.ok(!sheet(cal, 2027, 'bg').includes('– не се пости'));
});

test('the note about fish by the Typikon is there only when the days carry it', () => {
  assert.ok(sheet(cal, 2027, 'bg').includes('Типикът (с. 512) разрешава и риба'));
  assert.ok(!sheet(cal, 1950, 'bg').includes('Типикът'));
});

test('each language is complete and unmixed', () => {
  for (const y of YEARS) {
    assert.ok(!/[\u0400-\u04FF]/.test(sheet(cal, y, 'en')), y);
    for (const lang of ['bg', 'en']) assert.ok(!/undefined|NaN|\[object/.test(sheet(cal, y, lang)), y);
  }
});

test('a fast has the same sign and the same colour on the sheet as in the calendar', () => {
  const web = page('index.html'), paper = page('print/index.html');
  const signs = web.split('const SIGNS = {')[1].split('};')[0];
  assert.deepEqual(Object.entries(SIGNS), [...signs.matchAll(/(\w+): '([^']+)'/g)].map(m => [m[1], m[2]]));
  const key = sheet(cal, 2027, 'bg').split('<ul class="key"')[1].split('</ul>')[0];
  for (const { id } of cal.fastingLevels) {
    const colour = html => new RegExp(`--${id}:(#[0-9a-f]{6})`).exec(html)[1];
    assert.equal(colour(paper), colour(web), id);
    assert.equal(key.split(`<i class="${id}">`)[1].split('</i>')[0].includes(`d="${SIGNS[id]}"`), id !== 'none', id);
  }
});

test('the calendar page leads to the sheet', () => {
  assert.ok(page('index.html').includes('href="print/?year='));
});
