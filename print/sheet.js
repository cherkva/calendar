/*!
 * The printed fasting calendar: one A4 sheet for one year, as HTML for print/index.html.
 * Everything on it comes from bg-orthodox-calendar.js; nothing here decides a date or a fast.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.fastingSheet = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const T = {
    bg: {
      months: ['януари', 'февруари', 'март', 'април', 'май', 'юни', 'юли', 'август', 'септември', 'октомври', 'ноември', 'декември'],
      wd: ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'нд'], title: 'Православен постен календар', pascha: 'Великден',
      great: 'Велик празник', memorial: 'Задушница', fasts: 'Пости', free: 'Не се пости и в сряда и петък', and: ' и ',
      fish: 'В обикновените сряди и петъци Типикът (с. 512) разрешава и риба. Тук са отбелязани с олио, което е по-строгата днешна практика.',
      priest: 'При болест или друга лична причина се посъветвайте със свещеник. Календарът е неофициален.'
    },
    en: {
      months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
      wd: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'], title: 'Orthodox fasting calendar', pascha: 'Pascha',
      great: 'Great feast', memorial: 'Memorial Saturday', fasts: 'Fasts', free: 'No fast, even on Wednesday and Friday', and: ' and ',
      fish: 'On ordinary Wednesdays and Fridays the Typikon (p. 512) also allows fish. They are marked here with oil, the stricter practice of today.',
      priest: 'In illness or for another personal reason, ask your priest. This calendar is unofficial.'
    }
  };

  // The signs of the month in index.html: cheese, fish, a drop, a leaf, an empty plate. test/print.test.js keeps the two the same.
  const SIGNS = {
    dairy: 'M1 8.5 12 2.5q3 1.8 3 6zM1 10h14v4h-3.2a1.8 1.8 0 0 0-3.6 0H1z',
    fish: 'M.5 8Q5.5 1.5 11 6.7L15.5 3.5V12.5L11 9.3Q5.5 14.5 .5 8z',
    oil: 'M8 .8Q13 7 13 10.2A5 5 0 0 1 3 10.2Q3 7 8 .8z',
    strict: 'M2 15 1 14 3 11.8Q1.5 2 15 1 14.5 14.5 4.2 13z',
    abstain: 'M8 1a7 7 0 1 0 .01 0zM8 3a5 5 0 0 1 2.9.9l-7 7A5 5 0 0 1 8 3zm0 10a5 5 0 0 1-2.9-.9l7-7A5 5 0 0 1 8 13z'
  };
  const sign = l => (SIGNS[l] ? `<svg viewBox="0 0 16 16" aria-hidden="true"><path fill-rule="evenodd" d="${SIGNS[l]}"/></svg>` : '');
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const isMemorial = o => /^memorial-/.test(o.id || '');

  /** The feasts on the sheet: the great ones, the memorial Saturdays, the start of Lent, and movable days with a folk name. */
  function feasts(year) {
    const out = [];
    for (const f of year.feasts) {
      if (!(f.rank === 'great' || f.folk || isMemorial(f) || f.id === 'lent-begins')) continue;
      // Bright Monday and Tuesday join Pascha in one line, unless they are in the next month.
      const pascha = f.id === 'bright-monday' || f.id === 'bright-tuesday' ? out.find(o => o.id === 'pascha' && o.date.slice(0, 7) === f.date.slice(0, 7)) : null;
      if (pascha) pascha.to = f.date;
      // "6 Неделя на Великия пост – Вход Господен в Йерусалим": the number of the Sunday is left out.
      else out.push({ id: f.id, date: f.date, to: f.date, great: f.rank === 'great', folk: f.folk, name: { bg: f.name.bg.replace(/^\d+ Неделя [^–]*– /, ''), en: f.name.en } });
    }
    return out;
  }

  function sheet(cal, yearNumber, lang) {
    const t = T[lang], y = cal.year(yearNumber), list = feasts(y), L = n => esc(n[lang]);
    const folk = n => (lang === 'en' ? esc(n.en.split(',')[0]) : esc(n.bg)); // "Vasilovden, St Basil's Day": the meaning is left out
    const date = iso => `${+iso.slice(8)} ${t.months[+iso.slice(5, 7) - 1]}${+iso.slice(0, 4) === y.year ? '' : ' ' + iso.slice(0, 4)}`;
    const span = f => (f.start === f.end ? date(f.start) : f.start.slice(0, 7) === f.end.slice(0, 7) ? `${+f.start.slice(8)}–${date(f.end)}` : `${date(f.start)} – ${date(f.end)}`);

    const cell = d => {
      const lv = d.fasting.level, memorial = d.observances.some(isMemorial);
      const cls = [lv, d.red && 'red', d.rank === 'great' && 'great', memorial && 'memorial'].filter(Boolean).join(' ');
      const said = [lv !== 'none' && d.fasting.name[lang], d.rank === 'great' && t.great, memorial && t.memorial].filter(Boolean).join('; ');
      return `<td class="${cls}" data-date="${d.date}"><b>${+d.date.slice(8)}</b>${sign(lv)}${said ? `<span class="vh"> ${esc(said)}</span>` : ''}</td>`;
    };

    const month = m => {
      const days = y.days.filter(d => +d.date.slice(5, 7) === m + 1), before = (days[0].weekday.index + 6) % 7;
      const cells = [...Array(before).fill('<td></td>'), ...days.map(cell)];
      while (cells.length % 7) cells.push('<td></td>');
      const weeks = Array.from({ length: cells.length / 7 }, (_, i) => `<tr>${cells.slice(i * 7, i * 7 + 7).join('')}</tr>`);
      const names = list.filter(f => +f.date.slice(5, 7) === m + 1).map(f =>
        `<li${f.great ? ' class="great"' : ''} data-date="${f.date}"><b>${+f.date.slice(8)}${f.to === f.date ? '' : `–${+f.to.slice(8)}`}</b><span>${L(f.name)}${f.folk ? ` (${folk(f.folk)})` : ''}</span></li>`);
      return `<section class="month"><h2>${t.months[m]}</h2><table><thead><tr>${t.wd.map((w, i) => `<th scope="col"${i === 6 ? ' class="red"' : ''}>${w}</th>`).join('')}</tr></thead><tbody>${weeks.join('')}</tbody></table>` +
        `${names.length ? `<ul role="list">${names.join('')}</ul>` : ''}</section>`;
    };

    const key = cal.fastingLevels.map(l => `<li><i class="${l.id}"><b>1</b>${sign(l.id)}</i>${L(l.name)}</li>`).join('') +
      `<li><i class="red great"><b>1</b></i>${t.great}</li><li><i class="memorial"><b>1</b></i>${t.memorial}</li>`;
    // The names of the fast-free weeks end in "– не се пости", which the line already says. Cheesefare Week is in the key: no meat.
    const period = f => `<span>${esc(f.name[lang].replace(/ – не се пости$|, fast-free$/, ''))} <b>${span(f)}</b></span>`;
    const line = (title, all) => `<p><strong>${title}:</strong> ${all.map(period).join('; ')}.</p>`;
    const typikonFish = y.days.some(d => d.notes.some(n => /appendix\/13\/#g$/.test(n.url || '')));

    return `<article class="sheet" lang="${lang}">
<header><p class="year" aria-hidden="true">${y.year}</p><div><h1>${t.title}<span class="vh"> ${y.year}</span></h1><p class="pascha">${t.pascha}: ${date(y.pascha)}</p></div>
<div class="periods">${line(t.fasts, y.fasts.filter(f => f.isFast))}${line(t.free, y.fasts.filter(f => !f.isFast && f.id !== 'cheesefare-week'))}</div></header>
<ul class="key" role="list">${key}</ul>
<div class="months">${t.months.map((_, m) => month(m)).join('\n')}</div>
<footer><p>${typikonFish ? `${t.fish} ` : ''}${t.priest}</p><p class="site">cherkva.org/calendar</p></footer>
</article>`;
  }

  return { sheet, feasts, SIGNS, title: (year, lang) => `${T[lang].title} ${year}` };
});
