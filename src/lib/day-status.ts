// Pure day helpers: a manual override doc and one date's auto status from the saved profile.
// Kept out of schedule.ts so unit tests never load Firebase.
import { DEPARTMENTS } from './departments.ts';
import { blockForDate, normalizeBlocks, workedStatus } from './duty-blocks.ts';
import { isPhHoliday } from './holidays-ph.ts';
import { generateDays, generateOfficeDays, generateShifts } from './rotation.ts';
import type { DayDoc, DayStatus, Profile } from './schedule.ts';

export function manualDay(status: DayStatus): DayDoc {
  return { status, source: 'manual' };
}

// Profile for a user who skips setup: an empty calendar. 'NONE' matches no department, so no name shows.
export function emptyProfile(today: string, timezone: string): Profile {
  return {
    position: 'Other',
    departmentCode: 'NONE',
    timezone,
    reminderTime: '23:55',
    rotationEnd: today,
    weekendMode: 'continuous',
    cycle: { pre: 1, duty: 1, post: 1 },
    anchorDate: today,
    anchorIndex: 0,
    blocks: [],
  };
}

// Status the rotation gives one date. OFF when the date is outside every duty block or the
// department does not generate that day (weekend/holiday off, or no auto cycle).
// Legacy profiles have no blocks, so normalizeBlocks returns their single rotation.
export function autoDayFor(profile: Profile, date: string): DayDoc {
  const off: DayDoc = { status: 'OFF', source: 'auto' };
  const block = blockForDate(normalizeBlocks(profile), date);
  if (!block) return off;
  const dept = DEPARTMENTS.find((d) => d.code === block.departmentCode);
  if (!dept) return off;

  const generated = block.pattern === 'office'
    ? generateOfficeDays({ anchorDate: block.anchorDate, endDate: date })
    : dept.shiftMode
    ? generateShifts({ anchorDate: block.anchorDate, anchorShift: block.anchorShift ?? 'AM', endDate: date })
    : dept.autoCycle
      ? generateDays({
          anchorDate: block.anchorDate,
          anchorIndex: block.anchorIndex,
          cycle: block.cycle,
          endDate: date,
          weekendMode: block.weekendMode,
          isHoliday: isPhHoliday,
        })
      : [];

  const hit = generated.find((g) => g.date === date);
  if (!hit) return off;
  const modifier = 'modifier' in hit ? hit.modifier : undefined;
  return { status: workedStatus(hit.status, block), source: 'auto', ...(modifier ? { modifier } : {}) };
}
