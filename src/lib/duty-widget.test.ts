/// <reference types="node" />
// Runs the compiled widget layout the way Android does: as source text, with only the widget runtime's globals.
// Run: npm test
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import vm from 'node:vm';

import type { DutyBlock } from './duty-blocks.ts';
import type { DayStatus } from './schedule.ts';
import { planWidget, type WidgetState } from './widget-plan.ts';

const require = createRequire(import.meta.url);

type Node = { type: string; props: Record<string, unknown> & { children?: unknown } };
type Layout = (props: { size: string; states: WidgetState[] }) => Node;

const layouts: Record<string, string> = {};
const jsx = (type: string, props: Node['props']) => ({ type, props });
const names = (...list: string[]) => Object.fromEntries(list.map((n) => [n, n]));
const modifier = (name: string) => (...args: unknown[]) => ({ $type: name, args });
const components = names('Box', 'Column', 'Image', 'LinearProgressIndicator', 'Row', 'Spacer', 'Text');
const modifiers = Object.fromEntries(
  ['background', 'cornerRadius', 'fillMaxSize', 'fillMaxWidth', 'height', 'openURL', 'padding', 'paddingAll', 'size', 'width'].map((n) => [n, modifier(n)]),
);

const { code } = require('@babel/core').transformFileSync('src/lib/duty-widget.android.tsx', {
  presets: ['babel-preset-expo'],
  babelrc: false,
  configFile: false,
  caller: { name: 'metro', bundler: 'metro', platform: 'android', isDev: false, engine: 'hermes' },
});
const createWidget = (name: string, layout: string) => {
  layouts[name] = layout;
  return { updateSnapshot() {} };
};
vm.runInNewContext(code, { exports: {}, require: (id: string) => (id === 'expo-widgets' ? { createWidget } : {}) });

function draw(name: string, size: string, states: WidgetState[], now: string) {
  class FakeDate extends Date {
    constructor(value?: string) {
      super(value ?? now);
    }
  }
  const layout: Layout = vm.runInNewContext(`(${layouts[name]})`, { ...components, ...modifiers, _jsx: jsx, _jsxs: jsx, _Fragment: 'Fragment', Date: FakeDate });
  const nodes: Node[] = [];
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== 'object') return;
    nodes.push(node as Node);
    walk((node as Node).props.children);
  };
  walk(layout({ size, states }));
  // Android draws at most 10 children in one row or column and drops the rest.
  for (const n of nodes) {
    const children = ([n.props.children].flat(Infinity) as unknown[]).filter((c) => c && typeof c === 'object');
    if (n.type !== 'Fragment') assert.ok(children.length <= 10, `${n.type} has ${children.length} children`);
  }
  return {
    texts: nodes.filter((n) => n.type === 'Text').map((n) => String(n.props.children)).filter(Boolean),
    progress: nodes.find((n) => n.type === 'LinearProgressIndicator')?.props.progress,
  };
}

const block: DutyBlock = {
  id: 'a',
  departmentCode: 'IM',
  startDate: '2027-03-09',
  endDate: '2027-03-13',
  cycle: { pre: 1, duty: 1, post: 1 },
  weekendMode: 'continuous',
  anchorDate: '2027-03-09',
  anchorIndex: 0,
};
const statuses: [string, DayStatus][] = [
  ['2027-03-09', 'PRE'],
  ['2027-03-10', 'AM'],
  ['2027-03-11', 'POST'],
  ['2027-03-12', 'PRE'],
  ['2027-03-13', 'PM'],
];
const states = planWidget(
  { days: statuses.map(([date, status]) => ({ date, day: { status, source: 'auto' } })), blocks: [block], events: [] },
  new Date('2027-03-09T08:00'),
);

test('medium: on duty at 13:00 shows times, hours left and half the progress', () => {
  const { texts, progress } = draw('DutyMedium', 'medium', states, '2027-03-10T13:00');
  assert.deepEqual(texts, ['Wed, Mar 10', 'ON DUTY · AM', '07:00', 'ends in 6 h', '19:00', 'Internal Medicine', 'Next: FROM DUTY']);
  assert.equal(progress, 0.5);
});

test('small: changes by itself from pre duty to on duty to from duty', () => {
  assert.deepEqual(draw('DutySmall', 'small', states, '2027-03-09T20:00').texts, ['AM', 'PRE DUTY', 'Starts tomorrow 07:00', 'Next: Wed, Mar 10 · AM']);
  assert.deepEqual(draw('DutySmall', 'small', states, '2027-03-10T07:00').texts, ['AM', 'ON DUTY', '07:00–19:00', 'Next: Sat, Mar 13 · PM']);
  assert.deepEqual(draw('DutySmall', 'small', states, '2027-03-11T09:00').texts, ['FROM DUTY', 'Rest today', 'Next: Sat, Mar 13 · PM']);
});

test('large: card, week strip and next duty; no remember card without reminders', () => {
  const { texts, progress } = draw('DutyLarge', 'large', states, '2027-03-14T01:00');
  assert.deepEqual(texts.slice(0, 6), ['Duté', 'ON DUTY · PM', '6 h left', '19:00–07:00', 'Internal Medicine', 'Sunday, March 14, 2027']);
  assert.equal(texts.length, 6 + 14); // no next duty and no reminders: only the strip follows
  assert.equal(progress, 0.5);
  assert.ok(draw('DutyLarge', 'large', states, '2027-03-10T13:00').texts.includes('Next duty'));
});

test('every size asks to open the app without a schedule or past the planned days', () => {
  for (const [name, size] of [['DutySmall', 'small'], ['DutyMedium', 'medium'], ['DutyLarge', 'large']]) {
    assert.deepEqual(draw(name, size, [], '2027-03-10T13:00').texts, ['Open Duté to set your schedule']);
    assert.deepEqual(draw(name, size, states, '2027-09-10T13:00').texts, ['Open Duté to set your schedule']);
  }
});

// Metro tries every .ts name before .tsx, so a plain x.ts hides x.android.tsx. That left the widget without data once.
test('no .ts file hides a platform .tsx file', () => {
  const files = new Set((readdirSync('src', { recursive: true }) as string[]).map((f) => f.replaceAll('\\', '/')));
  for (const f of files) {
    const match = /^(.*)\.(android|ios|native|web)\.tsx$/.exec(f);
    if (match) assert.ok(!files.has(`${match[1]}.ts`), `src/${match[1]}.ts hides src/${f}`);
  }
});
