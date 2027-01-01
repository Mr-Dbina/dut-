// Rotation engine: turns "today I'm POST, rotation ends X" into one status per day.
// Rules from "Philippine Hospital Departments & Duty Calendar Logic" §4.
import { addDays, differenceInCalendarDays, format, getDay, parseISO } from 'date-fns';

export type Status = 'PRE' | 'DUTY' | 'POST';
// 12-hour shift departments (Emergency Medicine): 7 AM – 7 PM, then 7 PM – 7 AM. No PRE/POST.
export type Shift = 'AM' | 'PM';
export const isAmPm = (value?: string): value is Shift => value === 'AM' || value === 'PM';
export type Modifier = 'OFF' | 'ONCE_RELIEVED';
// continuous: 24/7 departments, counter runs through weekends.
// noWeekend: Sat, Sun, holidays are off and do not advance the counter.
// noSunday: Sun, holidays are off and do not advance the counter.
export type WeekendMode = 'continuous' | 'noWeekend' | 'noSunday';
export type Cycle = { pre: number; duty: number; post: number };
export type GeneratedDay = { date: string; status: Status; modifier?: Modifier };
export type GeneratedShift = { date: string; status: Shift };

export const MAX_DAYS = 730;

export function expandCycle(cycle: Cycle): Status[] {
  return [
    ...Array<Status>(cycle.pre).fill('PRE'),
    ...Array<Status>(cycle.duty).fill('DUTY'),
    ...Array<Status>(cycle.post).fill('POST'),
  ];
}

export function generateDays(opts: {
  anchorDate: string; // yyyy-MM-dd, the day the user told us their status
  anchorIndex: number; // position of that status in expandCycle(cycle)
  cycle: Cycle;
  endDate: string; // yyyy-MM-dd, inclusive
  weekendMode: WeekendMode;
  isHoliday: (date: string) => boolean;
}): GeneratedDay[] {
  const seq = expandCycle(opts.cycle);
  if (seq.length === 0) throw new Error('Cycle must have at least one day');
  if (opts.anchorIndex < 0 || opts.anchorIndex >= seq.length) throw new Error('anchorIndex out of range');

  const start = parseISO(opts.anchorDate);
  const total = differenceInCalendarDays(parseISO(opts.endDate), start) + 1;
  if (total < 1) return [];
  if (total > MAX_DAYS) throw new Error(`Rotation longer than ${MAX_DAYS} days`);

  const days: GeneratedDay[] = [];
  let k = opts.anchorIndex;
  for (let i = 0; i < total; i++) {
    const d = addDays(start, i);
    const date = format(d, 'yyyy-MM-dd');
    const dow = getDay(d); // 0 = Sunday, 6 = Saturday
    const holiday = opts.isHoliday(date);
    const sunOrHoliday = dow === 0 || holiday;

    if (opts.weekendMode === 'noWeekend' && (sunOrHoliday || dow === 6)) continue;
    if (opts.weekendMode === 'noSunday' && sunOrHoliday) continue;

    const status = seq[k % seq.length];
    k++;
    const day: GeneratedDay = { date, status };
    if (opts.weekendMode === 'continuous') {
      if (status === 'PRE' && sunOrHoliday) day.modifier = 'OFF';
      if (status === 'POST' && (sunOrHoliday || dow === 6)) day.modifier = 'ONCE_RELIEVED';
    }
    days.push(day);
  }
  return days;
}

// 12-hour shifts alternate every day, weekends and holidays included (§1 Emergency Medicine).
export function generateShifts(opts: {
  anchorDate: string; // yyyy-MM-dd, the day the user told us their shift
  anchorShift: Shift; // shift on anchorDate
  endDate: string; // yyyy-MM-dd, inclusive
}): GeneratedShift[] {
  const start = parseISO(opts.anchorDate);
  const total = differenceInCalendarDays(parseISO(opts.endDate), start) + 1;
  if (total < 1) return [];
  if (total > MAX_DAYS) throw new Error(`Rotation longer than ${MAX_DAYS} days`);

  const startIsPm = opts.anchorShift === 'PM';
  return Array.from({ length: total }, (_, i) => ({
    date: format(addDays(start, i), 'yyyy-MM-dd'),
    status: (i % 2 === 0) === startIsPm ? 'PM' : 'AM',
  }));
}

// Office hours: Mon–Fri DUTY (8 AM – 5 PM), Sat & Sun OFF. Follows the real weekday, never a cycle index.
export function generateOfficeDays(opts: {
  anchorDate: string; // yyyy-MM-dd, first generated day
  endDate: string; // yyyy-MM-dd, inclusive
}): { date: string; status: 'DUTY' | 'OFF' }[] {
  const start = parseISO(opts.anchorDate);
  const total = differenceInCalendarDays(parseISO(opts.endDate), start) + 1;
  if (total < 1) return [];
  if (total > MAX_DAYS) throw new Error(`Rotation longer than ${MAX_DAYS} days`);
  return Array.from({ length: total }, (_, i) => {
    const d = addDays(start, i);
    const dow = getDay(d); // 0 = Sunday, 6 = Saturday
    return { date: format(d, 'yyyy-MM-dd'), status: dow === 0 || dow === 6 ? 'OFF' : 'DUTY' };
  });
}
