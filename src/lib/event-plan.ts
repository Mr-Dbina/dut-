// Event rules and grouping. Pure, so it is unit tested; events.ts does the Firestore calls.
// Field names match isValidEvent in firestore.rules: title, startsAt, endsAt, allDay, kind, notes.
import { format, parseISO } from 'date-fns';

export type DayEvent = {
  id: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  allDay: boolean;
  kind: string;
  notes?: string;
};

export type EventDraft = { title: string; time?: string; notes?: string };

export const EVENT_KIND = 'personal';
export const EVENT_TITLE_MAX = 200;
export const EVENT_NOTES_MAX = 5000;
export const TIME_PATTERN = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

// Returns an error message, or null when the draft is valid.
export function validateEvent(draft: EventDraft): string | null {
  const title = draft.title.trim();
  if (!title) return 'Event needs a title.';
  if (title.length > EVENT_TITLE_MAX) return `Title must be ${EVENT_TITLE_MAX} characters or fewer.`;
  if (draft.time && !TIME_PATTERN.test(draft.time)) return 'Time must be HH:mm (24-hour).';
  if (draft.notes && draft.notes.length > EVENT_NOTES_MAX) return `Note must be ${EVENT_NOTES_MAX} characters or fewer.`;
  return null;
}

// One event document for a date. No time means all-day; a time means a one-hour block.
// Caller must validate first.
export function eventDoc(date: string, draft: EventDraft) {
  const startsAt = parseISO(date);
  if (draft.time) {
    const [hh, mm] = draft.time.split(':').map(Number);
    startsAt.setHours(hh, mm, 0, 0);
  } else {
    startsAt.setHours(0, 0, 0, 0);
  }
  const endsAt = new Date(startsAt.getTime() + (draft.time ? 60 : 24 * 60) * 60 * 1000);
  const notes = draft.notes?.trim();
  return {
    title: draft.title.trim(),
    startsAt,
    endsAt,
    allDay: !draft.time,
    kind: EVENT_KIND,
    ...(notes ? { notes } : {}),
  };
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
