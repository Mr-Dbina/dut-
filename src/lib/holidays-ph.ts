// Philippine holidays computed from rules in law (RA 9492 as amended, RA 10966), so they work for any year.
// shortcut: dates set only by yearly proclamation (Chinese New Year, Eid'l Fitr, Eid'l Adha, ad-hoc
// special days, moved Ninoy Aquino Day) are NOT computed; add them to PROCLAIMED once verified.
import { format, getDay, lastDayOfMonth, subDays } from 'date-fns';

// Verified proclamation-only dates, yyyy-MM-dd. Empty until checked against the Official Gazette.
export const PROCLAIMED: ReadonlySet<string> = new Set<string>([]);

const FIXED_MM_DD = [
  '01-01', // New Year's Day (regular)
  '04-09', // Araw ng Kagitingan (regular)
  '05-01', // Labor Day (regular)
  '06-12', // Independence Day (regular)
  '08-21', // Ninoy Aquino Day (special)
  '11-01', // All Saints' Day (special)
  '11-30', // Bonifacio Day (regular)
  '12-08', // Immaculate Conception (special, RA 10966)
  '12-25', // Christmas Day (regular)
  '12-30', // Rizal Day (regular)
  '12-31', // Last day of the year (special)
];

// Gregorian Easter Sunday (anonymous Gregorian algorithm).
export function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

const cache = new Map<number, Set<string>>();

export function holidaysForYear(year: number): Set<string> {
  const hit = cache.get(year);
  if (hit) return hit;
  const ymd = (d: Date) => format(d, 'yyyy-MM-dd');
  const set = new Set(FIXED_MM_DD.map((md) => `${year}-${md}`));
  const easter = easterSunday(year);
  set.add(ymd(subDays(easter, 3))); // Maundy Thursday (regular)
  set.add(ymd(subDays(easter, 2))); // Good Friday (regular)
  set.add(ymd(subDays(easter, 1))); // Black Saturday (special)
  // National Heroes Day: last Monday of August (regular).
  const lastAug = lastDayOfMonth(new Date(year, 7, 1));
  set.add(ymd(subDays(lastAug, (getDay(lastAug) + 6) % 7)));
  cache.set(year, set);
  return set;
}

export function isPhHoliday(date: string): boolean {
  return PROCLAIMED.has(date) || holidaysForYear(Number(date.slice(0, 4))).has(date);
}
