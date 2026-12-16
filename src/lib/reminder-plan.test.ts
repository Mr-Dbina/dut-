/// <reference types="node" />
// Run: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { planReminders } from './reminder-plan.ts';
import type { DayDoc } from './schedule.ts';

const day = (date: string, d: Partial<DayDoc> = {}) => ({ date, day: { status: 'DUTY', source: 'auto', ...d } as DayDoc });

test('fires at 23:55 local on the day before', () => {
  const [r] = planReminders([day('2026-12-18')], '23:55', new Date(2026, 11, 16, 12, 0));
  assert.equal(r.fireAt.getTime(), new Date(2026, 11, 17, 23, 55).getTime());
  assert.equal(r.title, 'Tomorrow: Duty');
  assert.equal(r.body, 'Fri, Dec 18. Tap to confirm.');
});

test('skips past reminders and confirmed days, keeps order and limit', () => {
  const now = new Date(2026, 11, 16, 23, 56); // tonight's 23:55 reminder (for 12-17) already passed
  const plan = planReminders(
    [day('2026-12-20'), day('2026-12-17'), day('2026-12-18', { confirmed: true }), day('2026-12-19'), day('2026-12-21')],
    '23:55',
    now,
    2,
  );
  assert.deepEqual(plan.map((p) => p.date), ['2026-12-19', '2026-12-20']);
});

test('shows the Sunday/holiday modifier', () => {
  const [r] = planReminders([day('2026-12-20', { status: 'PRE', modifier: 'OFF' })], '23:55', new Date(2026, 11, 16));
  assert.equal(r.title, 'Tomorrow: Pre-Duty · Off (Sunday/holiday)');
});
