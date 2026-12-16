/// <reference types="node" />
// Run: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dayHours } from '../constants/status.ts';
import { DEPARTMENTS } from './departments.ts';
import { easterSunday, isPhHoliday } from './holidays-ph.ts';
import { generateDays, generateShifts, MAX_DAYS } from './rotation.ts';

const Q3 = { pre: 1, duty: 1, post: 1 };
const Q4 = { pre: 2, duty: 1, post: 1 };
const never = () => false;
const short = (days: { date: string; status: string; modifier?: string }[]) =>
  days.map((d) => `${d.date.slice(5)} ${d.status}${d.modifier ? ' ' + d.modifier : ''}`);

// 2026-12-16 is a Wednesday; 12-19 Sat, 12-20 Sun, 12-25 Fri (Christmas).

test('3-day loop starting from POST today, 24/7 department', () => {
  const days = generateDays({ anchorDate: '2026-12-16', anchorIndex: 2, cycle: Q3, endDate: '2026-12-21', weekendMode: 'continuous', isHoliday: never });
  assert.deepEqual(short(days), [
    '12-16 POST',
    '12-17 PRE',
    '12-18 DUTY',
    '12-19 POST ONCE_RELIEVED', // Saturday
    '12-20 PRE OFF', // Sunday
    '12-21 DUTY',
  ]);
});

test('4-day loop PRE → PRE → DUTY → POST', () => {
  const days = generateDays({ anchorDate: '2026-12-16', anchorIndex: 0, cycle: Q4, endDate: '2026-12-20', weekendMode: 'continuous', isHoliday: never });
  assert.deepEqual(short(days), ['12-16 PRE', '12-17 PRE', '12-18 DUTY', '12-19 POST ONCE_RELIEVED', '12-20 PRE OFF']);
});

test('noWeekend skips Sat/Sun without advancing the counter', () => {
  const days = generateDays({ anchorDate: '2026-12-16', anchorIndex: 2, cycle: Q3, endDate: '2026-12-22', weekendMode: 'noWeekend', isHoliday: never });
  assert.deepEqual(short(days), ['12-16 POST', '12-17 PRE', '12-18 DUTY', '12-21 POST', '12-22 PRE']);
});

test('noSunday skips only Sunday', () => {
  const days = generateDays({ anchorDate: '2026-12-18', anchorIndex: 0, cycle: Q3, endDate: '2026-12-21', weekendMode: 'noSunday', isHoliday: never });
  assert.deepEqual(short(days), ['12-18 PRE', '12-19 DUTY', '12-21 POST']);
});

test('holiday: 24/7 PRE on Christmas becomes OFF, POST becomes ONCE_RELIEVED', () => {
  const days = generateDays({ anchorDate: '2026-12-23', anchorIndex: 1, cycle: Q3, endDate: '2026-12-25', weekendMode: 'continuous', isHoliday: isPhHoliday });
  assert.deepEqual(short(days), ['12-23 DUTY', '12-24 POST', '12-25 PRE OFF']);
  const post = generateDays({ anchorDate: '2026-12-25', anchorIndex: 2, cycle: Q3, endDate: '2026-12-25', weekendMode: 'continuous', isHoliday: isPhHoliday });
  assert.deepEqual(short(post), ['12-25 POST ONCE_RELIEVED']);
});

test('holiday: outpatient department skips Christmas and the weekend', () => {
  const days = generateDays({ anchorDate: '2026-12-24', anchorIndex: 0, cycle: Q3, endDate: '2026-12-28', weekendMode: 'noWeekend', isHoliday: isPhHoliday });
  assert.deepEqual(short(days), ['12-24 PRE', '12-28 DUTY']);
});

test('edge cases: end before start, too long, bad anchor', () => {
  assert.deepEqual(generateDays({ anchorDate: '2026-12-16', anchorIndex: 0, cycle: Q3, endDate: '2026-12-15', weekendMode: 'continuous', isHoliday: never }), []);
  assert.throws(() => generateDays({ anchorDate: '2026-01-01', anchorIndex: 0, cycle: Q3, endDate: '2029-01-01', weekendMode: 'continuous', isHoliday: never }), new RegExp(String(MAX_DAYS)));
  assert.throws(() => generateDays({ anchorDate: '2026-12-16', anchorIndex: 3, cycle: Q3, endDate: '2026-12-20', weekendMode: 'continuous', isHoliday: never }), /anchorIndex/);
});

test('12-hour shifts alternate AM/PM through the weekend', () => {
  const days = generateShifts({ anchorDate: '2026-12-18', anchorShift: 'AM', endDate: '2026-12-21' });
  assert.deepEqual(short(days), ['12-18 AM', '12-19 PM', '12-20 AM', '12-21 PM']);
  const pmFirst = generateShifts({ anchorDate: '2026-12-18', anchorShift: 'PM', endDate: '2026-12-19' });
  assert.deepEqual(short(pmFirst), ['12-18 PM', '12-19 AM']);
  assert.deepEqual(generateShifts({ anchorDate: '2026-12-18', anchorShift: 'AM', endDate: '2026-12-17' }), []);
  assert.throws(() => generateShifts({ anchorDate: '2026-01-01', anchorShift: 'AM', endDate: '2029-01-01' }), new RegExp(String(MAX_DAYS)));
});

test('hours per status and the Once Relieved window', () => {
  assert.equal(dayHours({ status: 'PRE' }), '7:00 AM – 5:00 PM');
  assert.equal(dayHours({ status: 'DUTY' }), '7:00 AM – 7:00 AM next day (24 hrs)');
  assert.equal(dayHours({ status: 'POST' }), '7:00 AM – 12:00 NN or 5:00 PM');
  assert.equal(dayHours({ status: 'POST', modifier: 'ONCE_RELIEVED' }), '7:00 AM – once relieved (~8:00–9:00 AM)');
  assert.equal(dayHours({ status: 'PRE', modifier: 'OFF' }), 'Off');
  assert.equal(dayHours({ status: 'AM' }), '7:00 AM – 7:00 PM (12 hrs)');
  assert.equal(dayHours({ status: 'PM' }), '7:00 PM – 7:00 AM (12 hrs)');
});

test('Emergency Medicine generates 12-hour shifts', () => {
  const em = DEPARTMENTS.find((d) => d.code === 'EM');
  assert.equal(em?.shiftMode, 'amPm');
  assert.equal(em?.autoCycle, true);
});

test('PH holidays computed from law', () => {
  assert.equal(easterSunday(2026).toDateString(), new Date(2026, 3, 5).toDateString());
  assert.equal(easterSunday(2027).toDateString(), new Date(2027, 2, 28).toDateString());
  for (const d of ['2026-04-02', '2026-04-03', '2026-04-04', '2026-08-31', '2027-08-30', '2027-03-26', '2026-12-08', '2026-12-30']) {
    assert.ok(isPhHoliday(d), `${d} should be a holiday`);
  }
  for (const d of ['2026-12-16', '2027-08-31', '2026-02-25']) {
    assert.ok(!isPhHoliday(d), `${d} should not be a holiday`);
  }
});
