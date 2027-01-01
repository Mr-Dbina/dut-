/// <reference types="node" />
// Run: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { STATUS_COLORS, statusOptions } from '../constants/status.ts';
import {
  ALERT_OPTIONS,
  alertLabel,
  eventAlertFireAt,
  eventDate,
  eventDoc,
  groupEventsByDate,
  validateEvent,
  type DayEvent,
} from './event-plan.ts';
import type { DayStatus } from './schedule.ts';

const at = (date: string, hh = 0, mm = 0): Date => {
  const d = new Date(`${date}T00:00:00`);
  d.setHours(hh, mm, 0, 0);
  return d;
};

const event = (id: string, date: string, title: string, hh = 0): DayEvent => ({
  id,
  title,
  startsAt: at(date, hh),
  endsAt: at(date, hh + 1),
  allDay: hh === 0,
  kind: 'personal',
});

test('events group by their start date, earliest first', () => {
  const grouped = groupEventsByDate([
    event('b', '2026-12-17', 'Late', 18),
    event('a', '2026-12-16', 'Early'),
    event('c', '2026-12-17', 'Morning', 8),
  ]);
  assert.deepEqual([...grouped.keys()], ['2026-12-17', '2026-12-16']);
  assert.deepEqual(grouped.get('2026-12-17')?.map((e) => e.id), ['c', 'b']);
  assert.deepEqual(grouped.get('2026-12-16')?.map((e) => e.id), ['a']);
  assert.equal(grouped.get('2026-12-18'), undefined);
  assert.equal(eventDate(event('a', '2026-12-16', 'Early')), '2026-12-16');
});

test('event drafts reject empty, oversized and malformed input', () => {
  assert.equal(validateEvent({ title: '  ' }), 'Event needs a title.');
  assert.equal(validateEvent({ title: 'x'.repeat(201) }), 'Title must be 200 characters or fewer.');
  assert.equal(validateEvent({ title: 'Ward rounds', time: '7am' }), 'Time must be HH:mm (24-hour).');
  assert.equal(validateEvent({ title: 'Ward rounds', time: '24:00' }), 'Time must be HH:mm (24-hour).');
  assert.equal(validateEvent({ title: 'Ward rounds', notes: 'x'.repeat(5001) }), 'Note must be 5000 characters or fewer.');
  assert.equal(validateEvent({ title: 'Ward rounds' }), null);
  assert.equal(validateEvent({ title: 'Ward rounds', time: '07:30' }), null);
});

test('event docs are all-day by default and one hour when a time is given', () => {
  const allDay = eventDoc('2026-12-16', { title: '  Thesis defense ' });
  assert.equal(allDay.title, 'Thesis defense');
  assert.equal(allDay.allDay, true);
  assert.equal(allDay.kind, 'personal');
  assert.equal(allDay.startsAt.getTime(), at('2026-12-16').getTime());
  assert.equal(allDay.endsAt.getTime(), at('2026-12-17').getTime());
  assert.equal('notes' in allDay, false);

  const timed = eventDoc('2026-12-16', { title: 'Grand rounds', time: '07:30', notes: 'Auditorium' });
  assert.equal(timed.allDay, false);
  assert.equal(timed.startsAt.getHours(), 7);
  assert.equal(timed.startsAt.getMinutes(), 30);
  assert.equal(timed.endsAt.getTime() - timed.startsAt.getTime(), 60 * 60 * 1000);
  assert.equal(timed.notes, 'Auditorium');
});

test('legend matches the department: cycle statuses or AM/PM shifts', () => {
  assert.deepEqual(statusOptions(undefined), ['PRE', 'DUTY', 'POST', 'OFF']);
  assert.deepEqual(statusOptions('amPm'), ['AM', 'PM', 'OFF']);
  assert.deepEqual(statusOptions(undefined, 'AM'), ['PRE', 'AM', 'PM', 'POST', 'OFF']);
  assert.deepEqual(statusOptions(undefined, '12H'), ['PRE', 'DUTY', 'POST', 'OFF']);
  for (const s of statusOptions(undefined)) assert.ok(STATUS_COLORS[s]);
  for (const s of statusOptions('amPm')) assert.ok(STATUS_COLORS[s]);
});

test('event drafts support end time, kind and alert with range checks', () => {
  assert.equal(validateEvent({ title: 'Rounds', endTime: '8am' }), 'End time must be HH:mm (24-hour).');
  assert.equal(validateEvent({ title: 'Rounds', endTime: '09:00' }), 'An all-day event cannot have an end time.');
  assert.equal(validateEvent({ title: 'Rounds', time: '07:00', endTime: '09:00' }), null);
  assert.equal(validateEvent({ title: 'Rounds', alert: -1 }), 'Alert must be between 0 and 40320 minutes.');
  assert.equal(validateEvent({ title: 'Rounds', alert: 40321 }), 'Alert must be between 0 and 40320 minutes.');
  assert.equal(validateEvent({ title: 'Rounds', alert: 0 }), null);
});

test('event docs honor end time, next-day wrap, kind and alert', () => {
  const timed = eventDoc('2026-12-16', { title: 'Grand rounds', time: '07:30', endTime: '09:00', kind: 'reminder', alert: 30 });
  assert.equal(timed.startsAt.getHours(), 7);
  assert.equal(timed.endsAt.getHours(), 9);
  assert.equal(timed.kind, 'reminder');
  assert.equal(timed.alert, 30);
  assert.equal(timed.allDay, false);

  const overnight = eventDoc('2026-12-16', { title: 'Night shift', time: '22:00', endTime: '06:00' });
  assert.equal(overnight.endsAt.getHours(), 6);
  assert.equal(overnight.endsAt.getDate(), 17);

  const allDay = eventDoc('2026-12-16', { title: 'Leave' });
  assert.equal(allDay.alert, undefined);
});

test('event drafts support a multi-day end date', () => {
  assert.equal(validateEvent({ title: 'Trip', time: '07:00', endDate: '12/17' }), 'End date must be yyyy-MM-dd.');
  assert.equal(validateEvent({ title: 'Trip', endDate: '2026-12-17' }), 'An all-day event cannot have an end date.');
  assert.equal(validateEvent({ title: 'Trip', time: '07:00', endDate: '2026-12-17', endTime: '09:00' }), null);
  const multi = eventDoc('2026-12-16', { title: 'Trip', time: '07:00', endDate: '2026-12-17', endTime: '09:00' });
  assert.equal(multi.startsAt.getDate(), 16);
  assert.equal(multi.endsAt.getDate(), 17);
  assert.equal(multi.endsAt.getHours(), 9);
  assert.throws(() => eventDoc('2026-12-16', { title: 'Trip', time: '07:00', endDate: '2026-12-16', endTime: '06:00' }));
});

test('event alerts fire the configured minutes before the start', () => {
  const timed = eventDoc('2026-12-16', { title: 'Rounds', time: '07:30', alert: 30 });
  const fireAt = eventAlertFireAt({ startsAt: timed.startsAt, alert: timed.alert });
  assert.equal(fireAt?.getHours(), 7);
  assert.equal(fireAt?.getMinutes(), 0);
  assert.equal(eventAlertFireAt({ startsAt: timed.startsAt }), null);
  assert.equal(alertLabel(30), '30 minutes before');
  assert.equal(alertLabel(null), 'None');
  assert.equal(alertLabel(1440), '1 day before');
  assert.equal(alertLabel(5), '5 minutes before');
  assert.ok(ALERT_OPTIONS.some((o) => o.minutes === null));
});

test('every status has a distinct dot color', () => {
  const all: DayStatus[] = ['PRE', 'DUTY', 'POST', 'AM', 'PM', 'OFF', 'AVAILABLE', 'ON_LEAVE'];
  const colors = all.map((s) => STATUS_COLORS[s]);
  assert.equal(new Set(colors).size, colors.length);
  for (const c of colors) assert.match(c, /^#[0-9A-F]{6}$/);
});
