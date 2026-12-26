'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const cal = require('../bg-orthodox-calendar.js');

// The readings at https://cherkva.org/epistle/: address, printed page, place in the Bible. An address there never changes.
// A page with several readings also has a line of its own, without the last two.
const SITE = 'https://cherkva.org/epistle/';
const lines = readFileSync(join(__dirname, 'epistle-addresses.txt'), 'utf8').trim().split('\n').map(l => l.split('\t'));
const at = new Map(lines.map(([address, page, place]) => [address, { page: +page, place }]));
const address = a => a.url.replace(SITE, '');
const places = date => cal.day(date).apostle.map(address);
// All readings behind a link: one, or the several of a page.
const readings = a => at.get(address(a)).place ? [at.get(address(a))] : lines.filter(l => l[0].startsWith(address(a) + '#')).map(l => at.get(l[0]));
// Where the same place is printed on several pages, the calendar's page may be another one than the Patriarchate's.
const placesOn = page => lines.filter(l => +l[1] === page).map(l => l[2]);

const days = [];
for (let y = 1969; y <= 2199; y++) days.push(...cal.year(y).days);

function reads(examples) {
  for (const [date, ...expected] of examples) assert.deepEqual(places(date), expected, date);
}

test('every reading from 1969 to 2199 leads to a page of the Apostle that has it', () => {
  const wrong = new Set();
  for (const d of days) for (const a of d.apostle) {
    const r = at.get(address(a));
    // The royal hours have four readings: the link goes to the first and names none.
    if (!r || r.place && !a.bg.endsWith(': ' + r.place) && !a.bg.includes('царските часове')) wrong.add(`${d.date} ${a.bg} ${a.url}`);
  }
  assert.deepEqual([...wrong], []);
});

test('no day names a page twice', () => {
  assert.deepEqual(days.filter(d => new Set(d.apostle.map(a => a.url)).size !== d.apostle.length).map(d => d.date), []);
});

test('every reading of the book is reached in some year, except the general ones that no date calls for', () => {
  const seen = new Set(days.flatMap(d => d.apostle.map(address)));
  const missing = lines.map(l => l[0]).filter(a => !seen.has(a) && !seen.has(a.split('#')[0]));
  // The 30th Sunday after Pentecost always falls between the Sunday of the Forefathers and the one after Theophany.
  assert.deepEqual(missing.filter(a => !/^(general|occasions)\//.test(a)), ['weeks/30/sunday/']);
});

test('a day with no reading is a fast day without a Liturgy, or a weekday after the 33rd week', () => {
  const wrong = days.filter(d => {
    if (d.apostle.length || d.date < '1969') return false;
    const off = d.daysFromPascha, wd = d.weekday.index;
    const lent = off < 0 && off > -56 && wd > 0 && wd < 6, late = off < -70 && wd > 0 && off + (Date.parse(cal.pascha(+d.date.slice(0, 4))) - Date.parse(cal.pascha(+d.date.slice(0, 4) - 1))) / 864e5 >= 50 + 33 * 7;
    return !lent && !late;
  });
  assert.deepEqual(wrong.map(d => d.date), []);
});

test('on a Sunday and in the Pentecostarion the day\'s own reading comes first, on other days the saint\'s', () => reads([
  ['2023-05-21', 'pentecostarion/blind-man/', 'may/21/'],
  ['2026-09-08', 'september/8/'],
  ['2026-12-27', 'december/sunday-after-nativity/', 'december/27/'],
  ['2026-12-26', 'december/26/', 'december/saturday-after-nativity/']
]));

test('the great feasts of the Lord and of the Theotokos stand alone', () => reads([
  ['2022-12-25', 'december/25/'],
  ['2025-02-02', 'february/2/'],
  ['2027-08-15', 'august/15/'],
  ['2026-04-12', 'pentecostarion/pascha/']
]));

test('the weeks after Pentecost go on into the next year', () => reads([
  ['2025-06-16', 'weeks/2/monday/'],
  ['2026-01-19', 'weeks/33/monday/'],
  ['2024-02-09']
]));

test('the Sundays after Theophany follow the first appendix of the Typikon', () => {
  const sundays = year => cal.year(year).days.filter(d => d.weekday.index === 0 && d.date.slice(5) > '01-13' && d.daysFromPascha < -70)
    .map(d => d.apostle.map(address).filter(a => a.startsWith('weeks/')).map(a => +a.split('/')[1])[0]);
  assert.deepEqual(sundays(2026), [29, 32]);
  assert.deepEqual(sundays(2023), [29, 31, 32]);
  assert.deepEqual(sundays(2019), [29, 31, 32, 17]);
  assert.deepEqual(sundays(2027), [29, 31, 32, 16, 17]);
  assert.deepEqual(sundays(2024), [29, 31, 32, 15, 16, 17]);
});

test('the royal hours and the eves have the readings of their services', () => reads([
  ['2026-12-24', 'december/24/'],
  ['2022-12-23', 'december/24/#first-hour'],
  ['2022-12-24', 'december/saturday-before-nativity/', 'december/24/#vespers'],
  ['2025-01-03', 'january/5/#first-hour'],
  ['2025-01-05', 'january/sunday-before-theophany/', 'january/5/#vespers']
]));

test('the reading moves with the service, and St George is under 23 April', () => {
  reads([
    ['2026-05-06', 'pentecostarion/mid-pentecost/', 'april/23/'],
    ['2026-04-23', 'pentecostarion/week-2-thursday/'],
    ['2025-07-13', 'weeks/5/sunday/', 'july/sunday-of-the-fathers/'],
    ['2025-07-14', 'july/13/', 'weeks/6/monday/']
  ]);
  assert.ok(places('2027-05-03').includes('may/2/'));
  assert.ok(!places('2027-05-02').includes('may/2/'));
});

test('readings that only the Typikon or the Patriarchate names', () => reads([
  ['2026-06-14', 'weeks/2/sunday/', 'weeks/15/sunday/'],
  ['2022-03-26', 'september/6/', 'triodion/week-3-saturday/'],
  ['2026-06-21', 'weeks/3/sunday/', 'april/23/']
]));

test('old style days have no readings, because their order differs', () => {
  assert.deepEqual(cal.day('1960-05-21').apostle, []);
  assert.deepEqual(cal.day('1968-12-19').apostle, []);
});

test('readings are named in both languages, with the verses of each language\'s Bible', () => {
  const names = date => cal.day(date).apostle.map(a => [a.bg, a.en]);
  assert.deepEqual(names('2023-05-21')[0], ['Апостол, Неделя на слепия: Деян. 16, 16–34', 'Apostle, Sunday of the Blind Man: Acts 16:16–34']);
  assert.deepEqual(names('2026-12-26')[0], ['Апостол, 26 декември: Евр. 2, 11–18', 'Apostle, 26 December: Heb. 2:11–18']);
  assert.deepEqual(names('2027-03-13').length, 1);
  const wrong = days.flatMap(d => d.apostle).filter(a => !a.en || /[\u0400-\u04FF]|undefined/.test(a.en) || /undefined/.test(a.bg));
  assert.deepEqual([...new Set(wrong.map(a => a.en))], []);
});

// The Patriarchate prints page numbers of the same book. A list there covers the days from its date to the next list.
test('the page numbers printed in 2009-2026 are among the readings of those days, with known exceptions', () => {
  const { apostle } = require('./published-2009-2026.json'), missing = [];
  let compared = 0;
  for (const [year, lists] of Object.entries(apostle)) {
    const from = Object.keys(lists);
    from.forEach((start, i) => {
      const month = Date.parse(`${year}-${start}`) + 34 * 864e5, next = Date.parse(`${year}-${from[i + 1] || '12-32'}`) - 864e5 || Date.parse(`${year}-12-31`);
      const have = new Set(cal.range(`${year}-${start}`, new Date(Math.min(month, next)).toISOString().slice(0, 10)).flatMap(d => d.apostle).flatMap(readings).map(r => r.place));
      for (const page of lists[start]) { compared++; if (!placesOn(page).some(p => have.has(p))) missing.push(`${year}-${start} ${page}`); }
    });
  }
  assert.equal(compared, 770);
  // See https://cherkva.org/calendar/decisions/#epistle-readings. In 2015 and 2020 the reading belongs to a Sunday just outside the days of the list;
  // p. 144 of 2011 stands where 31 July should have p. 114.
  assert.deepEqual(missing, ['2010-10-01 231', '2010-10-01 238', '2011-07-19 144', '2011-09-01 361', '2015-09-01 191', '2020-01-10 448',
    '2024-01-17 291', '2024-01-23 164', '2025-02-01 185', '2026-01-01 355']);
});

test('the command line prints the readings with their addresses', () => {
  const run = (...args) => execFileSync(process.execPath, [join(__dirname, '../cli.js'), ...args], { encoding: 'utf8' });
  assert.match(run('2023-05-21'), /^  Апостол, Неделя на слепия: Деян\. 16, 16–34: https:\/\/cherkva\.org\/epistle\/pentecostarion\/blind-man\/$/m);
  assert.match(run('2023-05-21', '--lang', 'en'), /^  Apostle, 21 May: Acts 26:1–5, 11–20: https:\/\/cherkva\.org\/epistle\/may\/21\/$/m);
});
