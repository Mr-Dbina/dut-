/// <reference types="node" />
// Run: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { DutyBlock } from './duty-blocks.ts';
import type { DayEvent } from './event-plan.ts';
import type { DayDoc, DayStatus } from './schedule.ts';
import { dutyStateAt, planWidget, truncate, WIDGET_DAYS, type WidgetSchedule } from './widget-plan.ts';

const block: DutyBlock = {
  id: 'a',
  departmentCode: 'IM',
  startDate: '2026-12-01',
  endDate: '2027-12-31',
  cycle: { pre: 1, duty: 1, post: 1 },
  weekendMode: 'continuous',
  anchorDate: '2026-12-01',
  anchorIndex: 0,
};

const schedule = (days: Record<string, DayStatus | DayDoc>, extra: Partial<WidgetSchedule> = {}): WidgetSchedule => ({
  days: Object.entries(days).map(([date, d]) => ({ date, day: typeof d === 'string' ? { status: d, source: 'auto' } : d })),
  blocks: [block],
  events: [],
  ...extra,
});
const at = (s: WidgetSchedule, time: string) => dutyStateAt(s, new Date(time));

const am = schedule({ '2027-03-09': 'PRE', '2027-03-10': 'AM', '2027-03-11': 'POST', '2027-03-12': 'PRE', '2027-03-13': 'PM' });

test('AM duty at 13:00 is on duty 07:00 to 19:00', () => {
  const s = at(am, '2027-03-10T13:00');
  assert.equal(s.status, 'ON DUTY');
  assert.equal(s.badge, 'AM');
  assert.equal(s.line, '07:00–19:00');
  assert.deepEqual([s.start, s.end], ['2027-03-10T07:00', '2027-03-10T19:00']);
  assert.equal(s.next, 'Sat, Mar 13 · PM');
  assert.equal(s.rotation, 'Internal Medicine');
  assert.equal(s.fullDate, 'Wednesday, March 10, 2027');
});

test('the night before a duty and the morning of it are pre duty', () => {
  assert.deepEqual([at(am, '2027-03-09T20:00').status, at(am, '2027-03-09T20:00').line], ['PRE DUTY', 'Starts tomorrow 07:00']);
  assert.deepEqual([at(am, '2027-03-10T06:59').status, at(am, '2027-03-10T06:59').line], ['PRE DUTY', 'Starts today 07:00']);
  // No PRE day in the rotation: the evening still warns, the daytime does not.
  const off = schedule({ '2027-03-09': 'OFF', '2027-03-10': 'AM' });
  assert.equal(at(off, '2027-03-09T17:59').status, 'DAY OFF');
  assert.equal(at(off, '2027-03-09T18:00').status, 'PRE DUTY');
});

test('two PRE days name the weekday of the duty', () => {
  const s = at(schedule({ '2027-03-08': 'PRE', '2027-03-09': 'PRE', '2027-03-10': 'DUTY' }), '2027-03-08T10:00');
  assert.deepEqual([s.status, s.line], ['PRE DUTY', 'Starts Wed 07:00']);
});

test('the day after a duty is from duty with the next duty', () => {
  const s = at(am, '2027-03-11T09:00');
  assert.deepEqual([s.status, s.badge, s.line, s.next], ['FROM DUTY', '', 'Rest today', 'Sat, Mar 13 · PM']);
  assert.equal(at(am, '2027-03-10T19:00').status, 'FROM DUTY'); // right after the shift ends
});

test('a PM shift stays on duty past midnight until 07:00, across a year end', () => {
  const pm = schedule({ '2026-12-31': 'PM', '2027-01-01': 'POST' });
  assert.equal(at(pm, '2026-12-31T18:59').line, 'Starts today 19:00');
  assert.equal(at(pm, '2026-12-31T19:00').status, 'ON DUTY');
  const s = at(pm, '2027-01-01T06:59');
  assert.deepEqual([s.status, s.badge, s.end, s.next, s.date], ['ON DUTY', 'PM', '2027-01-01T07:00', '', 'Fri, Jan 1']);
  assert.equal(at(pm, '2027-01-01T07:00').status, 'FROM DUTY');
});

test('a 24-hour duty runs to 07:00 the next day, across a month end', () => {
  const s = at(schedule({ '2027-02-28': 'DUTY', '2027-03-01': 'POST' }), '2027-03-01T03:00');
  assert.deepEqual([s.status, s.badge, s.start, s.end], ['ON DUTY', '24H', '2027-02-28T07:00', '2027-03-01T07:00']);
});

test('a 12-hour duty runs 12 hours from its own start time, also past midnight', () => {
  const shift = (dutyStart?: string) =>
    schedule({ '2027-03-10': 'DUTY', '2027-03-11': 'POST' }, { blocks: [{ ...block, dutyShift: '12H', ...(dutyStart ? { dutyStart } : {}) }] });
  const s = at(shift(), '2027-03-10T09:00');
  assert.deepEqual([s.status, s.badge, s.line], ['ON DUTY', '12H', '07:00–19:00']);
  assert.equal(at(shift('07:30'), '2027-03-10T07:15').line, 'Starts today 07:30');
  assert.equal(at(shift('07:30'), '2027-03-10T07:30').status, 'ON DUTY');
  assert.deepEqual([at(shift('20:00'), '2027-03-11T07:59').status, at(shift('20:00'), '2027-03-11T08:00').status], ['ON DUTY', 'FROM DUTY']);
  assert.ok(planWidget(shift('07:30'), new Date('2027-03-10T06:00')).some((p) => p.from === '2027-03-10T07:30' && p.status === 'ON DUTY'));
});

test('office duty uses office hours and no badge', () => {
  const s = at(schedule({ '2027-03-10': 'DUTY' }, { blocks: [{ ...block, pattern: 'office' }] }), '2027-03-10T09:00');
  assert.deepEqual([s.status, s.badge, s.line], ['ON DUTY', '', '08:00–17:00']);
});

test('off and leave days are day off; no upcoming duty leaves next empty', () => {
  const days = schedule({ '2027-03-09': 'OFF', '2027-03-10': 'LEAVE' });
  assert.deepEqual([at(days, '2027-03-09T12:00').status, at(days, '2027-03-09T12:00').next], ['DAY OFF', '']);
  assert.equal(at(days, '2027-03-10T12:00').line, 'On leave');
});

test('a pre duty on a holiday or Sunday is pre duty, as the app shows it', () => {
  const holiday = schedule({ '2027-01-01': { status: 'PRE', source: 'auto', modifier: 'OFF' }, '2027-01-02': 'AM' });
  const s = at(holiday, '2027-01-01T13:59');
  assert.deepEqual([s.status, s.badge, s.line], ['PRE DUTY', 'AM', 'Starts tomorrow 07:00']);
  assert.equal(s.week.find((d) => d.today)?.kind, 'side');
  assert.equal(planWidget(holiday, new Date('2027-01-01T13:59')).find((p) => p.from === '2027-01-01T00:00')?.then, 'ON DUTY');
});

test('the week strip marks today, duty days and the days around them', () => {
  const { week } = at(am, '2027-03-10T13:00');
  assert.equal(week.map((d) => d.letter + d.num).join(' '), 'S7 M8 T9 W10 T11 F12 S13');
  assert.deepEqual(week.map((d) => d.kind), ['', '', 'side', 'duty', 'side', 'side', 'duty']);
  assert.deepEqual(week.filter((d) => d.today).map((d) => d.num), ['10']);
});

test('reminders for today and tomorrow show; other events and days do not', () => {
  const event = (title: string, start: string, kind = 'reminder', allDay = false): DayEvent => ({
    id: title,
    title,
    startsAt: new Date(start),
    endsAt: new Date(start),
    allDay,
    kind,
  });
  const events = [
    event('Bring ID', '2027-03-11T00:00', 'reminder', true),
    event('Endorse', '2027-03-10T14:00'),
    event('Dinner', '2027-03-10T20:00', 'personal'),
    event('Later', '2027-03-12T08:00'),
  ];
  assert.equal(at({ ...am, events }, '2027-03-10T13:00').remember, '14:00 Endorse · Tomorrow Bring ID');
  assert.equal(at(am, '2027-03-10T13:00').remember, '');
});

test('long names end with an ellipsis', () => {
  assert.equal(at({ ...am, blocks: [{ ...block, departmentCode: 'REHAB' }] }, '2027-03-10T13:00').rotation, 'Physical Medicine & Reha…');
  assert.equal(at({ ...am, blocks: [{ ...block, departmentCode: 'OBGYN' }] }, '2027-03-10T13:00').rotation, 'Obstetrics and Gynecology');
  assert.equal(truncate('Short', 24), 'Short');
});

test('planWidget gives every change time the state that applies from then on', () => {
  const plan = planWidget(am, new Date('2027-03-10T13:00'));
  const day = plan.filter((s) => s.from.startsWith('2027-03-10')).map((s) => [s.from.slice(11), s.status, s.then]);
  assert.deepEqual(day, [
    ['00:00', 'PRE DUTY', 'ON DUTY'],
    ['07:00', 'ON DUTY', 'FROM DUTY'],
    ['18:00', 'ON DUTY', 'FROM DUTY'],
    ['19:00', 'FROM DUTY', 'PRE DUTY'],
  ]);
  assert.equal(plan[0].from, '2027-03-09T00:00');
  assert.equal(new Set(plan.map((s) => s.from.slice(0, 10))).size, WIDGET_DAYS);
  assert.equal(plan.at(-1)?.then, '');
});

test('planWidget is empty without a schedule', () => {
  assert.deepEqual(planWidget(schedule({}), new Date('2027-03-10T13:00')), []);
});
