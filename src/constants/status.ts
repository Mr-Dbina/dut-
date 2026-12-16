// Confirmed status colors (handoff §3). Absent and Unavailable are intentionally not part of the system.
import type { DayDoc, DayStatus } from '@/lib/schedule';

export const STATUS_COLORS: Record<DayStatus, string> = {
  PRE: '#EA6B7E',
  DUTY: '#B84B60',
  POST: '#4C1413',
  AM: '#8E2F45',
  PM: '#5E1E2C',
  OFF: '#6B7280',
  AVAILABLE: '#D98B96',
  ON_LEAVE: '#C18A78',
};

export const STATUS_LABELS: Record<DayStatus, string> = {
  PRE: 'Pre-Duty',
  DUTY: 'Duty',
  POST: 'Post-Duty',
  AM: 'AM Shift',
  PM: 'PM Shift',
  OFF: 'Off Duty',
  AVAILABLE: 'Available',
  ON_LEAVE: 'On Leave',
};

// Three-letter grid code for the month calendar.
export const STATUS_CODES: Record<DayStatus, string> = {
  PRE: 'PRE',
  DUTY: 'DUT',
  POST: 'POS',
  AM: 'AM',
  PM: 'PM',
  OFF: 'OFF',
  AVAILABLE: 'AVL',
  ON_LEAVE: 'LV',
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
};

export const MODIFIER_LABELS = {
  OFF: 'Off (Sunday/holiday)',
  ONCE_RELIEVED: 'Once relieved',
} as const;

// Hours to show for a day, adjusted for Sunday/holiday overrides.
export function dayHours(day: Pick<DayDoc, 'status' | 'modifier'>): string {
  if (day.modifier === 'OFF') return 'Off';
  if (day.status === 'POST' && day.modifier === 'ONCE_RELIEVED') return '7:00 AM – once relieved (~8:00–9:00 AM)';
  return STATUS_HOURS[day.status];
}
