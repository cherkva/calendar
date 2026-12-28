'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const cal = require('../bg-orthodox-calendar.js');
const published = require('./published-2009-2026.json');
const { readFileSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');

const YEARS = Array.from({ length: 18 }, (_, i) => 2009 + i);
const days = new Map(YEARS.flatMap(y => cal.year(y).days).map(d => [d.date, d]));
const has = (d, id) => d.observances.some(o => o.id === id);
const datesWith = id => [...days.values()].filter(d => has(d, id)).map(d => d.date);

test('covers every day of 2009-2026 once', () => {
  assert.equal(days.size, 6574);
});

test('every fasting mark printed in 2009-2026 matches', () => {
  const wrong = [];
  for (const [date, mark] of Object.entries(published.fasting)) {
    const got = days.get(date).fasting.level;
    if (got !== (mark === 'fast' ? 'oil' : mark)) wrong.push(`${date}: printed ${mark}, got ${got}`);
  }
  assert.deepEqual(wrong, []);
});

test('every Sunday title printed in 2009-2026 matches', () => {
  const wrong = [];
  for (const [date, id] of Object.entries(published.sundays)) {
    if (!has(days.get(date), id)) wrong.push(`${date}: printed ${id}, got ${days.get(date).observances[0].id}`);
  }
  assert.deepEqual(wrong, []);
});

test('movable days fall on the printed dates', () => {
  const ids = {
    pascha: 'pascha', ascension: 'ascension', holySpirit: 'holy-spirit', midPentecost: 'mid-pentecost', lazarus: 'lazarus-saturday',
    theodoreSaturday: 'theodore-saturday', lifegivingSpring: 'bright-friday', sophia: 'sophia', leavePascha: 'leave-pascha',
    leaveAscension: 'leave-ascension', leavePentecost: 'leave-pentecost', goodFriday: 'great-friday', brightWednesday: 'bright-wednesday'
  };
  // Memorial days are compared below, St Ignatius in a test of his own.
  assert.deepEqual(Object.keys(published.movable).filter(k => !ids[k]).sort(), ['ignatius', 'memorial', 'stGeorge']);
  assert.deepEqual(published.movable.stGeorge, [...days.values()].filter(d => d.observances.some(o => o.name.en === 'St George the Victorious')).map(d => d.date));
  for (const [key, id] of Object.entries(ids)) {
    const ours = new Set(datesWith(id));
    assert.deepEqual(published.movable[key].filter(d => !ours.has(d)), [], key);
    assert.equal(ours.size, 18, key);
  }
  const memorial = [...days.values()].filter(d => d.observances.some(o => o.type === 'memorial')).map(d => d.date);
  assert.deepEqual(published.movable.memorial, memorial);
});

test('fasts begin and the eves of fasts fall on the printed dates', () => {
  const ids = {
    lentBegins: 'lent-begins', apostlesBegins: 'apostles-begins', dormitionBegins: 'dormition-begins', nativityBegins: 'nativity-begins',
    eveMeat: 'eve-meat', eveCheese: 'eve-cheese', eveApostles: 'eve-apostles', eveDormition: 'eve-dormition', eveNativity: 'eve-nativity'
  };
  const wrong = [];
  for (const [key, id] of Object.entries(ids)) {
    for (const date of published.marks[key]) {
      // Some years print the start of Lent on the Sunday evening before, others on the Monday.
      const eve = key === 'lentBegins' && has(days.get(date), 'cheesefare');
      if (!eve && !has(days.get(date), id)) wrong.push(`${key} ${date}`);
    }
  }
  assert.deepEqual(wrong, []);
});

test('red weekdays match, apart from civil holidays', () => {
  const printed = new Set(published.red);
  const ours = [...days.values()].filter(d => d.red && d.weekday.index !== 0);
  // Great feasts printed with their cross but, in that one year, without the red colour.
  const uncoloured = ['2009-03-25', '2017-06-29', '2020-09-08', '2024-07-20'];
  assert.deepEqual(ours.filter(d => !printed.has(d.date)).map(d => d.date), uncoloured);
  // 2018 alone also colours public holidays and the last two days of Holy Week; 2011-2017 colour the church New Year.
  const oneOff = d => /^201[1-7]-09-01$/.test(d) || ['2018-04-06', '2018-04-07', '2018-05-01', '2018-09-06', '2018-09-22', '2018-12-24'].includes(d);
  const extra = published.red.filter(date => !days.get(date).red && !days.get(date).observances.some(o => o.type === 'civil') && !oneOff(date));
  assert.deepEqual(extra, []);
});

test('fast periods agree with the day-by-day result, past and future, in both calendars', () => {
  for (const calendar of ['auto', 'old', 'new']) {
    for (const y of [1583, 1700, 1899, 1916, 1950, 1967, 1968, 1969, 1983, 2013, 2024, 2027, 2100, 2500, 2790]) {
      const byDate = new Map(cal.range(`${y}-01-01`, `${y + 1}-01-31`, { calendar }).map(d => [d.date, d.fasting.period && d.fasting.period.id]));
      for (const f of cal.fasts(y, { calendar })) {
        const got = [...byDate].filter(([date]) => date >= f.start && date <= f.end).map(([, id]) => id);
        const allowed = f.id === 'great-lent' ? ['great-lent', 'holy-week'] : [f.id];
        assert.equal(got.length, f.days, `${calendar} ${y} ${f.id}`);
        assert.ok(got.every(id => allowed.includes(id)), `${calendar} ${y} ${f.id}: ${[...new Set(got)]}`);
      }
    }
  }
});

test('every supported year computes; only great feasts leave a Sunday untitled', () => {
  for (let y = cal.MIN_YEAR; y <= cal.MAX_YEAR; y++) {
    for (const calendar of ['auto', 'new', 'old']) {
      for (const d of cal.range(`${y}-01-01`, `${y}-12-31`, { calendar })) {
        if (d.weekday.index !== 0) continue;
        const md = (d.calendar === 'old' ? d.julianDate : d.date).slice(5);
        assert.ok(d.observances.some(o => o.type === 'sunday') || d.daysFromPascha === 0 || ['01-06', '09-14', '12-25'].includes(md), `${calendar} ${d.date}`);
      }
    }
  }
});

test('Pascha matches known dates outside the published years', () => {
  const known = { 1900: '1900-04-22', 1945: '1945-05-06', 1983: '1983-05-08', 2000: '2000-04-30', 2008: '2008-04-27', 2027: '2027-05-02', 2028: '2028-04-16', 2050: '2050-04-17' };
  for (const [y, date] of Object.entries(known)) assert.equal(cal.pascha(+y), date);
});

test('fixed feasts follow the old calendar until 20 December 1968', () => {
  const nativity = y => cal.feasts(y).filter(f => f.name.en === 'Nativity of Christ').map(f => f.date);
  assert.deepEqual(nativity(1967), ['1967-01-07']);
  assert.deepEqual(nativity(1968), ['1968-01-07', '1968-12-25']);
  assert.equal(cal.day('1968-12-19').title.en, 'St Nicholas of Myra');
  assert.equal(cal.day('1950-05-06').title.en, 'St George the Victorious');
  assert.equal(cal.day('1969-05-06').title.en, 'St George the Victorious');
  assert.equal(cal.day('1850-05-05').title.en === 'St George the Victorious', cal.day('1850-05-05').julianDate === '1850-04-23' && cal.day('1850-05-05').daysFromPascha !== 0);
});

test('the title is the great feast, else the Sunday, else the leading saint', () => {
  assert.equal(cal.day('2027-05-09').title.en, 'Thomas Sunday');
  assert.equal(cal.day('2027-08-15').title.en, 'Dormition of the Theotokos');
  assert.equal(cal.day('2026-05-06').title.en, 'St George the Victorious');
  assert.equal(cal.day('2027-05-17').title.en, 'St Nicholas of Sofia, New Martyr');
  assert.equal(cal.day('2027-04-30').title.en, 'Great Friday: the Passion of the Lord');
});

test('bad input is refused', () => {
  for (const bad of ['2027-02-29', '2027-13-01']) assert.throws(() => cal.day(bad), RangeError);
  for (const bad of ['1 May 2027', '', undefined, '2027-5-2']) assert.throws(() => cal.day(bad), TypeError);
  assert.throws(() => cal.pascha(2800), RangeError);
  assert.throws(() => cal.year(1500), RangeError);
  assert.throws(() => cal.range('2027-02-02', '2027-02-01'), RangeError);
  assert.throws(() => cal.day('2027-01-01', { calendar: 'greek' }), TypeError);
});

test('a Date uses its local day', () => {
  assert.equal(cal.day(new Date(2027, 4, 2, 23, 59)).date, '2027-05-02');
  assert.equal(cal.day(new Date(2027, 4, 2, 0, 1)).date, '2027-05-02');
});

test('iCalendar output is well formed', () => {
  const ics = cal.toICS(cal.range('2027-05-01', '2027-05-03'));
  assert.equal(ics.match(/BEGIN:VEVENT/g).length, 3);
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  for (const line of ics.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, line);
  assert.ok(ics.replace(/\r\n /g, '').includes('SUMMARY:Възкресение Христово – Пасха'));
});

test('every name has an English form, lined up with the Bulgarian', () => {
  const missing = [];
  for (const f of cal.fixedFeasts()) {
    f.names.forEach((n, i) => { if (!n.en || !n.en.trim() || /[\u0400-\u04FF]/.test(n.en)) missing.push(`${f.date} #${i + 1} ${n.bg}: ${n.en}`); });
    assert.equal(new Set(f.names.map(n => n.en)).size, f.names.length, `${f.date} repeats an English name`);
  }
  for (const f of cal.movableFeasts()) if (!f.name.en) missing.push(f.id);
  // Whole years, both calendars: nothing on any day is left in Bulgarian only.
  for (const [y, calendar] of [[2026, 'new'], [2028, 'new'], [1950, 'old'], [1968, 'auto']]) {
    for (const d of cal.year(y, { calendar }).days) for (const o of d.observances) if (!o.name.en) missing.push(`${d.date} ${o.name.bg}`);
  }
  assert.deepEqual(missing, []);
});

test('Church Slavonic names stand beside the right saints and feasts, and only where there is one', () => {
  const at = md => cal.fixedFeasts().find(f => f.date === md), cu = (md, i) => at(md).names[i].cu, movable = id => cal.movableFeasts().find(f => f.id === id).name.cu;
  // One plain word from the name is enough to see that the lists have not slipped against each other.
  const plain = s => s.normalize('NFD').replace(/[\u0300-\u0305\u0307\u0309-\u036F\u0483-\u0487]/g, '').normalize('NFC');
  for (const [md, i, word] of [['01-01', 0, 'ѡбрѣзанїе'], ['01-01', 1, 'васілїа'], ['02-11', 1, 'селима'], ['04-01', 1, 'болгарскагѡ'], ['05-02', 0, 'бориса'], ['05-06', 0, 'геѡргїа'], ['06-19', 4, 'шанхайскагѡ'],
    ['07-20', 0, 'илїи'], ['08-13', 1, 'задонскагѡ'], ['08-18', 0, 'рыльскагѡ'], ['09-24', 2, 'аѳѡнскагѡ'], ['10-19', 0, 'рыльскагѡ'], ['11-11', 2, 'вїкентїа'], ['11-25', 2, 'петра'], ['12-23', 0, 'наꙋма'], ['12-26', 2, 'двда'], ['12-31', 0, 'меланїи']]) {
    assert.ok(plain(cu(md, i) || '').includes(word), `${md} #${i + 1} ${at(md).names[i].bg}: ${cu(md, i)}`);
  }
  for (const [md, i] of [['01-01', 2], ['01-30', 2], ['02-26', 0], ['03-26', 1], ['05-26', 1], ['12-23', 2]]) assert.ok(!('cu' in at(md).names[i]), `${md} #${i + 1} has no name in the books`);
  assert.match(plain(at('01-05').note.cu), /^Навечерїе .*бгоѧвленїѧ$/);
  assert.match(plain(movable('pascha')), /недѣлю пасхи$/);
  assert.match(plain(movable('bulgariansaints')), /въ болгарїи просїѧвшихъ$/);
  assert.equal(movable('dorostol-martyrs'), undefined);
  assert.equal(cal.fixedFeasts().flatMap(f => f.names).filter(n => n.cu).length, 534);
  assert.equal(cal.fixedFeasts().filter(f => f.note && f.note.cu).length, 18);
  assert.equal(cal.movableFeasts().filter(f => f.name.cu).length, 45);
  // The day shows the same names as the rule tables, also where a feast is kept on another date.
  const on = (date, en, calendar) => cal.day(date, { calendar }).observances.find(o => o.name.en.startsWith(en)).name.cu;
  assert.equal(on('2026-12-19', 'Hieromartyr Ignatius'), cu('12-20', 0));
  assert.equal(on('1950-05-06', 'St George'), cu('05-06', 0));
  assert.equal(on('2027-02-09', 'Leave-taking of the Meeting'), at('02-09').note.cu);
  assert.equal(on('2027-05-02', 'Pascha'), movable('pascha'));
  assert.equal(on('2027-06-28', "Apostles' Fast begins"), movable('apostles-begins'));
  assert.match(plain(on('2025-07-13', 'Sunday 5')), /шести соборѡвъ$/);
  assert.match(plain(on('2027-10-17', 'Sunday 4')), /седьмомъ вселенскомъ/);
  assert.match(plain(on('2027-12-12', 'Sunday of the Holy Forefathers')), /праѻтєцъ$/);
  assert.equal(on('2027-10-24', 'Sunday 6'), undefined);
});

test('Church Slavonic names are Church Slavonic and nothing else', () => {
  const names = [...cal.fixedFeasts().flatMap(f => [...f.names, f.note || {}]), ...cal.movableFeasts().map(f => f.name), ...[2025, 2027].flatMap(y => cal.year(y).days.flatMap(d => d.observances.map(o => o.name)))];
  const wrong = new Set();
  for (const { cu } of names) if (cu !== undefined && (!/^[\p{Script=Cyrillic}\p{M},.:() -]+$/u.test(cu) || !/^\p{Lu}/u.test(cu) || /[йъьіѡѣ\p{M}\p{Ll}][,.:]\S| {2}|[ ,.:-]$/u.test(cu) || cu !== cu.normalize('NFC') || /\p{Lu}/u.test(cu.slice(1)))) wrong.add(cu);
  assert.deepEqual([...wrong], []);
});

test('FEASTS.md has the names of the calendar', () => {
  const md = readFileSync(join(__dirname, '../FEASTS.md'), 'utf8');
  const lost = [...cal.fixedFeasts().flatMap(f => f.names), ...cal.movableFeasts().map(f => f.name)].flatMap(n => [n.bg, n.en, n.cu || n.bg]).filter(s => !md.includes(s));
  assert.deepEqual(lost, []);
  for (const f of cal.fixedFeasts()) assert.ok(!f.names.some(n => n.cu) || md.includes(` | ${f.names.map(n => n.cu || '–').join('; ')} | `), f.date);
});

test('folk names have an English form and stand beside the right feast', () => {
  const wrong = [];
  const check = (where, folk) => { if (folk && (!folk.bg || !folk.en || /[\u0400-\u04FF]/.test(folk.en))) wrong.push(`${where} ${JSON.stringify(folk)}`); };
  for (const f of cal.fixedFeasts()) check(f.date, f.folk);
  for (const f of cal.movableFeasts()) check(f.id, f.folk);
  for (const y of [1950, 2027]) for (const d of cal.year(y).days) for (const o of d.observances) check(d.date, o.folk);
  assert.deepEqual(wrong, []);
  assert.equal(cal.fixedFeasts().filter(f => f.folk).length + cal.movableFeasts().filter(f => f.folk).length, 28);

  const beside = date => cal.day(date).observances.filter(o => o.folk).map(o => `${o.name.en}: ${o.folk.bg}`);
  assert.deepEqual(beside('2027-01-01'), ['St Basil the Great: Василовден']);
  assert.deepEqual(beside('2027-01-05'), ['Eve of Theophany: Водици']);
  assert.deepEqual(beside('2027-12-24'), ['Eve of the Nativity of Christ: Бъдни вечер']);
  assert.deepEqual(beside('2027-05-02'), ['Pascha: the Resurrection of Christ: Великден']);
  assert.deepEqual(beside('1950-05-06'), ['St George the Victorious: Гергьовден']);
  assert.deepEqual(beside('1950-05-19'), []); // 6 May old style: St George is not kept a second time

  const newYear = cal.feasts(2027).filter(f => f.date === '2027-01-01');
  assert.deepEqual(newYear.map(f => [f.name.en, f.rank]), [['Circumcision of the Lord', 'great'], ['St Basil the Great', undefined]]);
});

test('names corrected after checking them against other sources (see NAMES.md)', () => {
  const names = Object.fromEntries(cal.fixedFeasts().map(f => [f.date, f.names.map(n => `${n.bg} = ${n.en}`)]));
  for (const [date, name] of [
    ['01-30', 'Преп. Сергий Къпински = St Sergius of Kapinovo'],
    ['02-06', 'Св. Йоан Пророк = St John the Prophet, of Gaza'],
    ['02-22', 'Намиране честните мощи на св. мъченици в Евгения = Finding of the relics of the Martyrs at the Gate of Eugenius'],
    ['04-21', 'Св. свещеномъченици Януарий и Теодор в Пергия = Hieromartyr Januarius of Benevento and Martyr Theodore of Perga'],
    ['05-30', 'Преп. Исакий Далматски = St Isaac, founder of the Dalmatian Monastery'],
    ['06-05', 'Преп. Петър Корицки = St Peter of Koriša'],
    ['06-22', 'Св. мъченици Галактион и Юлиания = Martyrs Galacteon and Juliana'],
    ['10-26', 'Преп. Димитра Киевска (Доростолска) = St Demetra of Kiev (of Dorostol)'],
    ['10-28', 'Преп. Теофана (царица Теодора Българска) = St Theophana (Tsaritsa Theodora of Bulgaria)'],
    ['11-18', 'Св. мъченици Платон, Роман дякон и Варул отрок = Martyrs Plato, Romanus the Deacon and the child Barulas']
  ]) assert.ok(names[date].includes(name), `${date}: ${name}`);
});

test('days on which the Typikon allows fish but the calendar keeps oil carry a note', () => {
  const noted = d => d.notes.some(n => n.about === 'fasting');
  for (const date of ['2026-01-14', '2026-06-10', '2026-12-02']) { // weekly, Apostles' and Nativity Fasts
    assert.equal(cal.day(date).fasting.level, 'oil', date);
    assert.ok(noted(cal.day(date)), date);
  }
  // Tuesday, Lent, Dormition Fast, Nativity Fast before 22 November and after 19 December, 14 September, a feast with fish, old style
  for (const date of ['2026-01-13', '2026-03-11', '2026-08-05', '2026-11-18', '2026-12-23', '2025-09-14', '2026-05-06', '1960-01-13']) {
    assert.ok(!noted(cal.day(date)), date);
  }
  assert.equal(cal.year(2026).days.filter(noted).length, 70);
});

const DECISIONS = 'https://cherkva.org/calendar/decisions/';
const noteAt = (date, id) => cal.day(date).notes.filter(n => n.url === DECISIONS + '#' + id);
const namesOn = date => cal.day(date).observances.map(o => o.name.en);

test('St Ignatius is kept on Saturday when 20 December is a Sunday', () => {
  const IGNATIUS = 'Hieromartyr Ignatius the God-bearer';
  const ours = [...days.values()].filter(d => d.observances.some(o => o.name.en === IGNATIUS)).map(d => d.date);
  // The calendar of 2009 printed him on the Sunday; those of 2015, 2020 and 2026 on the Saturday, as the Typikon says.
  assert.deepEqual(published.movable.ignatius.filter(d => !ours.includes(d)), ['2009-12-20']);
  assert.deepEqual(ours.filter(d => !published.movable.ignatius.includes(d)), ['2009-12-19']);

  const saturday = cal.day('2026-12-19'), sunday = cal.day('2026-12-20');
  assert.equal(saturday.title.en, IGNATIUS);
  assert.equal(saturday.rank, 'feast');
  assert.deepEqual(namesOn('2026-12-19'), ['Martyr Boniface', 'St Gregory, Bishop of the Himyarites', IGNATIUS]);
  assert.deepEqual(saturday.observances.filter(o => o.folk).map(o => `${o.name.en}: ${o.folk.bg}`), [`${IGNATIUS}: Игнажден`]);
  assert.equal(sunday.rank, 'ordinary');
  assert.ok(sunday.red);
  assert.deepEqual(namesOn('2026-12-20'), ['Sunday before the Nativity of Christ', 'St John of Kronstadt', 'Forefeast of the Nativity of Christ']);
  assert.ok(!sunday.observances.some(o => o.folk));
  assert.equal(noteAt('2026-12-19', 'st-ignatius').length, 1);
  assert.equal(noteAt('2026-12-20', 'st-ignatius').length, 1);

  // Any other weekday, and the old calendar, keep the date.
  assert.equal(cal.day('2027-12-20').title.en, IGNATIUS);
  assert.deepEqual(cal.day('2027-12-20').notes, []);
  assert.equal(cal.day('1955-01-01').title.en, 'Martyr Boniface');
  assert.equal(cal.day('1955-01-02').julianDate, '1954-12-20');
  assert.ok(namesOn('1955-01-02').includes(IGNATIUS));
});

test('the days of Holy Week, Bright Week and Clean Monday come before the saint of the date', () => {
  for (const [date, title] of [
    ['2026-04-06', 'Great Monday: Joseph the All-comely'],
    ['2015-04-06', 'Great Monday: Joseph the All-comely'],
    ['2018-04-06', 'Great Friday: the Passion of the Lord'],
    ['1983-05-06', 'Great Friday: the Passion of the Lord'],
    ['2026-02-23', 'Great Lent begins (Clean Monday)'],
    ['2020-03-02', 'Great Lent begins (Clean Monday)'],
    ['1931-04-07', 'Annunciation'], // 25 March old style, on Great Tuesday
    ['2027-05-06', 'Bright Thursday'],
    ['2016-05-06', 'Bright Friday: the Life-giving Spring'],
    ['2024-05-11', 'Bright Saturday'],
    ['1915-04-07', 'Annunciation'] // 25 March old style, on Bright Wednesday
  ]) assert.equal(cal.day(date).title.en, title, date);
  for (const y of YEARS) {
    const p = Date.parse(cal.pascha(y));
    for (const off of [-48, -6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6]) {
      const d = days.get(new Date(p + off * 864e5).toISOString().slice(0, 10));
      assert.equal(d.observances.find(o => o.name === d.title).type, 'movable', d.date);
    }
  }
  // Every other fast still begins under the name of its saint, and the saints of the day stay in the list.
  assert.equal(cal.day('2026-08-01').title.en, cal.day('2026-08-01').observances.find(o => o.type === 'fixed' && !o.id).name.en);
  assert.ok(namesOn('2026-04-06').includes('Repose of St Methodius, Teacher of the Slavs'));
  assert.equal(cal.day('2026-04-06').rank, 'feast');
  assert.equal(cal.day('2027-05-06').observances[1].name.en, 'St George the Victorious');
  assert.equal(cal.day('2027-05-06').rank, 'great');
});

test('a feast whose service the Typikon moves carries a note on both days', () => {
  const moved = date => { const n = noteAt(date, 'moved-feasts'); assert.equal(n.length, 1, date); return n[0]; };
  assert.equal(moved('2026-04-06').en, 'By the Typikon, the service of this feast (Repose of St Methodius, Teacher of the Slavs) is held on Friday 3 April this year. ' +
    "The Patriarchate's calendar does not always follow this.");
  assert.equal(moved('2026-04-06').bg, 'Според Типика службата на този празник (Успение на св. Методий Славянобългарски) тази година се извършва в петък, 3 април. ' +
    'Календарът на Патриаршията невинаги следва това.');
  assert.equal(moved('2026-04-03').en, 'By the Typikon, the service moved from 6 April (Repose of St Methodius, Teacher of the Slavs) is also held today.');
  assert.equal(moved('2026-04-03').bg, 'Според Типика днес се извършва и службата, преместена от 6 април (Успение на св. Методий Славянобългарски).');
  assert.match(moved('2027-05-02').en, /St Boris.* is held on Monday 3 May this year/);
  assert.match(moved('2027-04-30').bg, /Яков Зеведеев\) тази година се извършва в понеделник, 3 май\./);
  assert.match(moved('2027-05-03').en, /^By the Typikon, the services moved from 25 April \(.*Mark.*\), 30 April \(.*James.*\) and 2 May \(.*Boris.*\) are also held today\.$/);
  assert.match(moved('2027-05-03').bg, /^Според Типика днес се извършват и службите, преместени от 25 април \(.*\), 30 април \(.*\) и 2 май \(.*\)\.$/);
  assert.match(moved('2021-06-20').en, /Naum of Ohrid.* is held on Monday 21 June/);
  assert.match(moved('1983-04-30').bg, /във вторник, 10 май/); // St James gives way to St George
  assert.match(moved('1983-05-06').en, /St George the Victorious\) is held on Monday 9 May/);

  // As many notes as moved services, on the day and on the new day, in every year of the new calendar.
  for (let y = 1969; y <= 2199; y++) {
    for (const d of cal.year(y).days) {
      const here = d.typikon.filter(t => / \(service moved here\)$/.test(t.en) && !/20 December/.test(t.en)).length;
      const notes = d.notes.filter(n => n.url === DECISIONS + '#moved-feasts' && / also held today\.$/.test(n.en));
      assert.equal(notes.length, here ? 1 : 0, d.date);
    }
  }
  // The old calendar has no Typikon rules here, only the general warning for St George.
  assert.deepEqual(cal.year(1950).days.flatMap(d => d.notes.filter(n => n.url)), []);
});

test('every level and period of fasting, day by day in 2027 and 2028', () => {
  const at = date => { const f = cal.day(date).fasting; return `${f.level} ${f.period ? f.period.id : '-'}`; };
  for (const [from, to, expected] of [
    ['2027-01-05', '2027-01-05', 'strict one-day-fast'], ['2027-01-06', '2027-01-06', 'none -'],
    ['2027-01-13', '2027-01-13', 'oil weekly-fast'], ['2027-02-22', '2027-02-27', 'none publican-week'],
    ['2027-03-08', '2027-03-14', 'dairy cheesefare-week'], ['2027-03-15', '2027-03-19', 'strict great-lent'],
    ['2027-03-20', '2027-03-24', 'oil great-lent'], ['2027-03-25', '2027-03-25', 'fish great-lent'],
    ['2027-03-26', '2027-04-24', 'oil great-lent'], ['2027-04-25', '2027-04-25', 'fish great-lent'],
    ['2027-04-26', '2027-04-29', 'strict holy-week'], ['2027-04-30', '2027-04-30', 'abstain holy-week'],
    ['2027-05-01', '2027-05-01', 'strict holy-week'], ['2027-05-02', '2027-05-08', 'none bright-week'],
    ['2027-06-21', '2027-06-26', 'none pentecost-week'], ['2027-06-28', '2027-06-28', 'fish apostles-fast'],
    ['2028-06-14', '2028-06-14', 'oil apostles-fast'], ['2028-06-15', '2028-06-15', 'fish apostles-fast'],
    ['2027-08-01', '2027-08-05', 'oil dormition-fast'], ['2027-08-06', '2027-08-06', 'fish dormition-fast'],
    ['2027-08-07', '2027-08-14', 'oil dormition-fast'], ['2027-08-29', '2027-08-29', 'oil one-day-fast'],
    ['2027-09-14', '2027-09-14', 'strict one-day-fast'], ['2027-11-15', '2027-11-20', 'oil nativity-fast'],
    ['2027-11-21', '2027-11-23', 'fish nativity-fast'], ['2027-11-24', '2027-11-24', 'oil nativity-fast'],
    ['2028-12-06', '2028-12-06', 'fish nativity-fast'], ['2027-12-20', '2027-12-24', 'oil nativity-fast'],
    ['2027-12-25', '2028-01-04', 'none nativity-days'],
    ['1950-04-07', '1950-04-07', 'abstain holy-week'], ['1931-04-07', '1931-04-07', 'oil holy-week'] // the Annunciation, old style
  ]) for (const d of cal.range(from, to)) assert.equal(at(d.date), expected, d.date);
});

test('fasts() lists what begins in the year, in order, and leaves no fasting period out', () => {
  const nativity = y => cal.fasts(y).filter(f => f.id === 'nativity-days').map(f => `${f.start} ${f.end}`);
  assert.deepEqual(nativity(1583), ['1583-01-04 1583-01-14']);
  assert.deepEqual(nativity(1967), ['1967-01-07 1967-01-17']);
  assert.deepEqual(nativity(1968), ['1968-01-07 1968-01-17', '1968-12-25 1969-01-04']);
  assert.deepEqual(nativity(2799), ['2799-12-25 2800-01-04']);
  for (const calendar of ['auto', 'old', 'new']) {
    for (const y of [1583, 1700, 1916, 1967, 1968, 2024, 2027, 2515, 2798]) {
      const fasts = [...(y > cal.MIN_YEAR ? cal.fasts(y - 1, { calendar }) : []), ...cal.fasts(y, { calendar })];
      const own = cal.fasts(y, { calendar }).map(f => f.start);
      assert.deepEqual(own, own.slice().sort());
      assert.ok(own.every(s => s.startsWith(`${y}-`)), `${calendar} ${y}`);
      const missing = cal.year(y, { calendar }).days.filter(d => d.fasting.period && !['weekly-fast', 'one-day-fast'].includes(d.fasting.period.id) &&
        !fasts.some(f => f.start <= d.date && d.date <= f.end)).map(d => d.date);
      // The first supported year begins inside a fast of the year before it.
      assert.deepEqual(missing.filter(d => d > '1583-01-04'), [], `${calendar} ${y}`);
    }
  }
});

test('a rank belongs to its saint: 26 February has a star only since St Seraphim is there', () => {
  for (const date of ['1968-03-10', '1983-02-26', '2016-02-26']) {
    const d = cal.day(date);
    assert.equal(d.observances.find(o => o.name.en === 'St Porphyrius, Bishop of Gaza').rank, undefined, date);
    assert.equal(d.rank, 'ordinary', date);
  }
  assert.equal(cal.day('2024-02-26').rank, 'feast');
  assert.equal(cal.day('2024-02-26').title.en, 'St Seraphim of Sofia the Wonderworker');
});

test('the Sundays of the Fathers and after Theophany are named every year', () => {
  for (let y = cal.MIN_YEAR; y <= cal.MAX_YEAR; y++) {
    for (const calendar of ['old', 'new']) {
      for (const d of [...cal.range(`${y}-01-07`, `${y}-02-02`, { calendar }), ...cal.range(`${y}-07-13`, `${y}-08-08`, { calendar }), ...cal.range(`${y}-10-11`, `${y}-11-06`, { calendar })]) {
        const md = (calendar === 'old' ? d.julianDate : d.date).slice(5), en = d.weekday.index ? '' : d.observances[0].name.en;
        if (!en) continue;
        assert.equal(/Sunday after Theophany/.test(en), md >= '01-07' && md <= '01-13', `${calendar} ${d.date}`);
        assert.equal(/Fathers of the Six/.test(en), md >= '07-13' && md <= '07-19', `${calendar} ${d.date}`);
        assert.equal(/Fathers of the Seventh/.test(en), md >= '10-11' && md <= '10-17', `${calendar} ${d.date}`);
      }
    }
  }
  assert.equal(cal.day('2515-07-14').title.bg, '2 Неделя след Петдесетница – на Всички български светии и на св. Отци от шестте вселенски събора');
  assert.equal(cal.day('1915-01-24').title.en, 'Sunday of the Publican and the Pharisee. Sunday after Theophany');
  assert.ok(cal.feasts(2024).some(f => f.date === '2024-01-28'));
});

test('Sts Methodius and Cyril in Holy Week or on Pascha carry a note', () => {
  const noted = date => cal.day(date).notes.some(n => /^The feast of Sts Methodius and Cyril/.test(n.en));
  for (const date of ['2515-05-11', '2583-05-11', '2610-05-11', '2705-05-11', '2724-05-11']) assert.ok(noted(date), date);
  for (const date of ['2027-05-11', '2024-05-11']) assert.ok(!noted(date), date);
});

test('national days before 1916 are on the old civil dates', () => {
  const on = (y, en) => cal.year(y).days.filter(d => d.observances.some(o => o.type === 'civil' && o.name.en.startsWith(en))).map(d => d.date);
  assert.deepEqual([1896, 1905, 1916, 1917].flatMap(y => on(y, 'Liberation')), ['1896-03-02', '1905-03-04', '1916-03-03', '1917-03-03']);
  assert.deepEqual([1885, 1905, 1916, 1917].flatMap(y => on(y, 'Day of the Bulgarian')), ['1885-05-23', '1905-05-24', '1916-05-24', '1917-05-24']);
});

test('the rule tables say where each folk name, note and start year belongs', () => {
  const at = md => cal.fixedFeasts().find(f => f.date === md);
  assert.deepEqual(at('01-01').names.map(n => !!n.folk), [false, true, false, false]);
  assert.equal(at('01-05').note.folk.bg, 'Водици');
  assert.equal(at('12-24').note.folk.bg, 'Бъдни вечер');
  assert.deepEqual(at('02-09').note, { type: 'leavetaking', bg: 'Отдание на Сретение', en: 'Leave-taking of the Meeting', cu: 'Ѿдае́тсѧ пра́здникъ срѣ́тенїѧ' });
  for (const f of cal.fixedFeasts()) assert.equal([...f.names, f.note || {}].filter(n => n.folk).length, f.folk ? 1 : 0, f.date);
  const rules = cal.movableFeasts().map(f => f.id);
  for (const y of [2024, 2027]) for (const f of cal.feasts(y)) if (f.movable && f.id && !/^(memorial-archangels|before|after|forefathers|lepers|jericho|zacchaeus|lawyer|talents|canaanite|pentecost14)/.test(f.id)) assert.ok(rules.includes(f.id), f.id);
  assert.ok(rules.includes('eve-apostles'));
  assert.throws(() => { cal.fastingLevels[0].name.bg = ''; }, TypeError);
});

test('dates and calendars of a wrong type are refused', () => {
  for (const bad of [['2027-05-02'], 20270502, null]) assert.throws(() => cal.day(bad), TypeError);
  for (const calendar of ['', null, false]) assert.throws(() => cal.day('2027-01-01', { calendar }), TypeError);
  assert.equal(cal.day('2027-01-01', { calendar: undefined }).calendar, 'new');
});

test('iCalendar output in English, with notes and escaped characters', () => {
  const plain = cal.toICS([cal.day('1983-05-06')], { lang: 'en' }).replace(/\r\n /g, '');
  assert.ok(plain.includes('SUMMARY:Great Friday: the Passion of the Lord'));
  assert.ok(plain.includes('St George the Victorious) is held on Monday 9 May'));
  assert.ok(plain.includes('https://cherkva.org/calendar/decisions/#moved-feasts'));
  assert.ok(plain.includes("St George the Victorious (Gergyovden\\, St George's Day)\\n"));
  assert.ok(plain.includes('Complete abstention from food (Holy Week)'));
  const odd = { ...cal.day('2027-05-02'), title: { bg: 'a;b\\c,d', en: 'a;b\\c,d' } };
  assert.ok(cal.toICS([odd]).includes('SUMMARY:a\\;b\\\\c\\,d\r\n'));
});

test('the command line tool', () => {
  const cli = (...args) => spawnSync(process.execPath, [join(__dirname, '../cli.js'), ...args], { encoding: 'utf8' });
  assert.match(cli('2027', '--lang', 'en').stdout, /^Pascha: 2 May 2027\n/);
  assert.equal(JSON.parse(cli('2027-05-02', '--json').stdout).title.en, 'Pascha: the Resurrection of Christ');
  assert.match(cli('2027-05', '--ics').stdout, /^BEGIN:VCALENDAR\r\n/);
  const rules = cli('feasts', '--lang=en').stdout;
  assert.ok(rules.includes("St Basil the Great (Vasilovden, St Basil's Day); St Emmelia"));
  assert.ok(rules.includes('Eve of the Nativity of Christ (Badni Vecher, Christmas Eve)'));
  assert.ok(rules.includes('Synaxis of the Martyrs of Dorostol [2017+]'));
  for (const bad of [['2027', '--json=false'], ['--help=no'], ['2027', '--lang', 'de'], ['2027', '--calendar='], ['1 May']]) {
    const r = cli(...bad);
    assert.equal(r.status, 2, bad.join(' '));
    assert.equal(r.stdout, '');
  }
});

test('import works with a default and with every name', () => {
  const url = JSON.stringify(pathToFileURL(join(__dirname, '../bg-orthodox-calendar.js')).href);
  const names = Object.keys(cal);
  const code = `import cal, { ${names.join(', ')} } from ${url}; console.log([${names.join(', ')}].every((v, i) => v === cal[${JSON.stringify(names)}[i]]));`;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8' });
  assert.equal(r.stdout, 'true\n', r.stderr);
});
