/// <reference types="node" />
// Run: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CalendarPalettes, SHIFT_COLORS, calendarPalette } from '../constants/calendar.ts';
import { STATUS_COLORS } from '../constants/status.ts';
import {
  DEFAULT_LAYERS,
  DEFAULT_VIEW_MODE,
  MAX_DOTS,
  MAX_PILLS,
  VIEW_MODES,
  dayIndicators,
  eventTimeLabel,
  eventTimeRange,
  monthCells,
  monthLabel,
  searchDays,
  searchEvents,
  upcomingDays,
  yearMonths,
} from './calendar-view.ts';
import type { DayEvent } from './event-plan.ts';
import type { DayDoc } from './schedule.ts';

const event = (id: string, date: string, title: string, hh = 0, notes?: string): DayEvent => {
  const startsAt = new Date(`${date}T00:00:00`);
  startsAt.setHours(hh, 0, 0, 0);
  return {
    id,
    title,
    startsAt,
    endsAt: new Date(startsAt.getTime() + 60 * 60 * 1000),
    allDay: hh === 0,
    kind: 'personal',
    ...(notes ? { notes } : {}),
  };
};

const day = (date: string, status: DayDoc['status']): { date: string; day: DayDoc } => ({
  date,
  day: { status, source: 'auto' },
});

test('month cells start on Sunday and cover the whole month', () => {
  const cells = monthCells(new Date(2026, 11, 1));
  assert.equal(cells.length % 7, 0);
  assert.equal(cells[0].date, '2026-11-29'); // Sunday before Dec 1
  assert.equal(cells[0].outside, true);
  assert.ok(cells.some((c) => c.date === '2026-12-16' && !c.outside));
  assert.equal(cells.at(-1)?.date, '2027-01-02');
  assert.equal(cells.find((c) => c.date === '2026-12-01')?.dayOfMonth, 1);
  assert.equal(monthLabel(new Date(2026, 11, 1)), 'December 2026');
});

test('year overview lists twelve months in order', () => {
  const months = yearMonths(2026);
  assert.equal(months.length, 12);
  assert.deepEqual(months.map((m) => m.label)[0], 'Jan');
  assert.deepEqual(months.map((m) => m.label)[11], 'Dec');
  assert.equal(months[0].date.getMonth(), 0);
  assert.equal(months[11].date.getFullYear(), 2026);
});

test('four view modes are offered, List is the default', () => {
  assert.deepEqual(VIEW_MODES.map((v) => v.label), ['Compact', 'Stacked', 'Details', 'List']);
  assert.equal(DEFAULT_VIEW_MODE, 'list');
  assert.ok(VIEW_MODES.some((v) => v.mode === DEFAULT_VIEW_MODE));
});

test('day indicators: shift dot first, events after, capped at three', () => {
  const events = [{ title: 'A' }, { title: 'B' }, { title: 'C' }];
  const all = dayIndicators({ status: 'DUTY', events, layers: DEFAULT_LAYERS });
  assert.equal(all.dots.length, MAX_DOTS);
  assert.equal(all.dots[0], SHIFT_COLORS.DUTY);
  assert.equal(all.bars.length, MAX_DOTS);
  assert.equal(all.pills.length, MAX_PILLS);
  assert.deepEqual(all.pills[0], { label: 'DUTY', color: SHIFT_COLORS.DUTY });
  assert.equal(all.overflow, 2); // 4 items, 2 pills shown

  const noShift = dayIndicators({ status: 'DUTY', events: [{ title: 'A' }], layers: { shifts: false, events: true } });
  assert.deepEqual(noShift.dots, ['#0A84FF']);

  const noEvents = dayIndicators({ status: 'OFF', events: [{ title: 'A' }], layers: { shifts: true, events: false } });
  assert.deepEqual(noEvents.dots, [SHIFT_COLORS.OFF]);
  assert.equal(noEvents.overflow, 0);

  const empty = dayIndicators({ events: [], layers: DEFAULT_LAYERS });
  assert.deepEqual(empty.dots, []);
  assert.equal(empty.overflow, 0);
});

test('event time labels read like Apple Calendar', () => {
  const timed = event('a', '2026-12-16', 'Rounds', 7);
  assert.equal(eventTimeLabel(timed), '7:00 AM');
  assert.equal(eventTimeRange(timed), '7:00 AM – 8:00 AM');
  const allDay = event('b', '2026-12-16', 'Leave');
  assert.equal(eventTimeLabel(allDay), 'All day');
  assert.equal(eventTimeRange(allDay), 'All day');
});

test('search matches event titles, notes and dates', () => {
  const events = [
    event('a', '2026-12-16', 'Ward rounds', 7, 'Auditorium 3'),
    event('b', '2026-12-17', 'Thesis defense'),
  ];
  assert.deepEqual(searchEvents(events, 'rounds').map((e) => e.id), ['a']);
  assert.deepEqual(searchEvents(events, 'auditorium').map((e) => e.id), ['a']);
  assert.deepEqual(searchEvents(events, '2026-12-17').map((e) => e.id), ['b']);
  assert.deepEqual(searchEvents(events, '   '), []);
});

test('search matches shift labels, codes and dates', () => {
  const days = [day('2026-12-16', 'POST'), day('2026-12-17', 'PRE'), day('2026-12-18', 'OFF')];
  assert.deepEqual(searchDays(days, 'from').map((d) => d.date), ['2026-12-16']);
  assert.deepEqual(searchDays(days, 'post').map((d) => d.date), ['2026-12-16']);
  assert.deepEqual(searchDays(days, 'pre').map((d) => d.date), ['2026-12-17']);
  assert.deepEqual(searchDays(days, 'off duty').map((d) => d.date), ['2026-12-18']);
  assert.deepEqual(searchDays(days, '2026-12-18').map((d) => d.date), ['2026-12-18']);
  assert.deepEqual(searchDays(days, ''), []);
});

test('upcoming days merge shifts and events from today on', () => {
  const days = [day('2026-12-15', 'POST'), day('2026-12-16', 'DUTY'), day('2026-12-18', 'PRE')];
  const eventsByDate = new Map([['2026-12-17', [event('a', '2026-12-17', 'Rounds', 7)]]]);
  const upcoming = upcomingDays(days, eventsByDate, '2026-12-16');
  assert.deepEqual(upcoming.map((u) => u.date), ['2026-12-16', '2026-12-17', '2026-12-18']);
  assert.equal(upcoming[0].day?.status, 'DUTY');
  assert.equal(upcoming[1].day, undefined);
  assert.equal(upcoming[1].events.length, 1);
  assert.equal(upcomingDays(days, eventsByDate, '2026-12-16', 2).length, 2);
});

test('approved shift status palette is wired to the calendar', () => {
  assert.deepEqual(
    { PRE: SHIFT_COLORS.PRE, DUTY: SHIFT_COLORS.DUTY, POST: SHIFT_COLORS.POST, OFF: SHIFT_COLORS.OFF },
    { PRE: '#FFB0C4', DUTY: '#F0476F', POST: '#B84B60', OFF: '#858596' },
  );
  for (const [status, color] of Object.entries(SHIFT_COLORS)) {
    assert.match(color, /^#[0-9A-F]{6}$/);
    assert.equal(STATUS_COLORS[status as keyof typeof STATUS_COLORS], color);
  }
});

test('every shift color stays readable on OLED black', () => {
  const contrast = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) / 0.05;
  };
  for (const [status, color] of Object.entries(SHIFT_COLORS)) {
    assert.ok(contrast(color) >= 4.0, `${status} (${color}) must stay readable on black`);
  }
});

test('light and dark palettes use the approved black-and-white tokens', () => {
  assert.equal(calendarPalette('dark'), CalendarPalettes.dark);
  assert.equal(calendarPalette('light'), CalendarPalettes.light);
  assert.equal(calendarPalette(null), CalendarPalettes.light);

  assert.equal(CalendarPalettes.dark.canvas, '#000000');
  assert.equal(CalendarPalettes.dark.card, '#1C1C1E');
  assert.equal(CalendarPalettes.dark.elevated, '#2C2C2E');
  assert.equal(CalendarPalettes.dark.label, '#FFFFFF');
  assert.equal(CalendarPalettes.dark.today, '#FF453A');

  assert.equal(CalendarPalettes.light.canvas, '#FFF1F4');
  assert.equal(CalendarPalettes.light.card, '#FFFFFF');
  assert.equal(CalendarPalettes.light.elevated, '#FFE4EA');
  assert.equal(CalendarPalettes.light.label, '#000000');
  assert.equal(CalendarPalettes.light.today, '#FF3B30');
});
