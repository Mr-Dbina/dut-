// Decides which day-before reminders to schedule. Pure, so it is unit tested; reminders.ts does the scheduling.
import { format, parseISO, subDays } from 'date-fns';

import { MODIFIER_LABELS, STATUS_LABELS } from '../constants/status.ts';
import type { DayDoc } from './schedule.ts';

export type PlannedReminder = { date: string; fireAt: Date; title: string; body: string };

// iOS keeps at most 64 pending local notifications; 30 leaves room and is rescheduled on every app open.
export const REMINDER_LIMIT = 30;

export function planReminders(
  days: { date: string; day: DayDoc }[],
  reminderTime: string, // "HH:mm", local time on the day BEFORE the status day
  now: Date,
  limit = REMINDER_LIMIT,
): PlannedReminder[] {
  const [hh, mm] = reminderTime.split(':').map(Number);
  return days
    .filter((d) => !d.day.confirmed)
    .map((d) => {
      const fireAt = subDays(parseISO(d.date), 1);
      fireAt.setHours(hh, mm, 0, 0);
      const extra = d.day.modifier ? ` · ${MODIFIER_LABELS[d.day.modifier]}` : '';
      return {
        date: d.date,
        fireAt,
        title: `Tomorrow: ${STATUS_LABELS[d.day.status]}${extra}`,
        body: `${format(parseISO(d.date), 'EEE, MMM d')}. Tap to confirm.`,
      };
    })
    .filter((r) => r.fireAt > now)
    .sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime())
    .slice(0, limit);
}
