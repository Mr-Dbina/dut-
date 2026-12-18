// Confirmed status colors (handoff §3). Absent and Unavailable are intentionally not part of the system.
import type { DayDoc, DayStatus } from '@/lib/schedule';

import { SHIFT_COLORS } from './calendar.ts';

// Dot colors must stay distinct from each other at 10px, not just on a big pill.
// High-contrast OLED palette: see constants/calendar.ts.
export const STATUS_COLORS: Record<DayStatus, string> = SHIFT_COLORS;

// Statuses the month grid offers, and therefore the legend it shows.
export const CYCLE_STATUSES: DayStatus[] = ['PRE', 'DUTY', 'POST', 'OFF'];
export const SHIFT_STATUSES: DayStatus[] = ['AM', 'PM', 'OFF'];

export function statusOptions(shiftMode?: string): DayStatus[] {
  return shiftMode === 'amPm' ? SHIFT_STATUSES : CYCLE_STATUSES;
}

// Edit Status sheet always offers Leave alongside the rotation statuses.
export function editStatusOptions(shiftMode?: string): DayStatus[] {
  return [...statusOptions(shiftMode), 'LEAVE'];
}

export const STATUS_LABELS: Record<DayStatus, string> = {
  PRE: 'Pre-Duty',
  DUTY: 'Duty',
  POST: 'From-Duty',
  AM: 'AM Shift',
  PM: 'PM Shift',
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

export const MODIFIER_LABELS = {
  OFF: 'Off (Sunday/holiday)',
  ONCE_RELIEVED: 'Once relieved',
} as const;

export const OFFICE_HOURS = '8:00 AM – 5:00 PM';

// Hours to show for a day, adjusted for Sunday/holiday overrides and office-hours blocks.
export function dayHours(day: Pick<DayDoc, 'status' | 'modifier'>, office = false): string {
  if (day.modifier === 'OFF') return 'Off';
  if (office && day.status === 'DUTY') return OFFICE_HOURS;
  if (day.status === 'POST' && day.modifier === 'ONCE_RELIEVED') return '7:00 AM – once relieved (~8:00–9:00 AM)';
  return STATUS_HOURS[day.status];
}
