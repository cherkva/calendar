export type CalendarMode = 'auto' | 'new' | 'old';
export type FastingLevel = 'none' | 'dairy' | 'fish' | 'oil' | 'strict' | 'abstain';
export type Rank = 'great' | 'feast' | 'ordinary';
export type ObservanceType = 'sunday' | 'movable' | 'fixed' | 'memorial' | 'forefeast' | 'leavetaking' | 'eve' | 'civil';

/** Every name is given in both languages. */
export interface Name { bg: string; en: string }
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
  fasting: { level: FastingLevel; isFast: boolean; name: Name; period: { id: string; name: Name } | null };
  notes: (Name & { url?: string })[];
  /** What the Typikon (Sofia, 1980) says about this day in this year, most particular first. Empty for old style days. */
  typikon: Citation[];
}
export interface Feast { date: string; weekday: Weekday; movable: boolean; name: Name; id?: string; rank?: 'great' | 'feast'; folk?: Name }
export interface FastPeriod { id: string; name: Name; start: string; end: string; days: number; isFast: boolean }
export interface FixedFeast { /** MM-DD, church date */ date: string; rank: Rank; names: (Name & { since?: number })[]; folk?: Name }
export interface MovableFeast { daysFromPascha: number; id: string; type: ObservanceType; rank: Rank; name: Name; folk?: Name; since?: number }

/** Dates are 'YYYY-MM-DD' strings or Date objects (their local day). */
export function day(date: string | Date, options?: Options): Day;
export function range(from: string | Date, to: string | Date, options?: Options): Day[];
export function year(year: number | string, options?: Options): { year: number; pascha: string; days: Day[]; feasts: Feast[]; fasts: FastPeriod[] };
export function pascha(year: number | string): string;
export function feasts(year: number | string, options?: Options): Feast[];
export function fasts(year: number | string, options?: Options): FastPeriod[];
export function fixedFeasts(): FixedFeast[];
export function movableFeasts(): MovableFeast[];
export function toICS(days: Day[], options?: { lang?: 'bg' | 'en' }): string;
export const fastingLevels: { id: FastingLevel; name: Name }[];
export const MIN_YEAR: number;
export const MAX_YEAR: number;
export as namespace BgOrthodoxCalendar;
