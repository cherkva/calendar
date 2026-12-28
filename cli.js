#!/usr/bin/env node
'use strict';
const cal = require('./bg-orthodox-calendar.js');

const HELP = `Bulgarian Orthodox church calendar and fasts, ${cal.MIN_YEAR}-${cal.MAX_YEAR}

Usage:
  node cli.js                          today
  node cli.js 2027-05-02               one day
  node cli.js 2027-03                  one month
  node cli.js 2027-03-15 2027-05-02    a range (also 2027-03..2027-05, or 2027..2030)
  node cli.js 2027                     one year: Pascha, fasts, great and movable feasts
  node cli.js 2027 --days              one year, day by day
  node cli.js feasts                   every fixed and movable feast, as rules

Options:
  --lang en          English
  --json             JSON, for use from other programs
  --ics              iCalendar file, for phone and desktop calendars
  --calendar MODE    fixed feasts: auto (default: old style before 20 Dec 1968), new, old
  --help             this text
`;

const MONTHS = {
  bg: ['януари', 'февруари', 'март', 'април', 'май', 'юни', 'юли', 'август', 'септември', 'октомври', 'ноември', 'декември'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
};
const SHORT_DAY = { bg: ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] };
const SHORT_FAST = {
  bg: { none: '', dairy: 'без месо', fish: 'пост, риба', oil: 'пост', strict: 'строг пост', abstain: 'въздържание' },
  en: { none: '', dairy: 'no meat', fish: 'fast, fish', oil: 'fast', strict: 'strict fast', abstain: 'no food' }
};
const WORDS = {
  bg: { oldStyle: 'стар стил', pascha: 'Великден', fasts: 'Пости и седмици без пост', feasts: 'Велики и подвижни празници', days: ['ден', 'дни'],
    fixed: 'Неподвижни празници', movable: 'Подвижни празници (дни от Великден)', key: '† велик празник   * празник' },
  en: { oldStyle: 'old style', pascha: 'Pascha', fasts: 'Fasts and fast-free weeks', feasts: 'Great and movable feasts', days: ['day', 'days'],
    fixed: 'Fixed feasts', movable: 'Movable feasts (days from Pascha)', key: '† great feast   * feast' }
};

function parseArgs(argv) {
  const o = { lang: 'bg', calendar: 'auto', words: [] };
  for (let i = 0; i < argv.length; i++) {
    const [flag, inline] = argv[i].split(/=(.*)/s);
    const value = () => {
      const v = inline !== undefined ? inline : argv[++i];
      if (v === undefined) throw new TypeError(`${flag} needs a value`);
      return v;
    };
    if (inline !== undefined && flag !== '--lang' && flag !== '--calendar' && flag[0] === '-') throw new TypeError(`${flag} takes no value`);
    if (flag === '--lang') o.lang = value();
    else if (flag === '--calendar') o.calendar = value();
    else if (flag === '--json' || flag === '--ics' || flag === '--days') o[flag.slice(2)] = true;
    else if (flag === '--help' || flag === '-h') o.help = true;
    else if (flag[0] === '-') throw new TypeError(`Unknown option ${flag}`);
    else o.words.push(...argv[i].split('..'));
  }
  if (!MONTHS[o.lang]) throw new TypeError(`--lang must be bg or en, got ${o.lang}`);
  if (o.json && o.ics) throw new TypeError('Choose either --json or --ics');
  return o;
}

function run(argv) {
  const o = parseArgs(argv), L = o.lang, W = WORDS[L], opts = { calendar: o.calendar };
  const say = n => n[L] || n.bg;
  const json = v => JSON.stringify(v, null, 2) + '\n';
  const mark = r => (r === 'great' ? '†' : r === 'feast' ? '*' : ' ');
  const folk = x => (x.folk ? ` (${say(x.folk)})` : '');
  const since = x => (x.since ? ` [${x.since}+]` : '');
  const longDate = iso => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[L][m - 1]} ${y}`; };
  const shortDay = d => SHORT_DAY[L][d.weekday.index];

  const dayText = d => [
    `${d.weekday[L]}, ${longDate(d.date)} (${longDate(d.julianDate)}, ${W.oldStyle})`,
    ...d.observances.map(x => `  ${mark(x.rank)} ${say(x.name)}${folk(x)}${x.name.cu ? `\n    ${x.name.cu}` : ''}`),
    `  ${say(d.fasting.name)}${d.fasting.period ? ` – ${say(d.fasting.period.name)}` : ''}`,
    ...d.notes.map(n => `  ! ${say(n)}${n.url ? ` ${n.url}` : ''}`),
    ...d.typikon.concat(d.epistle).map(t => `  ${say(t)}: ${t.url}`)
  ].join('\n') + '\n';

  const rangeText = days => days.map(d => {
    const names = d.observances.map(x => (x.rank ? mark(x.rank) : '') + say(x.name) + folk(x)).join('; ');
    return `${d.date} ${shortDay(d).padEnd(3)} ${SHORT_FAST[L][d.fasting.level].padEnd(11)} ${names}`;
  }).join('\n') + '\n';

  const yearText = y => [
    `${W.pascha}: ${longDate(y.pascha)}`, '', W.fasts,
    ...y.fasts.map(f => `  ${f.start} – ${f.end}  ${String(f.days).padStart(2)} ${W.days[f.days === 1 ? 0 : 1].padEnd(4)}  ${say(f.name)}`),
    '', `${W.feasts}   ${W.key}`,
    ...y.feasts.map(f => `  ${f.date} ${shortDay(f).padEnd(3)} ${mark(f.rank)} ${say(f.name)}${folk(f)}`)
  ].join('\n') + '\n';

  const rulesText = () => [
    `${W.fixed}   ${W.key}`,
    ...cal.fixedFeasts().map(f => `  ${f.date} ${mark(f.rank)} ${[...f.names, ...(f.note ? [f.note] : [])].map(n => say(n) + since(n) + folk(n)).join('; ')}`),
    '', W.movable,
    ...cal.movableFeasts().map(f => `  ${(f.daysFromPascha > 0 ? '+' : '') + f.daysFromPascha}`.padEnd(7) + `${mark(f.rank)} ${say(f.name)}${since(f)}${folk(f)}`)
  ].join('\n') + '\n';

  const show = days => (o.json ? json(days.length === 1 && single ? days[0] : days) : o.ics ? cal.toICS(days, { lang: L }) : days.length === 1 && single ? dayText(days[0]) : rangeText(days));
  let single = false;

  if (o.help) return HELP;
  const [a, b, extra] = o.words;
  if (extra !== undefined) throw new TypeError('Give one year, month or day, or the first and last of a range');
  if (a === 'feasts' && b === undefined) {
    if (o.ics) throw new TypeError('--ics needs a year, a day or a range');
    return o.json ? json({ fixed: cal.fixedFeasts(), movable: cal.movableFeasts() }) : rulesText();
  }
  if (b === undefined && /^\d{4}$/.test(a) && !o.ics && !o.days) {
    const y = cal.year(a, opts);
    return o.json ? json(y) : yearText(y);
  }
  single = b === undefined && (a === undefined || a.length === 10);
  return a === undefined ? show([cal.day(new Date(), opts)]) : show(cal.range(bounds(a)[0], bounds(b === undefined ? a : b)[1], opts));
}

// First and last day of a year (2027), a month (2027-03) or a day (2027-03-15).
function bounds(word) {
  if (/^\d{4}$/.test(word)) return [`${word}-01-01`, `${word}-12-31`];
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(word);
  if (m) return [`${word}-01`, `${word}-${new Date(Date.UTC(+m[1], +m[2], 0)).getUTCDate()}`];
  if (/^\d{4}-\d{2}-\d{2}$/.test(word)) return [word, word];
  throw new TypeError(`Not a year (2027), month (2027-03) or day (2027-03-15): ${word}`);
}

process.stdout.on('error', e => { if (e.code === 'EPIPE') process.exit(0); throw e; });
try {
  process.stdout.write(run(process.argv.slice(2)));
} catch (e) {
  if (!(e instanceof TypeError || e instanceof RangeError)) throw e;
  process.stderr.write(`${e.message}\nRun with --help for usage.\n`);
  process.exitCode = 2;
}
