// Event rules and grouping. Pure, so it is unit tested; events.ts does the Firestore calls.
// Field names match isValidEvent in firestore.rules: title, startsAt, endsAt, allDay, kind, notes, alert.
import { format, parseISO } from 'date-fns';

export type DayEvent = {
  id: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  allDay: boolean;
  kind: string;
  notes?: string;
  alert?: number; // minutes before start; 0 = at start time
};

export type EventDraft = {
  title: string;
  time?: string; // HH:mm; absent means all-day
  endDate?: string; // yyyy-MM-dd; absent means same day (or next day on wrap)
  endTime?: string; // HH:mm; absent means one hour (or 24h for all-day)
  notes?: string;
  kind?: string;
  alert?: number; // minutes before start, 0-40320
};

export const EVENT_KIND = 'personal';
export const REMINDER_KIND = 'reminder';
export const EVENT_TITLE_MAX = 200;
export const EVENT_NOTES_MAX = 5000;
export const TIME_PATTERN = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const ALERT_MAX_MINUTES = 40320; // 4 weeks, the ceiling in firestore.rules

// Alert choices offered by the event sheet. Minutes before the start.
export const ALERT_OPTIONS: { label: string; minutes: number | null }[] = [
  { label: 'None', minutes: null },
  { label: 'At time of event', minutes: 0 },
  { label: '10 minutes before', minutes: 10 },
  { label: '30 minutes before', minutes: 30 },
  { label: '1 hour before', minutes: 60 },
  { label: '1 day before', minutes: 1440 },
];

export function alertLabel(minutes: number | null | undefined): string {
  return ALERT_OPTIONS.find((o) => o.minutes === (minutes ?? null))?.label ?? `${minutes} minutes before`;
}

// Returns an error message, or null when the draft is valid.
export function validateEvent(draft: EventDraft): string | null {
  const title = draft.title.trim();
  if (!title) return 'Event needs a title.';
  if (title.length > EVENT_TITLE_MAX) return `Title must be ${EVENT_TITLE_MAX} characters or fewer.`;
  if (draft.time && !TIME_PATTERN.test(draft.time)) return 'Time must be HH:mm (24-hour).';
  if (draft.endTime && !TIME_PATTERN.test(draft.endTime)) return 'End time must be HH:mm (24-hour).';
  if (draft.endTime && !draft.time) return 'An all-day event cannot have an end time.';
  if (draft.endDate && !DATE_PATTERN.test(draft.endDate)) return 'End date must be yyyy-MM-dd.';
  if (draft.endDate && !draft.time) return 'An all-day event cannot have an end date.';
  if (draft.notes && draft.notes.length > EVENT_NOTES_MAX) return `Note must be ${EVENT_NOTES_MAX} characters or fewer.`;
  if (draft.alert !== undefined && (draft.alert < 0 || draft.alert > ALERT_MAX_MINUTES)) {
    return `Alert must be between 0 and ${ALERT_MAX_MINUTES} minutes.`;
  }
  return null;
}

function atTime(start: Date, time: string): Date {
  const [hh, mm] = time.split(':').map(Number);
  const d = new Date(start);
  d.setHours(hh, mm, 0, 0);
  return d;
}

// One event document for a date. No time means all-day; a time means one hour unless endTime is set.
// An end time at or before the start rolls to the next day. Caller must validate first.
export function eventDoc(date: string, draft: EventDraft) {
  const day = parseISO(date);
  day.setHours(0, 0, 0, 0);
  const startsAt = draft.time ? atTime(day, draft.time) : day;
  const endDay = draft.endDate ? parseISO(draft.endDate) : day;
  const endsAt = draft.time
    ? atTime(endDay, draft.endTime ?? addHour(draft.time))
    : new Date(day.getTime() + 24 * 60 * 60 * 1000);
  if (draft.endDate && endsAt.getTime() <= startsAt.getTime()) {
    throw new Error('End must be after start.');
  }
  if (endsAt.getTime() <= startsAt.getTime()) endsAt.setTime(endsAt.getTime() + 24 * 60 * 60 * 1000);

  const notes = draft.notes?.trim();
  return {
    title: draft.title.trim(),
    startsAt,
    endsAt,
    allDay: !draft.time,
    kind: draft.kind || EVENT_KIND,
    ...(notes ? { notes } : {}),
    ...(draft.alert !== undefined ? { alert: draft.alert } : {}),
  };
}

// "07:30" -> "08:30", wrapping past midnight.
function addHour(time: string): string {
  const [hh, mm] = time.split(':').map(Number);
  return `${String((hh + 1) % 24).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function eventDate(event: Pick<DayEvent, 'startsAt'>): string {
  return format(event.startsAt, 'yyyy-MM-dd');
}

// Groups events by the calendar day they start on, earliest first inside each day.
export function groupEventsByDate(events: DayEvent[]): Map<string, DayEvent[]> {
  const map = new Map<string, DayEvent[]>();
  for (const event of events) {
    const date = eventDate(event);
    const list = map.get(date);
    if (list) list.push(event);
    else map.set(date, [event]);
  }
  for (const list of map.values()) list.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  return map;
}

// When the local alert for an event fires. Null when the event has no alert.
export function eventAlertFireAt(event: Pick<DayEvent, 'startsAt' | 'alert'>): Date | null {
  if (event.alert === undefined || event.alert === null) return null;
  return new Date(event.startsAt.getTime() - event.alert * 60 * 1000);
}
