/// <reference types="node" />
// Run: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  defaultStatusColors,
  isValidHexColor,
  mergeStatusColors,
  STATUS_COLOR_PRESETS,
  STATUS_COLOR_ROWS,
  withStatusColor,
} from './status-colors.ts';

test('defaults follow the icon dots in light and dark mode', () => {
  const pick = ({ PRE, DUTY, POST, OFF }: Record<string, string>) => ({ PRE, DUTY, POST, OFF });
  assert.deepEqual(pick(defaultStatusColors('light')), { PRE: '#E56C8C', DUTY: '#C4274E', POST: '#4F0A1B', OFF: '#858596' });
  assert.deepEqual(pick(defaultStatusColors('dark')), { PRE: '#FFB0C4', DUTY: '#F0476F', POST: '#B84B60', OFF: '#858596' });
  assert.deepEqual(defaultStatusColors(null), defaultStatusColors('light'));
  for (const row of STATUS_COLOR_ROWS) assert.ok(isValidHexColor(defaultStatusColors('dark')[row.status]));
  for (const preset of STATUS_COLOR_PRESETS) assert.ok(isValidHexColor(preset));
});

test('PRE, DUTY and POST reach 3:1 contrast on their own canvas', () => {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (const status of ['PRE', 'DUTY', 'POST'] as const) {
    assert.ok(1.05 / (luminance(defaultStatusColors('light')[status]) + 0.05) >= 3, `${status} on white`);
    assert.ok((luminance(defaultStatusColors('dark')[status]) + 0.05) / 0.05 >= 3, `${status} on black`);
  }
});

test('override wins in both modes and leaves the rest at default', () => {
  const overrides = withStatusColor({}, 'DUTY', '#30D158');
  for (const scheme of ['light', 'dark']) {
    assert.deepEqual(mergeStatusColors(overrides, scheme), { ...defaultStatusColors(scheme), DUTY: '#30D158' });
  }
});

test('invalid overrides and bad hex strings fall back to defaults', () => {
  const merged = mergeStatusColors({ PRE: 'not-a-color', DUTY: '#00ff00' }, 'dark');
  assert.equal(merged.PRE, '#FFB0C4');
  assert.equal(merged.DUTY, '#00ff00');
  assert.equal(isValidHexColor('#12345'), false);
  assert.equal(isValidHexColor('#12345G'), false);
  assert.equal(isValidHexColor(' #12345A '), true);
});

test('reset restores every default', () => {
  assert.deepEqual(mergeStatusColors({}, 'dark'), defaultStatusColors('dark'));
});
