'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const cal = require('../bg-orthodox-calendar.js');

// https://cherkva.org/typikon/addresses.txt without the numbered paragraphs. An address there never changes.
const SITE = 'https://cherkva.org/typikon/';
const addresses = new Set(readFileSync(join(__dirname, 'typikon-addresses.txt'), 'utf8').trim().split('\n'));
const places = date => cal.day(date).typikon.map(t => t.url.replace(SITE, ''));

const days = [];
for (let y = 1969; y <= 2199; y++) days.push(...cal.year(y).days);
const cited = new Set(days.flatMap(d => d.typikon.map(t => t.url.replace(SITE, ''))));

function cites(examples) {
  for (const [date, ...expected] of examples) assert.deepEqual(places(date), expected, date);
}

test('a feast on a movable day cites the case for that day, then the movable day', () => cites([
  ['2023-05-21', 'may/21/#2', 'pentecostarion/blind-man/'],
  ['2026-03-25', 'march/25/#10', 'triodion/week-5-wednesday/'],
  ['2024-06-24', 'june/24/#3', 'pentecostarion/holy-spirit/'],
  ['2027-03-09', 'march/9/#1', 'triodion/cheesefare-week/'],
  ['2026-03-09', 'march/9/#9']
]));

test('St George is kept on 6 May but stands under 23 April in the Typikon', () => cites([
  ['2027-05-06', 'april/23/#1', 'pentecostarion/bright-week/'],
  ['2024-05-10', 'pentecostarion/bright-friday/'],
  ['2026-05-06', 'april/23/', 'pentecostarion/mid-pentecost/'],
  ['2025-05-06', 'april/23/#5'],
  ['2026-04-23', 'general/weekdays-in-triodion/#pentecostarion']
]));

test('a service moved to another day is cited on both days', () => cites([
  ['2027-05-02', 'pentecostarion/pascha/', 'may/2/#i-1'],
  ['2027-05-03', 'april/25/#1', 'april/30/#1', 'may/2/#i-1', 'pentecostarion/bright-week/'],
  ['2018-02-10', 'triodion/meatfare-saturday/', 'february/10/#3'],
  ['2018-02-09', 'february/10/#4', 'february/9/#1'],
  ['2026-12-20', 'december/sunday-before-nativity/#2', 'december/20/#sunday'],
  ['2026-12-19', 'december/20/#sunday'],
  ['2025-07-13', 'july/sunday-of-the-fathers/', 'july/13/#sunday'],
  ['2025-07-14', 'july/13/#sunday']
]));

test('St James gives way to St George on Bright Monday', () => cites([
  ['1983-05-06', 'triodion/great-friday/', 'april/23/#1'],
  ['1983-05-09', 'april/25/#1', 'may/2/#i-1', 'april/23/#1', 'may/8/#1', 'may/9/#1', 'pentecostarion/bright-week/'],
  ['1983-05-10', 'april/30/#1', 'pentecostarion/bright-week/']
]));

test('Saturdays and Sundays around the great feasts have their own page', () => cites([
  ['2026-09-19', 'september/saturday-after-exaltation/'],
  ['2026-09-20', 'september/sunday-after-exaltation/#1'],
  ['2027-09-19', 'september/sunday-after-exaltation/#2'],
  ['2026-10-11', 'october/sunday-of-the-fathers/'],
  ['2029-10-14', 'october/14/#sunday'],
  ['2026-11-07', 'november/memorial-saturday/'],
  ['2026-12-13', 'december/sunday-of-the-forefathers/'],
  ['2026-12-27', 'december/27/#sunday'],
  ['2025-12-28', 'december/sunday-after-nativity/'],
  ['2027-01-03', 'january/sunday-before-theophany/'],
  ['2025-01-05', 'january/sunday-before-theophany/#january-5'],
  ['2027-01-10', 'january/sunday-after-theophany/'],
  ['2025-02-09', 'february/9/#3', 'triodion/publican-and-pharisee/'],
  ['2026-02-08', 'february/2/#4', 'triodion/prodigal-son/'],
  ['2027-02-07', 'february/sunday-after-meeting/'],
  ['2026-08-08', 'august/saturday-after-transfiguration/'],
  ['2026-08-09', 'august/9/#sunday'],
  ['2026-08-22', 'august/saturday-after-dormition/'],
  ['2027-08-22', 'august/sunday-after-dormition/']
]));

test('the royal hours are on the eve, or on Friday when the feast is a Sunday or a Monday', () => cites([
  ['2026-12-24', 'december/royal-hours/'],
  ['2022-12-23', 'december/23/#friday', 'december/royal-hours/'],
  ['2023-12-22', 'december/royal-hours/'],
  ['2022-12-24', 'general/weekdays/#menaion-only'],
  ['2027-01-05', 'january/royal-hours/'],
  ['2030-01-04', 'january/4/#friday', 'january/royal-hours/'],
  ['2025-01-03', 'january/royal-hours/']
]));

test('a day without a page of its own cites the general rule', () => cites([
  ['2026-10-15', 'general/weekdays/#weekday'],
  ['2026-10-17', 'general/weekdays/#saturday'],
  ['2026-10-25', 'general/sundays/#sunday'],
  ['2026-10-30', 'general/saints/'],
  ['2026-08-10', 'general/weekdays/#menaion-only'],
  ['2026-03-03', 'general/weekdays-in-triodion/#lent'],
  ['2026-04-22', 'general/weekdays-in-triodion/#pentecostarion'],
  ['2026-02-16', 'triodion/cheesefare-week/'],
  ['2026-02-18', 'triodion/cheesefare-week/#wednesday-and-friday']
]));

test('every citation from 1969 to 2199 leads to a place in the Typikon', () => {
  assert.deepEqual([...cited].filter(p => !addresses.has(p)), []);
});

test('every new style day cites at least one place, and none twice', () => {
  const wrong = days.filter(d => !d.typikon.length || new Set(d.typikon.map(t => t.url)).size !== d.typikon.length);
  assert.deepEqual(wrong.map(d => d.date), []);
});

test('every day and every numbered case of the Typikon is reached in some year', () => {
  const isCase = /^(?!general|appendix|contents|title-page|preface)[a-z]+\/[^/]+\/(#(\d+|sunday|saturday|friday|i-\d))?$/;
  // Not decided by the date: St Athanasius and St Cosmas and Damian as patron of a church, St Joachim once his service is printed.
  // Also the introductions to a whole period or a group of cases, whose parts are cited instead.
  const missing = [...addresses].filter(a => isCase.test(a) && !cited.has(a) && !(/\/$/.test(a) && [...cited].some(c => c.startsWith(a))));
  assert.deepEqual(missing, [
    'january/18/#3', 'january/18/#4', 'may/25/#2', 'july/1/#7', 'july/1/#8', 'july/1/#9', 'july/15/#3',
    'triodion/preparatory-days/', 'triodion/great-lent/', 'triodion/holy-week/'
  ]);
});

test('old style days cite nothing, because the Typikon of 1980 is written for the new calendar', () => {
  assert.deepEqual(cal.day('1960-05-21').typikon, []);
  assert.deepEqual(cal.day('1968-12-19').typikon, []);
  assert.equal(cal.day('1968-12-20').typikon.length, 1);
});

test('citations are named in both languages', () => {
  const names = date => cal.day(date).typikon.map(t => [t.bg, t.en]);
  assert.deepEqual(names('2023-05-21'), [
    ['Типик, 21 май, т. 2', 'Typikon, 21 May, case 2'],
    ['Типик, Неделя на слепия', 'Typikon, Sunday of the Blind Man']
  ]);
  assert.deepEqual(names('2027-05-02')[1], ['Типик, 2 май, I, т. 1', 'Typikon, 2 May, I, case 1']);
  assert.deepEqual(names('2026-08-09'), [['Типик, 9 август, в неделя', 'Typikon, 9 August, on a Sunday']]);
  assert.deepEqual(names('2025-05-06'), [['Типик, 23 април (Гергьовден), т. 5', 'Typikon, 23 April (St George), case 5']]);
  assert.deepEqual(names('2025-07-14'), [['Типик, 13 юли, в неделя (преместена служба)', 'Typikon, 13 July, on a Sunday (service moved here)']]);
  assert.deepEqual(names('2022-12-23')[0], ['Типик, 23 декември, в петък', 'Typikon, 23 December, on a Friday']);
  assert.deepEqual(names('2025-05-25').map(n => n[0]), ['Типик, 25 май, т. 1', 'Типик, Неделя на слепия']);
  assert.deepEqual(names('2025-05-28').map(n => n[0]), ['Типик, Отдание на Пасха']);
  assert.deepEqual(names('2027-06-08').map(n => n[0]), ['Типик, Отдание на Неделя на слепия']);
  assert.deepEqual(names('2021-05-25').map(n => n[0]), ['Типик, 25 май, т. 2', 'Типик, Отдание на Неделя на разслабения']);
  assert.deepEqual(names('2026-02-18').map(n => n[0]), ['Типик, Сирна седмица, в сряда и петък']);
  assert.deepEqual(names('2026-03-20').map(n => n[0]), ['Типик, Четвърта седмица, в петък']);
  assert.deepEqual(days.filter(d => d.typikon.some(t => !t.bg || !t.en || /undefined/.test(t.bg + t.en))).map(d => d.date), []);
});

test('the note about fish leads to the decision, and the decision to the rule itself', () => {
  const note = cal.day('2026-01-14').notes.find(n => n.url);
  assert.deepEqual(note, {
    about: 'fasting',
    bg: 'Показваме по-строгата практика. Типикът разрешава и риба.',
    en: 'We show the stricter practice. The Typikon also allows fish.',
    url: 'https://cherkva.org/calendar/decisions/#fish-wednesday-friday'
  });
  const decision = readFileSync(join(__dirname, '../decisions/index.html'), 'utf8').split('<tr id="fish-wednesday-friday">')[1].split('</tr>')[0];
  assert.ok(decision.includes(`href="${SITE}appendix/13/#g"`));
  assert.ok(addresses.has('appendix/13/#g'));
});

test('the command line prints the places with their addresses', () => {
  const run = (...args) => execFileSync(process.execPath, [join(__dirname, '../cli.js'), ...args], { encoding: 'utf8' });
  assert.match(run('2023-05-21'), /^  Типик, 21 май, т\. 2: https:\/\/cherkva\.org\/typikon\/may\/21\/#2$/m);
  assert.match(run('2026-01-14', '--lang', 'en'), /^  ! We show the stricter practice\. The Typikon also allows fish\. https:\/\/cherkva\.org\/calendar\/decisions\/#fish-wednesday-friday$/m);
});
