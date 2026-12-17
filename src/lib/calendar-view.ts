// Pure calendar view helpers: month cells, year overview, day indicators and search.
// No react-native imports, so `npm test` can load this file directly.
import { eachDayOfInterval, endOfMonth, endOfWeek, format, startOfMonth, startOfWeek } from 'date-fns';

import { Calendar, SHIFT_COLORS } from '../constants/calendar.ts';
import { STATUS_CODES, STATUS_LABELS, STATUS_SHORT_LABELS } from '../constants/status.ts';
import type { DayEvent } from './event-plan.ts';
import type { DayDoc, DayStatus } from './schedule.ts';

export type ViewMode = 'list' | 'compact' | 'stacked' | 'details';

export const VIEW_MODES: { mode: ViewMode; label: string }[] = [
  { mode: 'compact', label: 'Compact' },
  { mode: 'stacked', label: 'Stacked' },
  { mode: 'details', label: 'Details' },
  { mode: 'list', label: 'List' },
];

export const DEFAULT_VIEW_MODE: ViewMode = 'list';

// A day cell holds at most three dots, and a Details cell at most two pills.
export const MAX_DOTS = 3;
export const MAX_PILLS = 2;

export const WEEKDAY_INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export type Layers = { shifts: boolean; events: boolean };
export const DEFAULT_LAYERS: Layers = { shifts: true, events: true };

export type MonthCell = { date: string; dayOfMonth: number; outside: boolean };

// Grid starting on Sunday, so every month keeps the same column shape.
export function monthCells(month: Date): MonthCell[] {
  const cells = eachDayOfInterval({ start: startOfWeek(startOfMonth(month)), end: endOfWeek(endOfMonth(month)) });
  return cells.map((d) => ({
    date: format(d, 'yyyy-MM-dd'),
    dayOfMonth: d.getDate(),
    outside: d.getMonth() !== month.getMonth(),
  }));
}

// The twelve mini months of one year overview.
export function yearMonths(year: number): { index: number; date: Date; label: string }[] {
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(year, index, 1);
    return { index, date, label: format(date, 'MMM') };
  });
}

export function monthLabel(date: Date): string {
  return format(date, 'MMMM yyyy');
}

export function eventTimeLabel(event: Pick<DayEvent, 'allDay' | 'startsAt'>): string {
  return event.allDay ? 'All day' : format(event.startsAt, 'h:mm a');
}

export function eventTimeRange(event: Pick<DayEvent, 'allDay' | 'startsAt' | 'endsAt'>): string {
  return event.allDay ? 'All day' : `${format(event.startsAt, 'h:mm a')} – ${format(event.endsAt, 'h:mm a')}`;
}

export type DayIndicators = {
  dots: string[]; // List and Compact: up to MAX_DOTS colors
  bars: string[]; // Stacked: up to MAX_DOTS colors
  pills: { label: string; color: string }[]; // Details: up to MAX_PILLS labels
  overflow: number; // Details: items that did not fit
};

// What a day cell shows under its number, respecting the visible layers.
export function dayIndicators(args: {
  status?: DayStatus;
  events: { title: string }[];
  layers: Layers;
  colors?: Record<DayStatus, string>; // user color overrides; defaults to the shipped palette
}): DayIndicators {
  const items: { label: string; color: string }[] = [];
  if (args.layers.shifts && args.status) {
    items.push({ label: STATUS_SHORT_LABELS[args.status], color: args.colors?.[args.status] ?? SHIFT_COLORS[args.status] });
  }
  if (args.layers.events) {
    for (const e of args.events) items.push({ label: e.title, color: Calendar.event });
  }
  const pills = items.slice(0, MAX_PILLS);
  const shown = items.slice(0, MAX_DOTS);
  return {
    dots: shown.map((i) => i.color),
    bars: shown.map((i) => i.color),
    pills,
    overflow: Math.max(0, items.length - pills.length),
  };
}

// Personal events matching a title, note or date.
export function searchEvents(events: DayEvent[], query: string): DayEvent[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return events.filter((e) => {
    const haystack = [e.title, e.notes ?? '', format(e.startsAt, 'EEEE, MMMM d, yyyy'), format(e.startsAt, 'yyyy-MM-dd')];
    return haystack.some((h) => h.toLowerCase().includes(q));
  });
}

// Shift days matching a status label or code, so "duty" finds every DUTY day.
export function searchDays(days: { date: string; day: DayDoc }[], query: string): { date: string; day: DayDoc }[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return days.filter((d) => {
    const haystack = [STATUS_LABELS[d.day.status], STATUS_CODES[d.day.status], d.day.status, d.date];
    return haystack.some((h) => h.toLowerCase().includes(q));
  });
}

// Days from `from` on that have a shift or an event, for the upcoming sheet.
export function upcomingDays(
  days: { date: string; day: DayDoc }[],
  eventsByDate: Map<string, DayEvent[]>,
  from: string,
  limit = 5,
): { date: string; day?: DayDoc; events: DayEvent[] }[] {
  const dates = new Set<string>();
  for (const d of days) if (d.date >= from) dates.add(d.date);
  for (const date of eventsByDate.keys()) if (date >= from) dates.add(date);

  const dayByDate = new Map(days.map((d) => [d.date, d.day]));
  const out: { date: string; day?: DayDoc; events: DayEvent[] }[] = [];
  for (const date of [...dates].sort()) {
    const day = dayByDate.get(date);
    const events = eventsByDate.get(date) ?? [];
    if (!day && events.length === 0) continue;
    out.push({ date, ...(day ? { day } : {}), events });
    if (out.length === limit) break;
  }
  return out;
}
