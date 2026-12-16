/// <reference types="node" />
// Run: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { STATUS_COLORS, statusOptions } from '../constants/status.ts';
import { eventDate, eventDoc, groupEventsByDate, validateEvent, type DayEvent } from './event-plan.ts';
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
  for (const s of statusOptions(undefined)) assert.ok(STATUS_COLORS[s]);
  for (const s of statusOptions('amPm')) assert.ok(STATUS_COLORS[s]);
});

test('every status has a distinct dot color', () => {
  const all: DayStatus[] = ['PRE', 'DUTY', 'POST', 'AM', 'PM', 'OFF', 'AVAILABLE', 'ON_LEAVE'];
  const colors = all.map((s) => STATUS_COLORS[s]);
  assert.equal(new Set(colors).size, colors.length);
  for (const c of colors) assert.match(c, /^#[0-9A-F]{6}$/);
});
