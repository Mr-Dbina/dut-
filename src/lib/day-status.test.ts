/// <reference types="node" />
// Run: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dayHours, STATUS_CODES, STATUS_COLORS, STATUS_LABELS, STATUS_SHORT_LABELS } from '../constants/status.ts';
import { autoDayFor, emptyProfile, manualDay } from './day-status.ts';
import { DEPARTMENTS } from './departments.ts';
import { normalizeBlocks } from './duty-blocks.ts';
import { planReminders } from './reminder-plan.ts';
import type { DayStatus, Profile } from './schedule.ts';

const profile = (over: Partial<Profile> = {}): Profile => ({
  position: 'Resident',
  departmentCode: 'IM',
  timezone: 'Asia/Manila',
  reminderTime: '23:55',
  rotationEnd: '2026-12-31',
  weekendMode: 'continuous',
  cycle: { pre: 1, duty: 1, post: 1 },
  anchorDate: '2026-12-16',
  anchorIndex: 2,
  ...over,
});

test('manual override writes a plain status doc with no modifier', () => {
  assert.deepEqual(manualDay('OFF'), { status: 'OFF', source: 'manual' });
  assert.deepEqual(manualDay('AM'), { status: 'AM', source: 'manual' });
  assert.deepEqual(manualDay('PM'), { status: 'PM', source: 'manual' });
});

test('skipping setup gives an empty calendar with no department', () => {
  const p = emptyProfile('2027-01-01', 'Asia/Manila');
  assert.deepEqual(normalizeBlocks(p), []);
  assert.equal(DEPARTMENTS.some((d) => d.code === p.departmentCode), false);
  assert.deepEqual(autoDayFor(p, '2027-01-01'), { status: 'OFF', source: 'auto' });
  assert.ok(p.anchorIndex < p.cycle.pre + p.cycle.duty + p.cycle.post); // firestore.rules
});

test('OFF, AM, PM have labels, grid codes, colors and hours', () => {
  for (const s of ['OFF', 'AM', 'PM'] as const) {
    assert.ok(STATUS_LABELS[s]);
    assert.ok(STATUS_CODES[s]);
    assert.ok(STATUS_COLORS[s]);
    assert.ok(dayHours({ status: s }));
  }
  assert.equal(STATUS_LABELS.OFF, 'Off Duty');
  assert.equal(STATUS_CODES.OFF, 'OFF');
  assert.equal(dayHours({ status: 'OFF' }), 'No duty hours');
});

test('PRE, DUTY, POST, OFF use the approved rose and gray palette', () => {
  assert.equal(STATUS_COLORS.PRE, '#FFB0C4');
  assert.equal(STATUS_COLORS.DUTY, '#F0476F');
  assert.equal(STATUS_COLORS.POST, '#B84B60');
  assert.equal(STATUS_COLORS.OFF, '#858596');
  assert.equal(STATUS_SHORT_LABELS.POST, 'FROM');
  assert.equal(STATUS_LABELS.POST, 'From-Duty');
});

test('reminder titles name the new statuses', () => {
  const title = (status: DayStatus) =>
    planReminders([{ date: '2026-12-18', day: { status, source: 'manual' } }], '23:55', new Date(2026, 11, 16))[0].title;
  assert.equal(title('OFF'), 'Tomorrow: Off Duty');
  assert.equal(title('AM'), 'Tomorrow: AM Duty');
  assert.equal(title('PM'), 'Tomorrow: PM Duty');
});

test('Use rotation recomputes one date from the cycle', () => {
  const p = profile();
  assert.deepEqual(autoDayFor(p, '2026-12-18'), { status: 'DUTY', source: 'auto' });
  assert.deepEqual(autoDayFor(p, '2026-12-20'), { status: 'PRE', source: 'auto', modifier: 'OFF' });
});

test('Use rotation recomputes EM shifts, defaulting to AM', () => {
  const p = profile({ departmentCode: 'EM', anchorShift: 'AM' });
  assert.deepEqual(autoDayFor(p, '2026-12-18'), { status: 'AM', source: 'auto' });
  assert.deepEqual(autoDayFor(p, '2026-12-19'), { status: 'PM', source: 'auto' });
  assert.deepEqual(autoDayFor(profile({ departmentCode: 'EM' }), '2026-12-17'), { status: 'PM', source: 'auto' });
});

test('Use rotation outside the rotation range falls back to OFF', () => {
  const p = profile();
  assert.deepEqual(autoDayFor(p, '2026-12-15'), { status: 'OFF', source: 'auto' });
  assert.deepEqual(autoDayFor(p, '2027-01-02'), { status: 'OFF', source: 'auto' });
  assert.deepEqual(autoDayFor(profile({ departmentCode: 'NOPE' }), '2026-12-18'), { status: 'OFF', source: 'auto' });
});
