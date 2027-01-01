/// <reference types="node" />
// Run: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dayHours } from '../constants/status.ts';
import { autoDayFor, manualDay } from './day-status.ts';
import {
  anchorFor,
  autoDaysToDrop,
  blockForDate,
  clearForwardDates,
  diffAutoDays,
  durationLabel,
  endDateFromDuration,
  normalizeBlocks,
  shiftCycleForward,
  truncateForNewBlock,
  upsertBlock,
  withoutDates,
  type DutyBlock,
} from './duty-blocks.ts';
import { generateOfficeDays } from './rotation.ts';
import type { Profile } from './schedule.ts';

const Q3 = { pre: 1, duty: 1, post: 1 };

const block = (over: Partial<DutyBlock> = {}): DutyBlock => ({
  id: 'duty-a',
  departmentCode: 'IM',
  startDate: '2026-12-01',
  endDate: '2026-12-31',
  cycle: Q3,
  weekendMode: 'continuous',
  anchorDate: '2026-12-01',
  anchorIndex: 0,
  ...over,
});

test('legacy single-rotation profile reads as one duty block', () => {
  const legacy: Profile = {
    position: 'Resident',
    departmentCode: 'IM',
    timezone: 'Asia/Manila',
    reminderTime: '23:55',
    rotationEnd: '2026-12-31',
    weekendMode: 'continuous',
    cycle: Q3,
    anchorDate: '2026-12-16',
    anchorIndex: 2,
  };
  const blocks = normalizeBlocks(legacy);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].departmentCode, 'IM');
  assert.equal(blocks[0].startDate, '2026-12-16');
  assert.equal(blocks[0].endDate, '2026-12-31');
  assert.equal(blocks[0].anchorIndex, 2);
});

test('overlapping new block truncates the previous block to the day before', () => {
  const prev = block({ id: 'prev', departmentCode: 'IM', endDate: '2026-12-31' });
  const next = block({ id: 'next', departmentCode: 'GS', startDate: '2026-12-16', endDate: '2027-01-15' });
  const blocks = upsertBlock([prev], next);
  const truncated = blocks.find((b) => b.id === 'prev')!;
  assert.equal(truncated.endDate, '2026-12-15');
  assert.equal(truncated.departmentCode, 'IM');
  assert.equal(truncated.cycle.pre, 1); // earlier history untouched
  assert.equal(blocks.find((b) => b.id === 'next')!.startDate, '2026-12-16');
  assert.equal(blockForDate(blocks, '2026-12-15')!.departmentCode, 'IM');
  assert.equal(blockForDate(blocks, '2026-12-16')!.departmentCode, 'GS');
});

test('truncateForNewBlock leaves non-overlapping blocks alone', () => {
  const prev = block({ id: 'prev', endDate: '2026-12-10' });
  const next = block({ id: 'next', startDate: '2026-12-16', endDate: '2026-12-20' });
  assert.deepEqual(truncateForNewBlock([prev], next), [prev]);
});

test('editing an active block updates only that block', () => {
  const past = block({ id: 'past', departmentCode: 'IM', startDate: '2026-11-01', endDate: '2026-12-15' });
  const active = block({ id: 'active', departmentCode: 'GS', startDate: '2026-12-16', endDate: '2026-12-31' });
  const edited = { ...active, endDate: '2027-01-31' };
  const blocks = upsertBlock([past, active], edited);
  assert.deepEqual(blocks.find((b) => b.id === 'past'), past);
  assert.equal(blocks.find((b) => b.id === 'active')!.endDate, '2027-01-31');
});

test('duration → end date for presets and custom units', () => {
  assert.equal(endDateFromDuration('2027-01-01', { amount: 7, unit: 'days' }), '2027-01-07');
  assert.equal(endDateFromDuration('2027-01-01', { amount: 15, unit: 'days' }), '2027-01-15');
  assert.equal(endDateFromDuration('2027-01-01', { amount: 1, unit: 'months' }), '2027-02-01');
  assert.equal(endDateFromDuration('2027-01-01', { amount: 3, unit: 'months' }), '2027-04-01');
  assert.equal(endDateFromDuration('2027-01-01', { amount: 1, unit: 'years' }), '2028-01-01');
  assert.equal(endDateFromDuration('2026-12-31', { amount: 1, unit: 'days' }), '2026-12-31');
  assert.equal(endDateFromDuration('2027-01-01', { amount: 2, unit: 'months' }), '2027-03-01');
  assert.equal(endDateFromDuration('2027-01-01', { amount: 2, unit: 'years' }), '2029-01-01');
  assert.equal(durationLabel({ amount: 1, unit: 'months' }), '1 month');
  assert.equal(durationLabel({ amount: 7, unit: 'days' }), '7 days');
});

test('shift cycle forward starts on the selected date and keeps past dates unchanged', () => {
  const b = block();
  const shifted = shiftCycleForward(b, '2026-12-18', 'DUTY');
  assert.equal(shifted[0].date, '2026-12-18');
  assert.equal(shifted[0].status, 'DUTY');
  assert.equal(shifted[1].status, 'POST');
  assert.equal(shifted[2].status, 'PRE');
  assert.equal(shifted[shifted.length - 1].date, '2026-12-31');
  assert.ok(shifted.every((d) => d.date >= '2026-12-18'));
});

test('this day only override is a manual doc and does not shift other days', () => {
  const day = manualDay('LEAVE');
  assert.deepEqual(day, { status: 'LEAVE', source: 'manual' });
  assert.equal(shiftCycleForward(block(), '2026-12-18', 'DUTY').length > 1, true);
});

test('clear single day removes only that date entry', () => {
  const days = [
    { date: '2026-12-17', day: manualDay('DUTY') },
    { date: '2026-12-18', day: manualDay('LEAVE') },
    { date: '2026-12-19', day: manualDay('POST') },
  ];
  assert.deepEqual(withoutDates(days, ['2026-12-18']).map((d) => d.date), ['2026-12-17', '2026-12-19']);
});

test('clear from this date forward covers selected date through the block end only', () => {
  const b = block({ startDate: '2026-12-01', endDate: '2026-12-31' });
  const dates = clearForwardDates(b, '2026-12-29');
  assert.deepEqual(dates, ['2026-12-29', '2026-12-30', '2026-12-31']);
  assert.equal(clearForwardDates(b, '2026-11-20')[0], '2026-12-01');
  assert.deepEqual(clearForwardDates(b, '2027-01-01'), []);
});

test('deleting a duty block drops only its uncovered auto days, preserving manual and other history', () => {
  const removed = block({ id: 'a', startDate: '2026-12-01', endDate: '2026-12-10' });
  const other = block({ id: 'b', startDate: '2026-12-08', endDate: '2026-12-20' });
  const days = [
    { date: '2026-12-02', day: { status: 'DUTY' as const, source: 'auto' as const } }, // uncovered auto -> drop
    { date: '2026-12-05', day: { status: 'DUTY' as const, source: 'manual' as const } }, // manual -> keep
    { date: '2026-12-09', day: { status: 'DUTY' as const, source: 'auto' as const } }, // covered by other -> keep
    { date: '2026-12-15', day: { status: 'DUTY' as const, source: 'auto' as const } }, // outside removed -> keep
  ];
  assert.deepEqual(autoDaysToDrop(days, removed, [other]), ['2026-12-02']);
  assert.deepEqual(withoutDates(days, autoDaysToDrop(days, removed, [other])).map((d) => d.date), [
    '2026-12-05',
    '2026-12-09',
    '2026-12-15',
  ]);
});

test('explicit empty blocks list means no duty (after deleting the last block)', () => {
  const empty: Profile = {
    position: 'Resident',
    departmentCode: 'IM',
    timezone: 'Asia/Manila',
    reminderTime: '23:55',
    rotationEnd: '2026-12-31',
    weekendMode: 'continuous',
    cycle: Q3,
    anchorDate: '2026-12-16',
    anchorIndex: 2,
    blocks: [],
  };
  assert.deepEqual(normalizeBlocks(empty), []);
});

test('diffAutoDays writes only changed auto days, skips manual, drops stale from dropFrom', () => {
  const existing = [
    { date: '2026-01-01', day: { status: 'OFF' as const, source: 'auto' as const } }, // before dropFrom, not desired: kept
    { date: '2026-02-01', day: { status: 'DUTY' as const, source: 'auto' as const, confirmed: true } }, // unchanged
    { date: '2026-02-02', day: { status: 'PRE' as const, source: 'auto' as const } }, // changed
    { date: '2026-02-03', day: manualDay('LEAVE') }, // manual: untouched
    { date: '2026-02-09', day: { status: 'OFF' as const, source: 'auto' as const } }, // stale
  ];
  const desired = [
    { date: '2026-02-01', status: 'DUTY' as const },
    { date: '2026-02-02', status: 'POST' as const },
    { date: '2026-02-03', status: 'PRE' as const },
    { date: '2026-02-04', status: 'DUTY' as const },
  ];
  const { sets, deletes, next } = diffAutoDays(existing, desired, '2026-02-01');
  assert.deepEqual(sets.map((s) => s.date), ['2026-02-02', '2026-02-04']);
  assert.deepEqual(deletes, ['2026-02-09']);
  assert.deepEqual(next.map((n) => n.date), ['2026-01-01', '2026-02-01', '2026-02-02', '2026-02-03', '2026-02-04']);
  assert.equal(next[1].day.confirmed, true);
  assert.equal(next[3].day.source, 'manual');
});

test('diffAutoDays is a no-op when nothing changed', () => {
  const existing = [{ date: '2026-02-01', day: { status: 'DUTY' as const, source: 'auto' as const } }];
  const { sets, deletes } = diffAutoDays(existing, [{ date: '2026-02-01', status: 'DUTY' }], '2026-01-01');
  assert.equal(sets.length + deletes.length, 0);
});

// Office hours: Mon–Fri DUTY 8 AM – 5 PM, Sat & Sun OFF. Dec 1 2026 is a Tuesday.
test('office hours: Mon–Fri DUTY, Sat–Sun OFF, mid-week start', () => {
  const days = generateOfficeDays({ anchorDate: '2026-12-02', endDate: '2026-12-08' });
  assert.deepEqual(
    days.map((d) => `${d.date}:${d.status}`),
    [
      '2026-12-02:DUTY', // Wed
      '2026-12-03:DUTY',
      '2026-12-04:DUTY',
      '2026-12-05:OFF', // Sat
      '2026-12-06:OFF', // Sun
      '2026-12-07:DUTY', // Mon
      '2026-12-08:DUTY',
    ],
  );
});

test('office hours: weekend start still follows the real weekday', () => {
  const days = generateOfficeDays({ anchorDate: '2026-12-06', endDate: '2026-12-12' });
  assert.deepEqual(
    days.map((d) => d.status),
    ['OFF', 'DUTY', 'DUTY', 'DUTY', 'DUTY', 'DUTY', 'OFF'], // Sun … Sat
  );
});

test('office hours: autoDayFor reads the block pattern; hours show 8 AM – 5 PM', () => {
  const office = block({ startDate: '2026-12-05', anchorDate: '2026-12-05', pattern: 'office' });
  const p = { blocks: [office] } as Profile;
  assert.deepEqual(autoDayFor(p, '2026-12-05'), { status: 'OFF', source: 'auto' }); // Sat
  assert.deepEqual(autoDayFor(p, '2026-12-07'), { status: 'DUTY', source: 'auto' }); // Mon
  assert.equal(dayHours({ status: 'DUTY' }, office), '8:00 AM – 5:00 PM');
  assert.equal(dayHours({ status: 'DUTY' }), '7:00 AM – 7:00 AM next day (24 hrs)');
});

test('office hours: diffAutoDays writes weekday DUTY and weekend OFF over an old cycle, manual kept', () => {
  const existing = [
    { date: '2026-12-04', day: { status: 'PRE' as const, source: 'auto' as const } },
    { date: '2026-12-05', day: manualDay('LEAVE') },
  ];
  const desired = generateOfficeDays({ anchorDate: '2026-12-04', endDate: '2026-12-06' });
  const { sets, deletes } = diffAutoDays(existing, desired, '2026-12-04');
  assert.deepEqual(sets, [
    { date: '2026-12-04', day: { status: 'DUTY', source: 'auto' } },
    { date: '2026-12-06', day: { status: 'OFF', source: 'auto' } },
  ]);
  assert.deepEqual(deletes, []);
});

test('office hours: shift cycle forward is refused (no cycle to shift)', () => {
  assert.throws(() => shiftCycleForward(block({ pattern: 'office' }), '2026-12-07', 'DUTY'), /Edit this day only/);
});

test('new duty starting the same day replaces the old one, so nothing shows after its end date', () => {
  const old = block({ id: 'old', startDate: '2027-01-01', anchorDate: '2027-01-01', endDate: '2027-12-31' });
  const next = block({ id: 'next', departmentCode: 'OBGYN', startDate: '2027-01-01', anchorDate: '2027-01-01', endDate: '2027-02-28' });
  const blocks = upsertBlock([old], next);
  assert.deepEqual(blocks, [next]);
  assert.equal(blockForDate(blocks, '2027-02-28')!.departmentCode, 'OBGYN');
  assert.equal(blockForDate(blocks, '2027-03-01'), undefined);
  assert.deepEqual(upsertBlock(blocks, { ...next, endDate: '2027-02-10' }).map((b) => b.endDate), ['2027-02-10']);
});

test('saved duties sharing a start date read as the newest one only', () => {
  const old = block({ id: 'old', startDate: '2027-01-01', endDate: '2027-12-31' });
  const next = block({ id: 'next', departmentCode: 'OBGYN', startDate: '2027-01-01', endDate: '2027-02-28' });
  const past = block({ id: 'past', startDate: '2026-11-01', endDate: '2026-12-31' });
  assert.deepEqual(normalizeBlocks({ blocks: [past, old, next] } as unknown as Profile), [past, next]);
});

const statuses = (b: DutyBlock, dates: string[]) => dates.map((d) => autoDayFor({ blocks: [b] } as Profile, d).status);
const DEC_1_TO_6 = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'];

test('AM or PM duty alternates on the Duty days; the rotation stays', () => {
  assert.deepEqual(statuses(block(), DEC_1_TO_6), ['PRE', 'DUTY', 'POST', 'PRE', 'DUTY', 'POST']);
  assert.deepEqual(statuses(block({ dutyShift: 'AM' }), DEC_1_TO_6), ['PRE', 'AM', 'POST', 'PRE', 'PM', 'POST']);
  assert.deepEqual(statuses(block({ dutyShift: 'PM' }), DEC_1_TO_6), ['PRE', 'PM', 'POST', 'PRE', 'AM', 'POST']);
  assert.deepEqual(statuses(block({ dutyShift: 'AM', cycle: { pre: 1, duty: 2, post: 1 } }), DEC_1_TO_6), ['PRE', 'AM', 'PM', 'POST', 'PRE', 'AM']);
  // Sunday Dec 6 is skipped, so it must not use up a shift: Dec 2 AM, Dec 5 PM, Dec 9 AM.
  const noSunday = block({ dutyShift: 'AM', weekendMode: 'noSunday' });
  assert.deepEqual(statuses(noSunday, ['2026-12-02', '2026-12-05', '2026-12-06']), ['AM', 'PM', 'OFF']);
  const sunday = autoDayFor({ blocks: [block({ dutyShift: 'AM', weekendMode: 'noSunday', anchorIndex: 2 })] } as Profile, '2026-12-06');
  const plain = autoDayFor({ blocks: [block({ weekendMode: 'noSunday', anchorIndex: 2 })] } as Profile, '2026-12-06');
  assert.equal(sunday.modifier, plain.modifier);
  assert.deepEqual(statuses(block({ pattern: 'office', dutyShift: 'AM' }), ['2026-12-07']), ['DUTY']); // office hours are fixed
});

test('a duty saved as the old AM & PM rotation reads as a normal rotation with that shift', () => {
  const old = { ...block({ anchorShift: 'PM' }), pattern: 'amPm' } as unknown as DutyBlock;
  assert.deepEqual(normalizeBlocks({ blocks: [old] } as Profile), [block({ dutyShift: 'PM' })]);
  assert.deepEqual(statuses(old, DEC_1_TO_6.slice(0, 3)), ['PRE', 'PM', 'POST']);
});

test('from this date on: AM and PM alternate in the Duty place of the cycle; Emergency Medicine alternates', () => {
  const forward = (b: DutyBlock, s: 'AM' | 'PM' | 'DUTY' | 'PRE', last?: 'AM' | 'PM') =>
    shiftCycleForward(b, '2026-12-02', s, last).slice(0, 4).map((d) => d.status);
  assert.deepEqual(forward(block(), 'PM'), ['PM', 'POST', 'PRE', 'AM']);
  assert.deepEqual(forward(block({ dutyShift: 'AM' }), 'PM', 'PM'), ['PM', 'POST', 'PRE', 'AM']); // the picked shift wins
  assert.deepEqual(forward(block({ dutyShift: 'AM' }), 'PRE', 'AM'), ['PRE', 'PM', 'POST', 'PRE']); // carries on after AM
  assert.deepEqual(forward(block({ dutyShift: '12H' }), 'PRE', 'AM'), ['PRE', 'DUTY', 'POST', 'PRE']);
  assert.deepEqual(forward(block({ dutyShift: 'AM' }), 'PRE'), ['PRE', 'AM', 'POST', 'PRE']);
  assert.deepEqual(forward(block({ dutyShift: 'AM' }), 'DUTY'), ['DUTY', 'POST', 'PRE', 'DUTY']);
  assert.deepEqual(forward(block({ departmentCode: 'EM' }), 'PM'), ['PM', 'AM', 'PM', 'AM']);
});

test('12-hour duty: hours from its own start time, never AM or PM', () => {
  assert.deepEqual(statuses(block({ dutyShift: '12H' }), DEC_1_TO_6), ['PRE', 'DUTY', 'POST', 'PRE', 'DUTY', 'POST']);
  const hours = (dutyStart?: string) => dayHours({ status: 'DUTY' }, block({ dutyShift: '12H', dutyStart }));
  assert.equal(hours(), '7:00 AM – 7:00 PM (12 hrs)');
  assert.equal(hours('07:30'), '7:30 AM – 7:30 PM (12 hrs)');
  assert.equal(hours('20:00'), '8:00 PM – 8:00 AM (12 hrs)');
});

test('Pre-Duty start comes from the duty block, with a default for older blocks', () => {
  assert.equal(dayHours({ status: 'PRE' }, block()), 'Starts 7:00 AM');
  assert.equal(dayHours({ status: 'PRE' }, block({ preStart: '08:30' })), 'Starts 8:30 AM');
  assert.equal(dayHours({ status: 'PRE' }, block({ preStart: '00:05' })), 'Starts 12:05 AM');
  assert.equal(dayHours({ status: 'PRE', modifier: 'OFF' }, block({ preStart: '08:30' })), 'Off');
});

test('changing only the hours or end date keeps the cycle position; changing the cycle restarts it', () => {
  const saved = block({ anchorDate: '2026-12-16', anchorIndex: 2, weekendMode: 'noSunday' });
  const fresh = block({ endDate: '2027-01-31', preStart: '09:00' }); // what the sheet builds
  const kept = { anchorDate: '2026-12-16', anchorIndex: 2, weekendMode: 'noSunday' };
  assert.deepEqual(anchorFor(saved, fresh), kept);
  const restarted = { anchorDate: '2026-12-01', anchorIndex: 0, weekendMode: 'continuous' };
  assert.deepEqual(anchorFor(saved, { ...fresh, cycle: { pre: 2, duty: 1, post: 1 } }), restarted);
  assert.deepEqual(anchorFor(saved, { ...fresh, pattern: 'office' }), restarted);
  assert.deepEqual(anchorFor(saved, { ...fresh, dutyShift: 'PM' } as DutyBlock), kept);
  assert.deepEqual(anchorFor(saved, { ...fresh, departmentCode: 'GS' }), restarted);
  assert.deepEqual(anchorFor(null, fresh), restarted);
});
