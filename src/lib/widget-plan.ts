// What the home screen widget shows per day. Pure, so it is unit tested; duty-widget.android.tsx draws it.
import { addDays, format, parseISO } from 'date-fns';

import { dayHours, MODIFIER_LABELS, STATUS_LABELS } from '../constants/status.ts';
import { blockForDate, type DutyBlock } from './duty-blocks.ts';
import type { DayDoc, DayStatus } from './schedule.ts';

// start and hours are '' on days without duty hours.
export type WidgetEntry = { date: string; label: string; start: string; hours: string; color: string };

// The widget picks today's entry by itself, so it stays right this many days without opening the app.
export const WIDGET_DAYS = 60;

export function planWidget(
  days: { date: string; day: DayDoc }[],
  blocks: DutyBlock[],
  colors: Record<DayStatus, string>,
  today: string,
): WidgetEntry[] {
  const byDate = new Map(days.map((d) => [d.date, d.day]));
  return Array.from({ length: WIDGET_DAYS }, (_, i) => {
    const date = format(addDays(parseISO(today), i), 'yyyy-MM-dd');
    const day = byDate.get(date);
    if (!day) return { date, label: 'No duty today', start: '', hours: '', color: colors.OFF };
    const hours = dayHours(day, blockForDate(blocks, date));
    const timed = hours.includes(' – ');
    return {
      date,
      label: day.modifier === 'OFF' ? MODIFIER_LABELS.OFF : STATUS_LABELS[day.status],
      start: timed ? hours.split(' – ')[0] : '',
      hours: timed ? hours : '',
      color: day.modifier === 'OFF' ? colors.OFF : colors[day.status],
    };
  });
}
