// Confirmed status colors (handoff §3). Absent and Unavailable are intentionally not part of the system.
import type { DutyBlock } from '@/lib/duty-blocks';
import type { Shift } from '@/lib/rotation';
import type { DayDoc, DayStatus } from '@/lib/schedule';

import { SHIFT_COLORS } from './calendar.ts';

// Dot colors must stay distinct from each other at 10px, not just on a big pill.
// High-contrast OLED palette: see constants/calendar.ts.
export const STATUS_COLORS: Record<DayStatus, string> = SHIFT_COLORS;

// Statuses the month grid offers, and therefore the legend it shows.
export const CYCLE_STATUSES: DayStatus[] = ['PRE', 'DUTY', 'POST', 'OFF'];
export const SHIFT_STATUSES: DayStatus[] = ['AM', 'PM', 'OFF'];

export function statusOptions(shiftMode?: string, dutyShift?: Shift): DayStatus[] {
  if (shiftMode === 'amPm') return SHIFT_STATUSES;
  return dutyShift ? CYCLE_STATUSES.map((s) => (s === 'DUTY' ? dutyShift : s)) : CYCLE_STATUSES;
}

// Edit Status sheet: any day can be set to any of these by hand, whatever the rotation pattern.
export const EDIT_STATUSES: DayStatus[] = ['PRE', 'DUTY', 'POST', 'AM', 'PM', 'OFF', 'LEAVE'];

export const STATUS_LABELS: Record<DayStatus, string> = {
  PRE: 'Pre-Duty',
  DUTY: 'Duty',
  POST: 'From-Duty',
  AM: 'AM Duty',
  PM: 'PM Duty',
  OFF: 'Off Duty',
  AVAILABLE: 'Available',
  ON_LEAVE: 'On Leave',
  LEAVE: 'Leave',
};

// Three-letter grid code for the month calendar.
export const STATUS_CODES: Record<DayStatus, string> = {
  PRE: 'PRE',
  DUTY: 'DUT',
  POST: 'FRM',
  AM: 'AM',
  PM: 'PM',
  OFF: 'OFF',
  AVAILABLE: 'AVL',
  ON_LEAVE: 'LV',
  LEAVE: 'LV',
};

// Short grid pill text (Compact/Stacked/Details views and shift badges).
export const STATUS_SHORT_LABELS: Record<DayStatus, string> = {
  PRE: 'PRE',
  DUTY: 'DUTY',
  POST: 'FROM', // saved data keeps the POST key
  AM: 'AM',
  PM: 'PM',
  OFF: 'OFF',
  AVAILABLE: 'AVAIL',
  ON_LEAVE: 'LEAVE',
  LEAVE: 'LEAVE',
};

// Default hours per status, Philippine rotation rules (§4).
export const STATUS_HOURS: Record<DayStatus, string> = {
  PRE: '7:00 AM – 5:00 PM',
  DUTY: '7:00 AM – 7:00 AM next day (24 hrs)',
  POST: '7:00 AM – 12:00 NN or 5:00 PM',
  AM: '7:00 AM – 7:00 PM (12 hrs)',
  PM: '7:00 PM – 7:00 AM (12 hrs)',
  OFF: 'No duty hours',
  AVAILABLE: 'No duty hours',
  ON_LEAVE: 'No duty hours',
  LEAVE: 'No duty hours',
};

// The same duty hours as 24-hour times, for the widget. An end at or before the start is on the next day.
export const SHIFT_TIMES = {
  DUTY: { start: '07:00', end: '07:00' },
  AM: { start: '07:00', end: '19:00' },
  PM: { start: '19:00', end: '07:00' },
} as const;

// Duty shift choices for a duty period; no shift = 24-hour duty.
export const DUTY_SHIFTS: { label: string; shift?: Shift }[] = [
  { label: '24 hours' },
  { label: STATUS_LABELS.AM, shift: 'AM' },
  { label: STATUS_LABELS.PM, shift: 'PM' },
];

export const MODIFIER_LABELS = {
  OFF: 'Off (Sunday/holiday)',
  ONCE_RELIEVED: 'Once relieved',
} as const;

export const OFFICE_HOURS = '8:00 AM – 5:00 PM';
export const OFFICE_TIMES = { start: '08:00', end: '17:00' } as const;

// "HH:mm" → "h:mm AM/PM".
export function clockLabel(time: string): string {
  const [h, m] = time.split(':');
  return `${Number(h) % 12 || 12}:${m} ${Number(h) < 12 ? 'AM' : 'PM'}`;
}

// Hours to show for a day, adjusted for Sunday/holiday overrides and its duty block's own hours.
export function dayHours(
  day: Pick<DayDoc, 'status' | 'modifier'>,
  block?: Pick<DutyBlock, 'pattern' | 'preStart' | 'preEnd'>,
): string {
  if (day.modifier === 'OFF') return 'Off';
  if (block?.pattern === 'office' && day.status === 'DUTY') return OFFICE_HOURS;
  if (day.status === 'PRE' && block?.preStart && block.preEnd) return `${clockLabel(block.preStart)} – ${clockLabel(block.preEnd)}`;
  if (day.status === 'POST' && day.modifier === 'ONCE_RELIEVED') return '7:00 AM – once relieved (~8:00–9:00 AM)';
  return STATUS_HOURS[day.status];
}
