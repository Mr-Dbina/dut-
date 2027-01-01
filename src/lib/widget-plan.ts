// What the home screen widgets show and when it changes. Pure, so it is unit tested; duty-widget.android.tsx draws it.
import { addDays, format, parseISO } from 'date-fns';

import { OFFICE_TIMES, SHIFT_TIMES, twelveHours } from '../constants/status.ts';
import { DEPARTMENTS } from './departments.ts';
import { blockForDate, type DutyBlock } from './duty-blocks.ts';
import { REMINDER_KIND, type DayEvent } from './event-plan.ts';
import type { DayDoc } from './schedule.ts';

export type WidgetSchedule = {
  days: { date: string; day: DayDoc }[]; // sorted by date
  blocks: DutyBlock[];
  events: DayEvent[];
};

export type DutyLabel = 'ON DUTY' | 'PRE DUTY' | 'FROM DUTY' | 'DAY OFF';
export type WeekDay = { letter: string; num: string; kind: 'duty' | 'side' | ''; today: boolean };

// Times are local "yyyy-MM-ddTHH:mm" without a zone, so they stay right when the device timezone changes.
export type DutyState = {
  status: DutyLabel;
  badge: 'AM' | 'PM' | '24H' | '12H' | '';
  start: string; // the shift on now (ON DUTY) or coming up (PRE DUTY); '' otherwise
  end: string;
  line: string; // one line of time or advice
  next: string; // next duty date and shift, '' when none is planned
  rotation: string; // department of that shift or day, '' when unknown
  date: string;
  fullDate: string;
  week: WeekDay[]; // Sunday to Saturday
  remember: string; // reminders for today and tomorrow, '' when none
};

// from = when this state starts; then = the status after it, '' when it does not change.
export type WidgetState = DutyState & { from: string; then: DutyLabel | '' };

// The widget picks the state for the current time by itself, so it stays right this many days without opening the app.
export const WIDGET_DAYS = 60;

// From this time, the evening before a duty reads PRE DUTY even when the rotation has no PRE day.
const EVENING = '18:00';

type DutyShift = { date: string; start: string; end: string; badge: DutyState['badge'] };

const dayAfter = (date: string, n: number) => format(addDays(parseISO(date), n), 'yyyy-MM-dd');
const clock = (time: string) => time.slice(11);

export function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

function shiftOn(date: string, day: DayDoc | undefined, blocks: DutyBlock[]): DutyShift | null {
  if (!day || day.modifier === 'OFF') return null;
  const { status } = day;
  if (status !== 'DUTY' && status !== 'AM' && status !== 'PM') return null;
  const block = status === 'DUTY' ? blockForDate(blocks, date) : undefined;
  const office = block?.pattern === 'office';
  const half = !office && block?.dutyShift === '12H';
  const { start, end } = office ? OFFICE_TIMES : half ? twelveHours(block.dutyStart) : SHIFT_TIMES[status];
  const endDate = end <= start ? dayAfter(date, 1) : date;
  return { date, start: `${date}T${start}`, end: `${endDate}T${end}`, badge: office ? '' : half ? '12H' : status === 'DUTY' ? '24H' : status };
}

function weekOf(today: string, byDate: Map<string, DayDoc>, blocks: DutyBlock[]): WeekDay[] {
  const sunday = dayAfter(today, -parseISO(today).getDay());
  return Array.from({ length: 7 }, (_, i) => {
    const date = dayAfter(sunday, i);
    const day = byDate.get(date);
    const side = (day?.status === 'PRE' || day?.status === 'POST') && day.modifier !== 'OFF';
    return {
      letter: 'SMTWTFS'[i],
      num: String(Number(date.slice(8))),
      kind: shiftOn(date, day, blocks) ? 'duty' : side ? 'side' : '',
      today: date === today,
    };
  });
}

function rememberFor(today: string, tomorrow: string, events: DayEvent[]): string {
  const lines = events
    .filter((e) => e.kind === REMINDER_KIND)
    .map((e) => ({ e, date: format(e.startsAt, 'yyyy-MM-dd') }))
    .filter(({ date }) => date === today || date === tomorrow)
    .sort((a, b) => a.e.startsAt.getTime() - b.e.startsAt.getTime())
    .map(({ e, date }) => [date === tomorrow ? 'Tomorrow' : '', e.allDay ? '' : format(e.startsAt, 'HH:mm'), e.title].filter(Boolean).join(' '));
  return truncate(lines.join(' · '), 70);
}

export function dutyStateAt({ days, blocks, events }: WidgetSchedule, now: Date): DutyState {
  const at = format(now, "yyyy-MM-dd'T'HH:mm");
  const today = at.slice(0, 10);
  const yesterday = dayAfter(today, -1);
  const tomorrow = dayAfter(today, 1);
  const byDate = new Map(days.map((d) => [d.date, d.day]));
  const day = byDate.get(today);

  const recent = [today, yesterday].map((d) => shiftOn(d, byDate.get(d), blocks)).filter((s) => s !== null);
  const current = recent.find((s) => s.start <= at && at < s.end);
  let next: DutyShift | null = null;
  for (const d of days) {
    if (d.date < today) continue;
    const shift = shiftOn(d.date, d.day, blocks);
    if (shift && shift.start > at) {
      next = shift;
      break;
    }
  }

  const evening = next?.date === tomorrow && clock(at) >= EVENING;
  const preDay = day?.status === 'PRE' && day.modifier !== 'OFF';
  const endedToday = recent.some((s) => s.end <= at && s.end.slice(0, 10) === today);

  let status: DutyLabel = 'DAY OFF';
  let line = day?.status === 'LEAVE' || day?.status === 'ON_LEAVE' ? 'On leave' : 'No duty today';
  let shown: DutyShift | null = null;
  if (current) {
    status = 'ON DUTY';
    line = `${clock(current.start)}–${clock(current.end)}`;
    shown = current;
  } else if (next?.date === today || preDay || evening) {
    status = 'PRE DUTY';
    shown = next;
    const when = next?.date === today ? 'today' : next?.date === tomorrow ? 'tomorrow' : next ? format(parseISO(next.date), 'EEE') : '';
    line = next ? `Starts ${when} ${clock(next.start)}` : 'Prepare for duty';
  } else if (day?.status === 'POST' || endedToday) {
    status = 'FROM DUTY';
    line = 'Rest today';
  }

  const block = blockForDate(blocks, shown?.date ?? today) ?? (next ? blockForDate(blocks, next.date) : undefined);
  return {
    status,
    badge: shown?.badge ?? '',
    start: shown?.start ?? '',
    end: shown?.end ?? '',
    line,
    next: next ? [format(parseISO(next.date), 'EEE, MMM d'), next.badge].filter(Boolean).join(' · ') : '',
    rotation: truncate(DEPARTMENTS.find((d) => d.code === block?.departmentCode)?.name ?? '', 25),
    date: format(now, 'EEE, MMM d'),
    fullDate: format(now, 'EEEE, MMMM d, yyyy'),
    week: weekOf(today, byDate, blocks),
    remember: rememberFor(today, tomorrow, events),
  };
}

// Every state from yesterday on, one per time something changes. Yesterday covers a move to an earlier timezone.
// No days at all means no schedule: the widget then asks to open the app.
export function planWidget(schedule: WidgetSchedule, now: Date): WidgetState[] {
  const first = format(addDays(now, -1), 'yyyy-MM-dd');
  const before = dayAfter(first, -7); // the week strip reaches back to Sunday
  const days = schedule.days.filter((d) => d.date >= before);
  if (days.length === 0) return [];
  const last = dayAfter(first, WIDGET_DAYS);
  const byDate = new Map(days.map((d) => [d.date, d.day]));

  const times = new Set<string>();
  for (let date = dayAfter(first, -1); date <= last; date = dayAfter(date, 1)) {
    times.add(`${date}T00:00`).add(`${date}T${EVENING}`);
    const shift = shiftOn(date, byDate.get(date), schedule.blocks);
    if (shift) times.add(shift.start).add(shift.end);
  }
  const states = [...times]
    .filter((t) => t >= `${first}T00:00` && t < `${last}T00:00`)
    .sort()
    .map((from) => ({ from, ...dutyStateAt({ ...schedule, days }, parseISO(from)) }));
  return states.map((s, i) => ({ ...s, then: states.slice(i + 1).find((n) => n.status !== s.status)?.status ?? '' }));
}
