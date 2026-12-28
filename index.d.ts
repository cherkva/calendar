export type CalendarMode = 'auto' | 'new' | 'old';
export type FastingLevel = 'none' | 'dairy' | 'fish' | 'oil' | 'strict' | 'abstain';
export type Rank = 'great' | 'feast' | 'ordinary';
export type ObservanceType = 'sunday' | 'movable' | 'fixed' | 'memorial' | 'forefeast' | 'leavetaking' | 'eve' | 'civil';

/** Every name is given in Bulgarian and English. `cu` is the Church Slavonic name of a saint or a feast, a heading from the service books and so mostly in the genitive. It is left out where the books have none. */
export interface Name { bg: string; en: string; cu?: string }
/** A place in the Typikon, such as "Типик, 21 май, т. 2", and its permanent address. */
export interface Citation extends Name { url: string }
export interface Options {
  /** 'auto' (default): fixed feasts are old style before 20 December 1968 and new style from then on. */
  calendar?: CalendarMode;
}
export interface Weekday { /** 0 = Sunday */ index: number; bg: string; en: string }
/** `folk` is the popular name of the day, such as Гергьовден: "Gergyovden, St George's Day". */
export interface Observance { type: ObservanceType; name: Name; id?: string; rank?: 'great' | 'feast'; folk?: Name }
export interface Day {
  /** Gregorian (civil) date, YYYY-MM-DD */
  date: string;
  weekday: Weekday;
  /** The same day in the Julian (old style) calendar */
  julianDate: string;
  calendar: 'old' | 'new';
  pascha: string;
  daysFromPascha: number;
  rank: Rank;
  /** Sunday or great feast */
  red: boolean;
  title: Name;
  observances: Observance[];
  /** `isFast` is false on 'none' and also on 'dairy', the meatless Cheesefare Week. */
  fasting: { level: FastingLevel; isFast: boolean; name: Name; period: { id: string; name: Name } | null };
  /** `about: 'fasting'` marks a note on the fasting rule, to be shown together with it. */
  notes: (Name & { url?: string; about?: 'fasting' })[];
  /** What the Typikon (Sofia, 1980) says about this day in this year, most particular first. Empty for old style days. */
  typikon: Citation[];
  /** The Epistle readings of the day in the Epistle book (Sofia, 1926), in the order of the service. Empty for old style days, and when none is appointed or known. */
  epistle: Citation[];
}
export interface Feast { date: string; weekday: Weekday; movable: boolean; name: Name; id?: string; rank?: 'great' | 'feast'; folk?: Name }
/** `great-lent` runs to Great Saturday, so it includes Holy Week, whose days have the period `holy-week` in `Day`. */
export interface FastPeriod { id: string; name: Name; start: string; end: string; days: number; isFast: boolean }
export interface FixedFeast { /** MM-DD, church date */ date: string; rank: Rank;
  /** `rank` belongs to the first name, from its `since` year if it has one. `folk` stands on the name or note it belongs to. */
  names: (Name & { since?: number; folk?: Name })[];
  /** Forefeast, leave-taking or eve kept on this date */
  note?: Name & { type: 'forefeast' | 'leavetaking' | 'eve'; folk?: Name };
  /** The same folk name, wherever it belongs */
  folk?: Name }
/** `eve-apostles` and `apostles-begins` are left out in years when Pascha is so late that there is no Apostles' Fast. */
export interface MovableFeast { daysFromPascha: number; id: string; type: ObservanceType; rank: Rank; name: Name; folk?: Name; since?: number }

/** Dates are 'YYYY-MM-DD' strings or Date objects (their local day). */
export function day(date: string | Date, options?: Options): Day;
export function range(from: string | Date, to: string | Date, options?: Options): Day[];
export function year(year: number | string, options?: Options): { year: number; pascha: string; days: Day[]; feasts: Feast[]; fasts: FastPeriod[] };
export function pascha(year: number | string): string;
export function feasts(year: number | string, options?: Options): Feast[];
/** Fasts and fast-free weeks that begin in this year, in order. The last can end in the next year, for 2799 in 2800. */
export function fasts(year: number | string, options?: Options): FastPeriod[];
export function fixedFeasts(): FixedFeast[];
export function movableFeasts(): MovableFeast[];
export function toICS(days: Day[], options?: { lang?: 'bg' | 'en' }): string;
export const fastingLevels: readonly { readonly id: FastingLevel; readonly name: Readonly<Name> }[];
export const MIN_YEAR: number;
export const MAX_YEAR: number;
export as namespace BgOrthodoxCalendar;
