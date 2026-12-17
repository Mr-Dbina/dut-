// Personal day events in Firestore: users/{uid}/events/{eventId}.
// Schema is fixed by isValidEvent in firestore.rules, so dates are stored as timestamps there.
import { EVENT_KIND, eventDoc, validateEvent, type DayEvent, type EventDraft } from './event-plan.ts';
import { collection, db, deleteDoc, doc, getDocs, setDoc, Timestamp } from './firebase';

type EventData = {
  title: string;
  startsAt: { toDate: () => Date };
  endsAt: { toDate: () => Date };
  allDay: boolean;
  kind: string;
  notes?: string;
  alert?: number;
};

function fromData(id: string, data: EventData): DayEvent {
  return {
    id,
    title: data.title,
    startsAt: data.startsAt.toDate(),
    endsAt: data.endsAt.toDate(),
    allDay: data.allDay,
    kind: data.kind,
    ...(data.notes ? { notes: data.notes } : {}),
    ...(typeof data.alert === 'number' ? { alert: data.alert } : {}),
  };
}

export async function loadEvents(uid: string): Promise<DayEvent[]> {
  const snap = await getDocs(collection(db, 'users', uid, 'events'));
  return snap.docs.map((d) => fromData(d.id, d.data() as unknown as EventData));
}

// Creates an event when eventId is null, otherwise overwrites it (edit).
// Throws when the draft breaks a rule, so the UI can show the message.
export async function saveEvent(uid: string, eventId: string | null, date: string, draft: EventDraft): Promise<DayEvent> {
  const invalid = validateEvent(draft);
  if (invalid) throw new Error(invalid);
  const plain = eventDoc(date, draft);
  const ref = eventId ? doc(db, 'users', uid, 'events', eventId) : doc(collection(db, 'users', uid, 'events'));
  await setDoc(ref, {
    title: plain.title,
    startsAt: Timestamp.fromDate(plain.startsAt),
    endsAt: Timestamp.fromDate(plain.endsAt),
    allDay: plain.allDay,
    kind: plain.kind || EVENT_KIND,
    ...(plain.notes ? { notes: plain.notes } : {}),
    ...(plain.alert !== undefined ? { alert: plain.alert } : {}),
  });
  return { id: ref.id, ...plain };
}

export async function deleteEvent(uid: string, eventId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'events', eventId));
}
