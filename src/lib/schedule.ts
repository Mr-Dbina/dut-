// Profile + generated days in Firestore: users/{uid} and users/{uid}/days/{yyyy-MM-dd}.
import { DEPARTMENTS } from './departments.ts';
import { collection, db, doc, getDoc, getDocs, setDoc, updateDoc, writeBatch } from './firebase';
import { isPhHoliday } from './holidays-ph.ts';
import { generateDays, generateShifts, type Cycle, type Modifier, type Shift, type WeekendMode } from './rotation.ts';

export const POSITIONS = ['Clerk', 'Intern', 'Resident', 'Fellow', 'Consultant', 'Other'] as const;
export type Position = (typeof POSITIONS)[number];

export type Profile = {
  position: Position;
  departmentCode: string;
  timezone: string;
  reminderTime: string; // "HH:mm"
  rotationEnd: string; // yyyy-MM-dd
  weekendMode: WeekendMode;
  cycle: Cycle;
  anchorDate: string; // yyyy-MM-dd
  anchorIndex: number;
  anchorShift?: Shift; // 12-hour shift departments only
};

export type DayStatus = 'PRE' | 'DUTY' | 'POST' | 'AM' | 'PM' | 'OFF' | 'AVAILABLE' | 'ON_LEAVE';
export type DayDoc = { status: DayStatus; source: 'auto' | 'manual'; modifier?: Modifier; confirmed?: boolean };

const BATCH_LIMIT = 450; // Firestore allows 500 writes per batch.

export async function loadProfile(uid: string): Promise<Profile | null> {
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? (snap.data() as Profile) : null;
}

export async function loadDays(uid: string): Promise<{ date: string; day: DayDoc }[]> {
  const snap = await getDocs(collection(db, 'users', uid, 'days'));
  return snap.docs.map((d) => ({ date: d.id, day: d.data() as DayDoc })).sort((a, b) => a.date.localeCompare(b.date));
}

export async function confirmDay(uid: string, date: string): Promise<void> {
  await updateDoc(doc(db, 'users', uid, 'days', date), { confirmed: true });
}

// Writes one day (manual override or rotation reset). setDoc creates the doc when the date has none.
export async function setDayStatus(uid: string, date: string, day: DayDoc): Promise<void> {
  await setDoc(doc(db, 'users', uid, 'days', date), day);
}

// Saves the profile and regenerates days from anchorDate on.
// Manual days are never touched; auto days from anchorDate on are replaced.
export async function saveRotation(uid: string, profile: Profile): Promise<number> {
  const dept = DEPARTMENTS.find((d) => d.code === profile.departmentCode);
  const generated: { date: string; status: DayStatus; modifier?: Modifier }[] = dept?.shiftMode
    ? generateShifts({
        anchorDate: profile.anchorDate,
        anchorShift: profile.anchorShift ?? 'AM',
        endDate: profile.rotationEnd,
      })
    : dept?.autoCycle
      ? generateDays({
          anchorDate: profile.anchorDate,
          anchorIndex: profile.anchorIndex,
          cycle: profile.cycle,
          endDate: profile.rotationEnd,
          weekendMode: profile.weekendMode,
          isHoliday: isPhHoliday,
        })
      : [];

  const existing = await loadDays(uid);
  const manual = new Set(existing.filter((e) => e.day.source === 'manual').map((e) => e.date));
  const keep = new Set(generated.map((g) => g.date));
  const stale = existing.filter((e) => e.day.source === 'auto' && e.date >= profile.anchorDate && !keep.has(e.date));

  type Op = (b: ReturnType<typeof writeBatch>) => void;
  const ops: Op[] = [(b) => b.set(doc(db, 'users', uid), profile)];
  for (const s of stale) ops.push((b) => b.delete(doc(db, 'users', uid, 'days', s.date)));
  for (const g of generated) {
    if (manual.has(g.date)) continue;
    const data: DayDoc = { status: g.status, source: 'auto', ...(g.modifier ? { modifier: g.modifier } : {}) };
    ops.push((b) => b.set(doc(db, 'users', uid, 'days', g.date), data));
  }

  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    ops.slice(i, i + BATCH_LIMIT).forEach((op) => op(batch));
    await batch.commit();
  }
  return generated.length;
}
