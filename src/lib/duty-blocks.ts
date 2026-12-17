// Dated duty blocks: each rotation keeps its own department, dates and cycle.
// A legacy profile (single rotation, no blocks) reads as one block, so old accounts work unchanged.
import { addDays, addMonths, addYears, differenceInCalendarDays, format, parseISO, subDays } from 'date-fns';

import type { DayStatus, Profile } from './schedule.ts';
import { expandCycle, type Cycle, type Shift, type WeekendMode } from './rotation.ts';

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

// Legacy profile → the one block it already describes.
export function normalizeBlocks(profile: Profile): DutyBlock[] {
  if (profile.blocks && profile.blocks.length > 0) {
    return [...profile.blocks].sort((a, b) => a.startDate.localeCompare(b.startDate));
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
// Earlier history, overrides and completed rotations stay untouched.
export function truncateForNewBlock(blocks: DutyBlock[], next: DutyBlock): DutyBlock[] {
  const cut = format(subDays(parseISO(next.startDate), 1), 'yyyy-MM-dd');
  return blocks.map((block) =>
    block.id !== next.id && block.startDate < next.startDate && block.endDate >= next.startDate
      ? { ...block, endDate: cut }
      : block,
  );
}

// Replaces a block in place (edit) or appends it (new duty / department switch).
export function upsertBlock(blocks: DutyBlock[], next: DutyBlock): DutyBlock[] {
  const exists = blocks.some((b) => b.id === next.id);
  if (exists) return blocks.map((b) => (b.id === next.id ? next : b));
  return truncateForNewBlock(blocks, next).concat(next).sort((a, b) => a.startDate.localeCompare(b.startDate));
}

// Shifts the rotation sequence so `startDate` gets `status`, through the end of the block.
// Dates before `startDate` are never returned, so past days stay as they were.
export function shiftCycleForward(
  block: DutyBlock,
  startDate: string,
  status: DayStatus,
): { date: string; status: DayStatus }[] {
  const seq: DayStatus[] =
    status === 'AM' || status === 'PM' ? ['AM', 'PM'] : expandCycle(block.cycle);
  const index = seq.indexOf(status);
  if (index < 0 || startDate > block.endDate) return [];

  const total = differenceInCalendarDays(parseISO(block.endDate), parseISO(startDate)) + 1;
  const start = parseISO(startDate);
  return Array.from({ length: total }, (_, i) => ({
    date: format(addDays(start, i), 'yyyy-MM-dd'),
    status: seq[(index + i) % seq.length],
  }));
}
