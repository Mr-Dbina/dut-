/// <reference types="node" />
// Run: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  DEFAULT_STATUS_COLORS,
  isValidHexColor,
  mergeStatusColors,
  STATUS_COLOR_PRESETS,
  STATUS_COLOR_ROWS,
  withStatusColor,
} from './status-colors.ts';

test('default status colors preserve the shipped palette and add LEAVE', () => {
  assert.equal(DEFAULT_STATUS_COLORS.PRE, '#D98B96');
  assert.equal(DEFAULT_STATUS_COLORS.DUTY, '#EA6B7E');
  assert.equal(DEFAULT_STATUS_COLORS.POST, '#B84B60');
  assert.equal(DEFAULT_STATUS_COLORS.OFF, '#858596');
  assert.ok(isValidHexColor(DEFAULT_STATUS_COLORS.LEAVE));
  for (const row of STATUS_COLOR_ROWS) assert.ok(isValidHexColor(DEFAULT_STATUS_COLORS[row.status]));
  for (const preset of STATUS_COLOR_PRESETS) assert.ok(isValidHexColor(preset));
});

test('override changes one status and leaves the rest at default', () => {
  const overrides = withStatusColor({}, 'DUTY', '#30D158');
  const merged = mergeStatusColors(overrides);
  assert.equal(merged.DUTY, '#30D158');
  assert.equal(merged.PRE, '#D98B96');
  assert.equal(merged.OFF, '#858596');
});

test('invalid overrides and bad hex strings fall back to defaults', () => {
  const merged = mergeStatusColors({ PRE: 'not-a-color', DUTY: '#00ff00' });
  assert.equal(merged.PRE, '#D98B96');
  assert.equal(merged.DUTY, '#00ff00');
  assert.equal(isValidHexColor('#12345'), false);
  assert.equal(isValidHexColor('#12345G'), false);
  assert.equal(isValidHexColor(' #12345A '), true);
});

test('reset restores every default', () => {
  const merged = mergeStatusColors({});
  assert.deepEqual(merged, DEFAULT_STATUS_COLORS);
});
