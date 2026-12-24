# Bulgarian Orthodox calendar

Church calendar and fasts of the Bulgarian Orthodox Church for any year from 1583 to 2799.
The whole calendar is one file with no dependencies, `bg-orthodox-calendar.js`. It needs no network.

## Command line

Needs Node.js 18 or later.

```bash
node cli.js                          # today
node cli.js 2027-05-02               # one day
node cli.js 2027-03-15 2027-05-02    # a range; also 2027-03, 2027-03..2027-05, 2027..2030
node cli.js 2027                     # a year: Pascha, fasts, great and movable feasts
node cli.js 2027 --days              # a year, day by day
node cli.js feasts                   # all fixed and movable feasts
```

Add `--lang en` for English, `--json` for other programs, `--ics` for a file that phone and desktop calendars import.

## In an app

```js
const cal = require('./bg-orthodox-calendar.js');   // or: import cal from './bg-orthodox-calendar.js'

cal.pascha(2027);                           // '2027-05-02'
cal.day('2027-03-25').fasting.level;        // 'fish'
cal.day('2027-12-06').observances[0].folk;  // { bg: 'Никулден', en: "Nikulden, St Nicholas' Day" }
cal.day('2023-05-21').typikon[0];           // { bg: 'Типик, 21 май, т. 2', en: 'Typikon, 21 May, case 2',
                                            //   url: 'https://cherkva.org/typikon/may/21/#2' }
cal.range('2027-03-15', '2027-05-02');      // one object per day
cal.year(2027).feasts;                      // great and movable feasts with dates
```

| Where | How |
| --- | --- |
| Web page | `<script src="bg-orthodox-calendar.js"></script>`, then `BgOrthodoxCalendar.day(...)`. `index.html` is a complete example and opens from disk. |
| Electron, Tauri, React Native, Expo, Capacitor | Import the file like any other module. |
| Native iOS | Load the file into a `JSContext` (JavaScriptCore) and call `BgOrthodoxCalendar`. |
| Native Android, Flutter | Load it in a WebView or a JavaScript engine, or ship the output of `--json`. |

`index.d.ts` describes every field.

## Fasting rules

Levels, from lightest to strictest: `none`, `dairy` (no meat), `fish`, `oil`, `strict`, `abstain`.

| When | Rule |
| --- | --- |
| Wednesday and Friday | oil; fish on a great feast |
| Great Lent | strict in the first week (Monday–Friday), then oil; fish on the Annunciation and Palm Sunday |
| Holy Week | strict; Great Friday no food |
| Apostles' Fast (Monday after All Saints – 28 June) | fish; oil on Wednesday and Friday. No fast when Pascha is late, as in 2013 and 2024 |
| Dormition Fast (1–14 August) | oil; fish on 6 August |
| Nativity Fast (15 November – 24 December) | oil until 21 November and from 20 December; between them fish, but oil on Wednesday and Friday. Fish on 21 November and 6 December whatever the weekday |
| 5 January, 29 August, 14 September | strict; oil on Saturday and Sunday |
| Cheesefare Week | no meat |
| No fast, even on Wednesday and Friday | 25 December – 4 January, 6 January, week of the Publican and Pharisee, Bright Week, week after Pentecost |

## The Typikon

Each new style day names the places in the Typikon (*Типик или църковен устав*, 2nd ed., Sofia 1980) that hold for it in that year, with links to <https://cherkva.org/typikon/>.
On 21 May 2023, the Sunday of the Blind Man, that is case 2 for 21 May and the page of that Sunday.

- When the Typikon moves a service to another day, both days name it. So 3 May 2027, Bright Monday, also has the services of St Mark, St James and St Boris.
- St George is kept on 6 May, but the Typikon has him under 23 April, so 6 May links there. The case is chosen by how far 6 May is from Pascha.
- A day the Typikon says nothing particular about links to the general rule for such a day.
- Where the choice is the parish's, such as its patronal feast, the link goes to the ordinary case.
- `test/typikon-addresses.txt` is a copy of the site's address list without the numbered paragraphs. The tests check every link of 1969–2199 against it, and that every numbered case is reached in some year.

## What it was checked against

`npm test` compares the result with facts taken from all 18 calendars on <https://bg-patriarshia.bg/calendar> (2009–2026, 6,574 days):
every printed fasting mark (377), every recognised Sunday title (902), the red weekdays, and the dates of the movable feasts, memorial days and fasts.
Saints' names come from the 2022–2026 calendars; earlier calendars sometimes choose or order the day's saints differently.
The Patriarchate publishes them in Bulgarian only. The English names are a translation made for this project, using the usual English Orthodox forms.
Folk names are given in English as the Bulgarian name in Latin letters and its meaning.
[NAMES.md](NAMES.md) lists every name whose identity, spelling or translation is in doubt.

Known limits:

- The Patriarchate prints "fast", "strict fast", "fish" and "no fast" on particular days, but not whether oil is allowed on ordinary fast days. That detail comes from a summary of the Bulgarian Typikon and from the Sofia Metropolis.
- The Typikon ([Appendix 13, г](https://cherkva.org/typikon/appendix/13/#g)) allows fish on ordinary Wednesdays and Fridays, including those in the Apostles' Fast and from 22 November to 19 December. The calendar keeps oil, because the Patriarchate's calendars mark fish on Wednesdays and Fridays almost only on feasts. From 1969 each of these days carries a note about it.
- Two fish days (17 January 2014, 30 November 2022) and the Sunday order of early 2025 were printed once against the usual practice. They are stored as exceptions for those dates only.
- Fixed feasts are old style before 20 December 1968, when the Bulgarian Church changed its calendar. For early years the dates are right, but the list of saints is today's.
- When St George (6 May) falls on Pascha or the two days before it, as in 1983, the service may be moved. No published calendar covers that case, so the day carries a note.
- Input dates are always Gregorian. Bulgaria's own civil calendar was Julian until 1916; each day also shows its old-style date.

## Sources

- Calendars: <https://bg-patriarshia.bg/calendar>. Nativity and Dormition fasts: <https://bg-patriarshia.bg/birth-post>, <https://bg-patriarshia.bg/mary-post>
- Degrees of fasting: <https://www.pravoslavieto.com/docs/post/postite_v_BPC.htm>
- 1968 calendar change: <https://bulgarian-orthodox-church.org/BOOCC-intro-en.html>

## License

[MIT](LICENSE)
