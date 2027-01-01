// Dated duty blocks: each rotation keeps its own department, dates and cycle.
// A legacy profile (single rotation, no blocks) reads as one block, so old accounts work unchanged.
import { addDays, addMonths, addYears, differenceInCalendarDays, format, parseISO, subDays } from 'date-fns';

import { DEPARTMENTS } from './departments.ts';
import type { DayDoc, DayStatus, Profile } from './schedule.ts';
import { expandCycle, isAmPm, type Cycle, type Modifier, type Shift, type WeekendMode } from './rotation.ts';

export type DutyShift = Shift | '12H';

export type DutyBlock = {
  id: string;
  departmentCode: string;
  startDate: string; // yyyy-MM-dd, inclusive
  endDate: string; // yyyy-MM-dd, inclusive
  cycle: Cycle;
  weekendMode: WeekendMode;
  anchorDate: string;
  anchorIndex: number;
  anchorShift?: Shift;
  // 'office' = Mon–Fri 8 AM – 5 PM, weekends OFF.
  // cycle/weekendMode are then ignored but kept valid for the profile mirror.
  // Absent = the PRE/DUTY/POST cycle, so older blocks need no migration.
  pattern?: 'office';
  // AM/PM = shift of the first Duty day, later ones alternate. 12H = 12 hours from dutyStart, no AM/PM.
  // Absent = 24 hours. Never changes the rotation.
  dutyShift?: DutyShift;
  dutyStart?: string; // "HH:mm", 12H only; absent = 7:00 AM
  preStart?: string; // "HH:mm" Pre-Duty start; absent = 7:00 AM
};

export type DurationUnit = 'days' | 'months' | 'years';
export type Duration = { amount: number; unit: DurationUnit };

export const DURATION_PRESETS: Duration[] = [
  { amount: 7, unit: 'days' },
  { amount: 15, unit: 'days' },
  { amount: 1, unit: 'months' },
  { amount: 3, unit: 'months' },
  { amount: 1, unit: 'years' },
];

export function durationLabel(duration: Duration): string {
  const { amount, unit } = duration;
  if (unit === 'days') return `${amount} day${amount === 1 ? '' : 's'}`;
  if (unit === 'months') return `${amount} month${amount === 1 ? '' : 's'}`;
  return `${amount} year${amount === 1 ? '' : 's'}`;
}

// End date is inclusive: "7 days" from Jan 1 ends Jan 7.
export function endDateFromDuration(startDate: string, duration: Duration): string {
  const start = parseISO(startDate);
  const amount = Math.max(1, Math.floor(duration.amount));
  if (duration.unit === 'days') return format(addDays(start, amount - 1), 'yyyy-MM-dd');
  if (duration.unit === 'months') return format(addMonths(start, amount), 'yyyy-MM-dd');
  return format(addYears(start, amount), 'yyyy-MM-dd');
}

export function durationFromDates(startDate: string, endDate: string): number {
  return differenceInCalendarDays(parseISO(endDate), parseISO(startDate)) + 1;
}

// A short-lived version saved AM/PM as a rotation pattern. Read it as the normal cycle with that duty shift.
function readBlock(block: DutyBlock): DutyBlock {
  if ((block.pattern as string | undefined) !== 'amPm') return block;
  const { pattern: _pattern, anchorShift, ...rest } = block;
  return { ...rest, dutyShift: anchorShift ?? 'AM' };
}

// Generated days as this block's user works them: with AM/PM set, Duty days alternate AM and PM in order.
// `days` must start at the block's anchor, or the first shift is wrong.
export function workedDays<T extends { status: DayStatus }>(
  days: T[],
  block: Pick<DutyBlock, 'pattern' | 'dutyShift'>,
): (Omit<T, 'status'> & { status: DayStatus })[] {
  if (block.pattern === 'office' || !isAmPm(block.dutyShift)) return days;
  let shift: Shift = block.dutyShift;
  return days.map((d) => {
    if (d.status !== 'DUTY') return d;
    const status = shift;
    shift = shift === 'AM' ? 'PM' : 'AM';
    return { ...d, status };
  });
}

// Legacy profile → the one block it already describes. An explicit empty list means no duty.
// Older saves could keep two blocks with one start date; only the newest (last) counts.
export function normalizeBlocks(profile: Profile): DutyBlock[] {
  if (profile.blocks) {
    return profile.blocks
      .map(readBlock)
      .sort((a, b) => a.startDate.localeCompare(b.startDate))
      .filter((b, i, all) => all[i + 1]?.startDate !== b.startDate);
  }
  return [
    {
      id: 'legacy',
      departmentCode: profile.departmentCode,
      startDate: profile.anchorDate,
      endDate: profile.rotationEnd,
      cycle: profile.cycle,
      weekendMode: profile.weekendMode,
      anchorDate: profile.anchorDate,
      anchorIndex: profile.anchorIndex,
      ...(profile.anchorShift ? { anchorShift: profile.anchorShift } : {}),
    },
  ];
}

// The block covering a date. Later blocks win if dates overlap.
export function blockForDate(blocks: DutyBlock[], date: string): DutyBlock | undefined {
  const hits = blocks.filter((b) => b.startDate <= date && date <= b.endDate);
  return hits.length > 0 ? hits[hits.length - 1] : undefined;
}

// Today's block, or the latest one when today falls between duties.
export function activeBlock(blocks: DutyBlock[], today: string): DutyBlock | undefined {
  return blockForDate(blocks, today) ?? (blocks.length > 0 ? blocks[blocks.length - 1] : undefined);
}

// Adding a block that starts inside an earlier block shortens that block to the day before.
// A block starting the same day is replaced. Earlier history, overrides and completed rotations stay untouched.
export function truncateForNewBlock(blocks: DutyBlock[], next: DutyBlock): DutyBlock[] {
  const cut = format(subDays(parseISO(next.startDate), 1), 'yyyy-MM-dd');
  return blocks
    .filter((block) => block.id === next.id || block.startDate !== next.startDate)
    .map((block) =>
      block.id !== next.id && block.startDate < next.startDate && block.endDate >= next.startDate
        ? { ...block, endDate: cut }
        : block,
    );
}

// Cycle position for a block being saved. Edits that leave the rotation alone (hours, end date) keep the
// saved position; a new block or a changed rotation starts again on its start date.
export function anchorFor(
  saved: DutyBlock | null | undefined,
  next: Pick<DutyBlock, 'startDate' | 'departmentCode' | 'cycle' | 'weekendMode' | 'pattern'>,
): Pick<DutyBlock, 'anchorDate' | 'anchorIndex' | 'weekendMode'> {
  const same =
    !!saved &&
    saved.startDate === next.startDate &&
    saved.departmentCode === next.departmentCode &&
    saved.pattern === next.pattern &&
    saved.cycle.pre === next.cycle.pre &&
    saved.cycle.duty === next.cycle.duty &&
    saved.cycle.post === next.cycle.post;
  return same
    ? { anchorDate: saved.anchorDate, anchorIndex: saved.anchorIndex, weekendMode: saved.weekendMode }
    : { anchorDate: next.startDate, anchorIndex: 0, weekendMode: next.weekendMode };
}

// Replaces a block in place (edit) or appends it (new duty / department switch).
export function upsertBlock(blocks: DutyBlock[], next: DutyBlock): DutyBlock[] {
  return truncateForNewBlock(blocks, next)
    .filter((b) => b.id !== next.id)
    .concat(next)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
}

// Every date from `startDate` through the block's end (clamped to its start), or [] if past the end.
export function blockDatesFrom(block: DutyBlock, startDate: string): string[] {
  const from = startDate < block.startDate ? block.startDate : startDate;
  if (from > block.endDate) return [];
  const total = differenceInCalendarDays(parseISO(block.endDate), parseISO(from)) + 1;
  const start = parseISO(from);
  return Array.from({ length: total }, (_, i) => format(addDays(start, i), 'yyyy-MM-dd'));
}

// Dates to clear for a "clear from this date forward" edit: selected date through the block end.
export function clearForwardDates(block: DutyBlock, startDate: string): string[] {
  return blockDatesFrom(block, startDate);
}

// Auto day docs left behind by a deleted block: only its own range, only when no remaining block covers the date.
// Manual overrides and other blocks' history are never returned.
export function autoDaysToDrop(
  days: { date: string; day: DayDoc }[],
  removed: DutyBlock,
  remaining: DutyBlock[],
): string[] {
  return days
    .filter((d) => d.day.source === 'auto' && d.date >= removed.startDate && d.date <= removed.endDate)
    .filter((d) => !blockForDate(remaining, d.date))
    .map((d) => d.date);
}

// Only the day docs a rotation save must change. Manual days are never touched; unchanged auto days
// are skipped (keeps `confirmed`); auto days from `dropFrom` on that no block generates are deleted.
export function diffAutoDays(
  existing: { date: string; day: DayDoc }[],
  desired: { date: string; status: DayStatus; modifier?: Modifier }[],
  dropFrom: string,
): { sets: { date: string; day: DayDoc }[]; deletes: string[]; next: { date: string; day: DayDoc }[] } {
  const byDate = new Map(existing.map((e) => [e.date, e.day]));
  const wanted = new Map(desired.map((d) => [d.date, d])); // later entries win a duplicate date
  const sets: { date: string; day: DayDoc }[] = [];
  for (const g of wanted.values()) {
    const cur = byDate.get(g.date);
    if (cur?.source === 'manual') continue;
    if (cur && cur.status === g.status && cur.modifier === g.modifier) continue;
    sets.push({ date: g.date, day: { status: g.status, source: 'auto', ...(g.modifier ? { modifier: g.modifier } : {}) } });
  }
  const deletes = existing
    .filter((e) => e.day.source === 'auto' && e.date >= dropFrom && !wanted.has(e.date))
    .map((e) => e.date);
  const changed = new Set([...deletes, ...sets.map((s) => s.date)]);
  const next = [...existing.filter((e) => !changed.has(e.date)), ...sets].sort((a, b) => a.date.localeCompare(b.date));
  return { sets, deletes, next };
}

// Day entries with the given dates removed (cleared statuses).
export function withoutDates<T extends { date: string }>(days: T[], dates: string[]): T[] {
  const drop = new Set(dates);
  return days.filter((d) => !drop.has(d.date));
}

// Shifts the rotation sequence so `startDate` gets `status`, through the end of the block.
// Dates before `startDate` are never returned, so past days stay as they were.
// AM/PM duties alternate from the picked shift, or carry on after `lastShift`, the last one worked before `startDate`.
export function shiftCycleForward(
  block: DutyBlock,
  startDate: string,
  status: DayStatus,
  lastShift?: Shift,
): { date: string; status: DayStatus }[] {
  if (block.pattern === 'office') throw new Error('Office hours follow the calendar week. Edit this day only.');
  const alternates = !!DEPARTMENTS.find((d) => d.code === block.departmentCode)?.shiftMode;
  const picked = isAmPm(status);
  const seq: DayStatus[] = alternates && picked ? ['AM', 'PM'] : expandCycle(block.cycle);
  const index = seq.indexOf(picked && !alternates ? 'DUTY' : status);
  if (index < 0) return [];

  const days = blockDatesFrom(block, startDate).map((date, i) => ({ date, status: seq[(index + i) % seq.length] }));
  if (status === 'DUTY') return days; // picked plain Duty: no AM/PM from here on
  const resumed = lastShift && isAmPm(block.dutyShift) ? (lastShift === 'AM' ? 'PM' : 'AM') : block.dutyShift;
  return workedDays(days, { dutyShift: picked ? status : resumed });
}
