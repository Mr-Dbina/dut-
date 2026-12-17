/// <reference types="node" />
// Run: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseThemePreference, THEME_OPTIONS } from './theme-mode.ts';

test('every appearance option survives a save and reload', () => {
  for (const { value } of THEME_OPTIONS) assert.equal(parseThemePreference(value), value);
  assert.equal(parseThemePreference('dark\n'), 'dark');
});

test('missing or unknown saved values follow the system', () => {
  for (const raw of [null, undefined, '', 'sepia', 'DARK']) assert.equal(parseThemePreference(raw), 'system');
});
