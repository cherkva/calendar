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

## On paper

<https://cherkva.org/calendar/print/> is a fasting calendar for a whole year on one A4 sheet, for any year, in Bulgarian or English.
Every day is marked with its fasting rule, and the major feasts stand beside their month. `?year=2027&lang=en` opens a given year.

- The feasts listed are the great feasts, the three memorial Saturdays, the beginning of Great Lent, and the days with a folk name that `year().feasts` has, such as Todorovden.
- A fast has the same sign and the same colour as in the calendar, so the sheet also works in black and white. A line under the number is a great feast, a frame is a memorial Saturday.
- `print/sheet.js` builds the sheet from the calendar and decides nothing itself. `test/print.test.js` compares every day of it with the calendar.
- After a change to the layout or to the names of feasts, check that the sheet still fits: the page cuts off what goes below its edge. The fullest years are 2268 and 2610 in Bulgarian and 2007 and 2610 in English.

## Sharing

Facebook, Viber and the like show a picture, a title and a text beside a link. They read these from the `og:` tags of a page and do not run its script, so the tags are in the HTML.

- The pictures are in `social/`. Those of the calendar and of the printed sheet show a year. Each autumn run `node social/make.js 2028` with the new year: it draws them from the pages themselves and puts them in the tags. Keep the old ones, because older posts still show them.
- `node social/make.js sites` draws the pictures of cherkva.org, the Typikon, the Epistle book and cherkva.dev into their own repositories, if they are beside this one. Their pages name the picture, so change the name there by hand.
- The pictures are 2400 by 1260 pixels, twice what Facebook asks for at least, so that they are sharp on phones. They stay under 600 KB, because WhatsApp shows no larger ones. After a change to their design raise `VERSION` in `social/make.js`: it gives them new names, and Facebook keeps the old picture under an old name.
- `?day=2027-05-02` opens the calendar on a day. The "Share" button uses it instead of `#2027-05-02`, which Facebook does not see.
- `404.html` is what GitHub Pages shows for a wrong address under `/calendar/`, at any depth, so its links begin with `/`.
- `en/` and `print/en/` are the addresses to share in English. They have English tags and go on to the page itself.
- `share.js` is the "Share" button. cherkva.org uses it too. It loads nothing from Facebook or Viber.

The icons are drawn for these pages, in the `.i-` lines of their styles, except the Facebook and Viber marks, which are from [Simple Icons](https://simpleicons.org) (CC0).
After a change, [Facebook's Sharing Debugger](https://developers.facebook.com/tools/debug/) shows what it sees and makes it read the page again.

## In an app

```js
const cal = require('./bg-orthodox-calendar.js');   // or: import cal from …, or import { day } from …

cal.pascha(2027);                           // '2027-05-02'
cal.day('2027-03-25').fasting.level;        // 'fish'
cal.day('2027-12-06').observances[0].folk;  // { bg: 'Никулден', en: "Nikulden, St Nicholas' Day" }
cal.day('2027-12-04').title.cu;             // 'Ст҃ы́ѧ великомч҃нцы варва́ры', where the service books have a name
cal.day('2023-05-21').typikon[0];           // { bg: 'Типик, 21 май, т. 2', en: 'Typikon, 21 May, case 2',
                                            //   url: 'https://cherkva.org/typikon/may/21/#2' }
cal.day('2023-05-21').epistle[0];           // { bg: 'Апостол, Неделя на слепия: Деян. 16, 16–34', en: 'Epistle, Sunday of the Blind Man: Acts 16:16–34',
                                            //   url: 'https://cherkva.org/epistle/pentecostarion/blind-man/' }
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
| Holy Week | strict; Great Friday no food. Oil when the Annunciation (old style) falls here, except on Great Friday |
| Apostles' Fast (Monday after All Saints – 28 June) | fish; oil on Wednesday and Friday. No fast when Pascha is late, as in 2013 and 2024 |
| Dormition Fast (1–14 August) | oil; fish on 6 August |
| Nativity Fast (15 November – 24 December) | oil until 21 November and from 20 December; between them fish, but oil on Wednesday and Friday. Fish on 21 November and 6 December whatever the weekday |
| 5 January, 29 August, 14 September | strict; oil on Saturday and Sunday |
| Cheesefare Week | no meat |
| No fast, even on Wednesday and Friday | 25 December – 4 January, 6 January, week of the Publican and Pharisee, Bright Week, week after Pentecost |

## The Typikon

Each new style day names the places in the Typikon (*Типик или църковен устав*, 2nd ed., Sofia 1980) that hold for it in that year, with links to <https://cherkva.org/typikon/>.
On 21 May 2023, the Sunday of the Blind Man, that is case 2 for 21 May and the page of that Sunday.

- When the Typikon moves a service to another day, both days name it and carry a note. So 3 May 2027, Bright Monday, also has the services of St Mark, St James and St Boris. The saints themselves stay on their usual dates, because the Patriarchate does not always choose the Typikon's day.
- St Ignatius (20 December) is the one feast that the calendar itself moves: to Saturday 19 December when the 20th is a Sunday.
- St George is kept on 6 May, but the Typikon has him under 23 April, so 6 May links there. The case is chosen by how far 6 May is from Pascha.
- A day the Typikon says nothing particular about links to the general rule for such a day.
- Where the choice is the parish's, such as its patronal feast, the link goes to the ordinary case.
- `test/typikon-addresses.txt` is a copy of the site's address list without the numbered paragraphs. The tests check every link of 1969–2199 against it, and that every numbered case is reached in some year.

## The Epistle readings

Each new style day also names its readings in the Epistle book (*Апостол*, Holy Synod, Sofia 1926), with links to <https://cherkva.org/epistle/>.
The Typikon and the Patriarchate's calendars refer to the pages of the same book.

- On a Sunday the reading of the Sunday comes first and the saint's after it, as the Patriarchate prints them. From Lazarus Saturday to the day after Pentecost it is the same on weekdays. On other days the saint's comes first.
- Weeks after Pentecost are counted from Pascha, also into the next year. The Sundays between the one after Theophany and that of the Publican follow [Appendix 1](https://cherkva.org/typikon/appendix/1/) of the Typikon.
- When the Typikon moves a service, its reading moves too.
- A day has no reading when it has no Liturgy, as on most weekdays of Great Lent, and in years with a late Pascha on ordinary weekdays after the 33rd week, for which we know no rule.
- A few readings are not in the book under that day: the Typikon or the Patriarchate's calendars name them. They are listed as `EPISTLE_ALSO` in the code, each with its source.
- `test/epistle-addresses.txt` is a copy of the site's readings with their printed pages. The tests check every link of 1969–2199 against it, and the readings of 2009–2026 against the page numbers the Patriarchate printed.
- English Bible places are given the way English Bibles number the verses.

## Decisions

Where the Typikon and the Patriarchate's calendars disagree or are silent, this calendar has to choose.
Every such case, with what each source says, what this calendar shows and why, is on a public page in Bulgarian and English:
<https://cherkva.org/calendar/decisions/>. [DECISIONS.md](DECISIONS.md) has the same text in English.

A new decision goes into both files, `decisions/index.html` and `DECISIONS.md`. Keep the ids: notes in the calendar and other pages link to them.
The tests compare the two files, the two languages of the page, and its table of moved feasts with the calendar's own result.

## What it was checked against

`npm test` compares the result with facts taken from all 18 calendars on <https://bg-patriarshia.bg/calendar> (2009–2026, 6,574 days):
every printed fasting mark (377), every recognised Sunday title (902), the red weekdays, and the dates of the movable feasts, memorial days and fasts.
Saints' names come from the 2022–2026 calendars; earlier calendars sometimes choose or order the day's saints differently.
The Patriarchate publishes them in Bulgarian only. The English names are a translation made for this project, using the usual English Orthodox forms.
Folk names are given in English as the Bulgarian name in Latin letters and its meaning.
Church Slavonic names (`cu`) are headings from the service books, so most are in the genitive. 534 of the 770 saints and feasts with a fixed date have one. The others are not in the books we had, and nothing was invented for them. For 37 of the 534, mostly Bulgarian and Athonite saints, and for one Sunday the book prints civil letters, and the names were spelled in Church Slavonic ones here.
[NAMES.md](NAMES.md) lists every name whose identity, spelling or translation is in doubt.

Known limits (the choices behind them are in [DECISIONS.md](DECISIONS.md)):

- The Patriarchate prints "fast", "strict fast", "fish" and "no fast" on particular days, but not whether oil is allowed on ordinary fast days. That detail comes from a summary of the Bulgarian Typikon and from the Sofia Metropolis.
- The Typikon ([Appendix 13, г](https://cherkva.org/typikon/appendix/13/#g)) allows fish on ordinary Wednesdays and Fridays, including those in the Apostles' Fast and from 22 November to 19 December. The calendar keeps oil, because the Patriarchate's calendars mark fish on Wednesdays and Fridays almost only on feasts. From 1969 each of these days carries a note about it.
- Two fish days (17 January 2014, 30 November 2022) and the Sunday order of early 2025 were printed once against the usual practice. They are stored as exceptions for those dates only.
- Fixed feasts are old style before 20 December 1968, when the Bulgarian Church changed its calendar. For early years the dates are right, but the list of saints is today's.
- When a feast falls on a day from which the Typikon moves its service, as St George did in 1983, the day carries a note with the Typikon's day. The Patriarchate may choose another. Old style days, which the Typikon of 1980 does not cover, have only a general note when St George falls on Pascha or the two days before it. Sts Methodius and Cyril (11 May) have one too when they fall in Holy Week or on Pascha, first in 2515, because the Typikon has no case for that.
- The title of a day is the first of these that it has: the day of Holy Week or Bright Week, a great feast, Clean Monday, the Sunday, the leading saint. On Clean Monday the Patriarchate prints the saint first.
- Input dates are always Gregorian. Bulgaria's own civil calendar was Julian until 1916; each day also shows its old-style date. Liberation Day and the Day of the Alphabet are therefore on 19 February and 11 May old style until 1916.

## Sources

- Calendars: <https://bg-patriarshia.bg/calendar>. Nativity and Dormition fasts: <https://bg-patriarshia.bg/birth-post>, <https://bg-patriarshia.bg/mary-post>
- Degrees of fasting: <https://www.pravoslavieto.com/docs/post/postite_v_BPC.htm>
- Church Slavonic names: the Trebnik of 1906, the Typikon, the Menaia of 1996–1997 and 2018, the Triodia of 1992 and the Apostle of 1989, from the texts in <https://github.com/slavonic/cu-md-sandbox>, and the Menaion of 2002–2003 in civil letters, from <https://azbyka.ru/otechnik/Pravoslavnoe_Bogosluzhenie/mineja-maj/1> and the same pages for the other months
- 1968 calendar change: <https://bulgarian-orthodox-church.org/BOOCC-intro-en.html>

## License

[MIT](LICENSE). Most Church Slavonic names were taken from [cu-md-sandbox](https://github.com/slavonic/cu-md-sandbox), also MIT, Copyright (c) 2018 Slavonic Computing Initiative.

The fonts in `fonts/`, which only the web pages use, are under the SIL Open Font License: [Sofia Sans](https://github.com/lettersoup/Sofia-Sans), unchanged ([licence](fonts/OFL.txt)), and [Ponomar](https://github.com/slavonic/ponomar) for Church Slavonic, version 1.303 with only its Cyrillic letters ([licence](fonts/OFL-Ponomar.txt)). Ponomar is one file, because the marks above a letter find their place only within one font.
