// Profile + generated days in Firestore: users/{uid} and users/{uid}/days/{yyyy-MM-dd}.
import { format } from 'date-fns';

import { DEPARTMENTS } from './departments.ts';
import { activeBlock, autoDaysToDrop, type DutyBlock } from './duty-blocks.ts';
import { collection, db, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc, writeBatch } from './firebase';
import { isPhHoliday } from './holidays-ph.ts';
import { generateDays, generateShifts, type Cycle, type Modifier, type Shift, type WeekendMode } from './rotation.ts';
import type { StatusColorOverrides } from './status-colors.ts';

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
  blocks?: DutyBlock[]; // dated duty blocks; absent on legacy single-rotation profiles
  statusColors?: StatusColorOverrides; // user color overrides; absent = defaults
};

export type DayStatus =
  | 'PRE'
  | 'DUTY'
  | 'POST'
  | 'AM'
  | 'PM'
  | 'OFF'
  | 'AVAILABLE'
  | 'ON_LEAVE'
  | 'LEAVE';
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

// Days a block generates, using its own department and rotation settings.
export function generateBlockDays(block: DutyBlock): { date: string; status: DayStatus; modifier?: Modifier }[] {
  const dept = DEPARTMENTS.find((d) => d.code === block.departmentCode);
  if (dept?.shiftMode) {
    return generateShifts({
      anchorDate: block.anchorDate,
      anchorShift: block.anchorShift ?? 'AM',
      endDate: block.endDate,
    });
  }
  if (!dept?.autoCycle) return [];
  return generateDays({
    anchorDate: block.anchorDate,
    anchorIndex: block.anchorIndex,
    cycle: block.cycle,
    endDate: block.endDate,
    weekendMode: block.weekendMode,
    isHoliday: isPhHoliday,
  });
}

// Saves the profile and regenerates days from anchorDate on.
// Manual days are never touched; auto days from anchorDate on are replaced.
export async function saveRotation(uid: string, profile: Profile): Promise<number> {
  const generated = generateBlockDays({
    id: 'active',
    departmentCode: profile.departmentCode,
    startDate: profile.anchorDate,
    endDate: profile.rotationEnd,
    cycle: profile.cycle,
    weekendMode: profile.weekendMode,
    anchorDate: profile.anchorDate,
    anchorIndex: profile.anchorIndex,
    ...(profile.anchorShift ? { anchorShift: profile.anchorShift } : {}),
  });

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

// Writes a new or edited duty block, then regenerates only that block's days.
// The profile's top-level fields follow the active block so legacy readers keep working.
// History before the active block's start is never deleted.
export async function saveDutyBlock(uid: string, blocks: DutyBlock[], base: Profile): Promise<number> {
  const active = activeBlock(blocks, format(new Date(), 'yyyy-MM-dd')) ?? blocks[blocks.length - 1];
  if (!active) throw new Error('No duty block to save');

  const existing = await loadDays(uid);
  const manual = new Set(existing.filter((e) => e.day.source === 'manual').map((e) => e.date));
  const profile: Profile = {
    ...base,
    blocks,
    departmentCode: active.departmentCode,
    rotationEnd: active.endDate,
    weekendMode: active.weekendMode,
    cycle: active.cycle,
    anchorDate: active.anchorDate,
    anchorIndex: active.anchorIndex,
    ...(active.anchorShift ? { anchorShift: active.anchorShift } : {}),
  };

  const saved = await saveRotation(uid, profile);

  // Future blocks (department switches mid-year) get their days now without touching the rest.
  const writes: { date: string; day: DayDoc }[] = [];
  for (const block of blocks) {
    if (block.id === active.id) continue;
    for (const g of generateBlockDays(block)) {
      if (manual.has(g.date)) continue;
      writes.push({ date: g.date, day: { status: g.status, source: 'auto', ...(g.modifier ? { modifier: g.modifier } : {}) } });
    }
  }
  for (let i = 0; i < writes.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    for (const w of writes.slice(i, i + BATCH_LIMIT)) {
      batch.set(doc(db, 'users', uid, 'days', w.date), w.day);
    }
    await batch.commit();
  }
  return saved + writes.length;
}

// Persists custom status identifier colors on the profile document.
export async function saveStatusColors(uid: string, colors: StatusColorOverrides): Promise<void> {
  await updateDoc(doc(db, 'users', uid), { statusColors: colors });
}

// Writes many day docs at once (shift-cycle-forward edits).
export async function setDayStatuses(uid: string, entries: { date: string; day: DayDoc }[]): Promise<void> {
  for (let i = 0; i < entries.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    for (const e of entries.slice(i, i + BATCH_LIMIT)) {
      batch.set(doc(db, 'users', uid, 'days', e.date), e.day);
    }
    await batch.commit();
  }
}

// Deletes one day's doc so that date renders empty (no shift dot or badge).
export async function clearDayStatus(uid: string, date: string): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'days', date));
}

// Deletes day docs for a list of dates (clear from this date forward).
export async function clearDayStatuses(uid: string, dates: string[]): Promise<void> {
  for (let i = 0; i < dates.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    for (const date of dates.slice(i, i + BATCH_LIMIT)) {
      batch.delete(doc(db, 'users', uid, 'days', date));
    }
    await batch.commit();
  }
}

// Removes a duty block from the profile and drops only the auto days it generated
// that no remaining block covers. Manual overrides and other blocks' history stay.
export async function deleteDutyBlock(
  uid: string,
  remaining: DutyBlock[],
  removed: DutyBlock,
  base: Profile,
): Promise<void> {
  const existing = await loadDays(uid);
  const stale = autoDaysToDrop(existing, removed, remaining);
  const active = activeBlock(remaining, format(new Date(), 'yyyy-MM-dd')) ?? remaining[remaining.length - 1];

  const profile: Profile = { ...base, blocks: remaining };
  delete profile.anchorShift;
  if (active) {
    profile.departmentCode = active.departmentCode;
    profile.rotationEnd = active.endDate;
    profile.weekendMode = active.weekendMode;
    profile.cycle = active.cycle;
    profile.anchorDate = active.anchorDate;
    profile.anchorIndex = active.anchorIndex;
    if (active.anchorShift) profile.anchorShift = active.anchorShift;
  }

  type Op = (b: ReturnType<typeof writeBatch>) => void;
  const ops: Op[] = [(b) => b.set(doc(db, 'users', uid), profile)];
  for (const date of stale) ops.push((b) => b.delete(doc(db, 'users', uid, 'days', date)));
  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    ops.slice(i, i + BATCH_LIMIT).forEach((op) => op(batch));
    await batch.commit();
  }
}
