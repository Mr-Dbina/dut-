// Pure day helpers: a manual override doc and one date's auto status from the saved profile.
// Kept out of schedule.ts so unit tests never load Firebase.
import { DEPARTMENTS } from './departments.ts';
import { isPhHoliday } from './holidays-ph.ts';
import { generateDays, generateShifts } from './rotation.ts';
import type { DayDoc, DayStatus, Profile } from './schedule.ts';

export function manualDay(status: DayStatus): DayDoc {
  return { status, source: 'manual' };
}

// Status the rotation gives one date. OFF when the date is outside the rotation or the
// department does not generate that day (weekend/holiday off, or no auto cycle).
export function autoDayFor(profile: Profile, date: string): DayDoc {
  const off: DayDoc = { status: 'OFF', source: 'auto' };
  const dept = DEPARTMENTS.find((d) => d.code === profile.departmentCode);
  if (!dept || date < profile.anchorDate || date > profile.rotationEnd) return off;

  const generated = dept.shiftMode
    ? generateShifts({ anchorDate: profile.anchorDate, anchorShift: profile.anchorShift ?? 'AM', endDate: date })
    : dept.autoCycle
      ? generateDays({
          anchorDate: profile.anchorDate,
          anchorIndex: profile.anchorIndex,
          cycle: profile.cycle,
          endDate: date,
          weekendMode: profile.weekendMode,
          isHoliday: isPhHoliday,
        })
      : [];

  const hit = generated.find((g) => g.date === date);
  if (!hit) return off;
  const modifier = 'modifier' in hit ? hit.modifier : undefined;
  return { status: hit.status, source: 'auto', ...(modifier ? { modifier } : {}) };
}
