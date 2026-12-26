'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const cal = require('../bg-orthodox-calendar.js');

const read = f => readFileSync(join(__dirname, f), 'utf8');
const page = read('../decisions/index.html'), doc = read('../DECISIONS.md'), index = read('../index.html');
const addresses = new Set(read('typikon-addresses.txt').trim().split('\n'));

// The visible text of one language, with links written as in Markdown.
const text = (html, cls) => [...html.matchAll(new RegExp(`<(span|p) class="${cls}"[^>]*>([\\s\\S]*?)</\\1>`, 'g'))].map(m => m[2]
  .replace(/<a href="([^"]+)"[^>]*>([^<]*)<\/a>/g, '[$2]($1)').replace(/<strong[^>]*>([^<]*)<\/strong>/g, '**$1**').replace(/&amp;/g, '&').replace(/\u00a0/g, ' '));
const links = s => [...s.matchAll(/\]\(([^)]+)\)/g)].map(m => m[1]);
const table = id => new RegExp(`<table id="${id}"[\\s\\S]*?</table>`).exec(page)[0];
const rows = id => [...table(id).matchAll(/<tr[^>]*>(?:(?!<\/tr>)[\s\S])*<\/tr>/g)].map(m => m[0]).slice(1);
const ids = [...table('decisions').matchAll(/<tr id="([^"]+)"/g)].map(m => m[1]);

test('the public page and DECISIONS.md record the same decisions in the same words', () => {
  const expected = rows('decisions').flatMap((r, i) => {
    const [title, typikon, official, ours] = text(r, 'e');
    return [`## ${title}`, `<a id="${ids[i]}"></a>`, `- **Typikon:** ${typikon}`, `- **Patriarchate's calendar:** ${official}`, `- **Our calendar:** ${ours}`];
  });
  const lines = doc.split('\n').filter(Boolean), start = lines.indexOf(expected[0]);
  assert.deepEqual(lines.slice(start, start + expected.length), expected);

  const cells = [...rows('moved').map(r => [/<td>(\d{4})<\/td>/.exec(r)[1], ...text(r, 'e')]), ...rows('refs').map(r => text(r, 'e'))].map(c => `| ${c.join(' | ')} |`);
  assert.deepEqual(lines.filter(l => /^\| (?!Year|Day|---)/.test(l)), cells);
  const prose = text(page.replace(/<(table|header|footer)[\s\S]*?<\/\1>/g, ''), 'e').filter(t => t.length > 60);
  assert.deepEqual(prose.filter(p => !lines.includes(p)), []);
});

test('both languages of the page say the same: as many texts, the same links, years and labels', () => {
  const bg = text(page, 'b'), en = text(page, 'e');
  assert.equal(bg.length, en.length);
  bg.forEach((b, i) => {
    assert.deepEqual(links(b), links(en[i]), b);
    const years = s => (s.replace(/\([^)]*\)/g, '').match(/\b(19|20)\d\d\b/g) || []).sort();
    assert.deepEqual(years(b), years(en[i]), b);
    assert.ok(!/[\u0400-\u04FF]/.test(en[i]), en[i]);
  });
});

test('every link of the page leads somewhere', () => {
  const all = links([...text(page, 'b'), ...text(page, 'e')].join(' '));
  const typikon = all.filter(l => l.startsWith('https://cherkva.org/typikon/')).map(l => l.slice(28));
  assert.ok(typikon.length > 20);
  assert.deepEqual(typikon.filter(l => !addresses.has(l) && !/^page\/\d+\/$/.test(l)), []);
  const readings = new Set(read('apostol-addresses.txt').split('\n').map(l => l.split('\t')[0]));
  assert.deepEqual(all.filter(l => l.startsWith('https://cherkva.org/apostol/') && l.length > 28 && !readings.has(l.slice(28))), []);
  assert.deepEqual(all.filter(l => l.startsWith('#') && !page.includes(` id="${l.slice(1)}"`)), []);
  assert.deepEqual(all.filter(l => !/^(#|https:\/\/(cherkva\.org\/(typikon|apostol)|bg-patriarshia\.bg|github\.com\/cherkva\/calendar)\/)/.test(l)), []);
  assert.ok(index.includes('href="decisions/"'));
});

test('every note of the calendar that leads to the page finds its place there', () => {
  const targets = new Set();
  for (let y = 1969; y <= 2060; y++) for (const d of cal.year(y).days) for (const n of d.notes) if (n.url && n.url.includes('/decisions/')) targets.add(n.url);
  assert.deepEqual([...targets].sort(), ['fish-wednesday-friday', 'moved-feasts', 'st-ignatius'].map(id => `https://cherkva.org/calendar/decisions/#${id}`));
  for (const url of targets) assert.ok(ids.includes(url.split('#')[1]), url);
});

test('the table of moved feasts lists every case of 2009-2026 with the day the calendar gives', () => {
  const listed = rows('moved').map(r => { const [feast, day] = text(r, 'e'); return `${/\d{4}/.exec(r)[0]} ${feast} -> ${day}`; });
  const ours = [];
  for (let y = 2009; y <= 2026; y++) {
    for (const d of cal.year(y).days) for (const n of d.notes) {
      const m = /^By the Typikon, the service of this feast \((.*)\) is held on \w+ (.*) this year\./.exec(n.en);
      if (m) ours.push(`${y} ${m[1].replace(' the Wonderworker', '')}, ${+d.date.slice(8)} ${new Date(d.date).toLocaleString('en', { month: 'long', timeZone: 'UTC' })} -> ${m[2]}`);
    }
  }
  assert.deepEqual(listed, ours);
});
