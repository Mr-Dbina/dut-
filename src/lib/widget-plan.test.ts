/// <reference types="node" />
// Run: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { STATUS_COLORS } from '../constants/status.ts';
import type { DutyBlock } from './duty-blocks.ts';
import { planWidget, WIDGET_DAYS } from './widget-plan.ts';

const block: DutyBlock = {
  id: 'a',
  departmentCode: 'IM',
  startDate: '2027-02-26',
  endDate: '2027-02-28',
  cycle: { pre: 1, duty: 1, post: 1 },
  weekendMode: 'continuous',
  anchorDate: '2027-02-26',
  anchorIndex: 0,
  preStart: '08:00',
  preEnd: '16:00',
};

test('widget lists each day from today with its duty and start time', () => {
  const plan = planWidget(
    [
      { date: '2027-02-25', day: { status: 'DUTY', source: 'auto' } }, // past: not sent
      { date: '2027-02-26', day: { status: 'PRE', source: 'auto' } },
      { date: '2027-02-27', day: { status: 'PM', source: 'manual' } },
      { date: '2027-02-28', day: { status: 'PRE', source: 'auto', modifier: 'OFF' } },
      { date: '2027-03-01', day: { status: 'LEAVE', source: 'manual' } },
    ],
    [block],
    STATUS_COLORS,
    '2027-02-26',
  );
  assert.equal(plan.length, WIDGET_DAYS);
  assert.deepEqual(plan.slice(0, 5), [
    { date: '2027-02-26', label: 'Pre-Duty', start: '8:00 AM', hours: '8:00 AM – 4:00 PM', color: STATUS_COLORS.PRE },
    { date: '2027-02-27', label: 'PM Duty', start: '7:00 PM', hours: '7:00 PM – 7:00 AM (12 hrs)', color: STATUS_COLORS.PM },
    { date: '2027-02-28', label: 'Off (Sunday/holiday)', start: '', hours: '', color: STATUS_COLORS.OFF },
    { date: '2027-03-01', label: 'Leave', start: '', hours: '', color: STATUS_COLORS.LEAVE },
    { date: '2027-03-02', label: 'No duty today', start: '', hours: '', color: STATUS_COLORS.OFF },
  ]);
});
