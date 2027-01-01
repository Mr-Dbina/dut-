// Android home screen widgets: duty status in three sizes. What they say comes from widget-plan.ts.
import { Box, Column, Image, LinearProgressIndicator, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import {
  background,
  cornerRadius,
  fillMaxSize,
  fillMaxWidth,
  height,
  openURL,
  padding,
  paddingAll,
  size,
  width,
} from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';
import type { ReactNode } from 'react';

import type { WidgetState } from './widget-plan';

type Props = { size: 'small' | 'medium' | 'large'; states: WidgetState[] };

// Runs in its own runtime, redrawn every 15 minutes by plugins/withDutyWidget.js: no hooks, imports or module variables in here.
// Android widgets have no weight, border or font family: rows with two ends are boxes laid over each other.
function DutyWidget(props: Props) {
  'widget';
  const MAROON = '#8A1238';
  const ROSE = '#C02660';
  const CREAM = '#FFF7F0';
  const DARK = '#2B1019';
  const MUTED = '#6E4A56';
  const BORDER = '#EBCFD4';
  const TRACK = '#F1DDE1';

  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const at = `${today}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const state = (props.states ?? []).filter((s) => s.from <= at && s.from.slice(0, 10) === today).pop();

  const text = (value: string, color: string, fontSize: number, bold = false, maxLines = 1) => (
    <Text color={color} maxLines={maxLines} style={{ fontSize, fontWeight: bold ? 'bold' : 'normal' }}>
      {value}
    </Text>
  );
  const ends = (left: ReactNode, right: ReactNode, middle: ReactNode = null) => (
    <Box contentAlignment="centerStart" modifiers={[fillMaxWidth()]}>
      {left}
      {middle ? (
        <Box contentAlignment="center" modifiers={[fillMaxWidth()]}>
          {middle}
        </Box>
      ) : null}
      <Box contentAlignment="centerEnd" modifiers={[fillMaxWidth()]}>
        {right}
      </Box>
    </Box>
  );
  const gap = (n: number) => <Spacer modifiers={[height(n)]} />;
  const icon = (n: number) => <Image source={{ uri: 'duty_widget_icon' }} contentDescription="Duté" modifiers={[size(n, n)]} />;
  const chip = (value: string, color: string, fill: string) =>
    value ? <Box modifiers={[background(fill), cornerRadius(8), padding(8, 2, 8, 2)]}>{text(value, color, 14, true)}</Box> : null;
  const frame = (children: ReactNode, centered = false) => (
    <Box modifiers={[fillMaxSize(), background(BORDER), cornerRadius(22), paddingAll(1), openURL('dute://')]}>
      <Column
        verticalArrangement={centered ? 'center' : 'top'}
        modifiers={[fillMaxSize(), background(CREAM), cornerRadius(21), paddingAll(props.size === 'small' ? 12 : 14)]}>
        {children}
      </Column>
    </Box>
  );

  if (!state) {
    return frame(
      <>
        {icon(40)}
        {gap(6)}
        {text('Open Duté to set your schedule', DARK, 18, true, 4)}
      </>,
      true,
    );
  }

  const on = state.status === 'ON DUTY';
  const start = new Date(state.start).getTime();
  const end = new Date(state.end).getTime();
  const left = on ? `${Math.ceil((end - now.getTime()) / 3600000)} h` : '';
  const progress = on ? Math.min(1, Math.max(0, (now.getTime() - start) / (end - start))) : 0;
  const title = [state.status, state.badge].filter(Boolean).join(' · ');
  const startTime = state.start.slice(11);
  const endTime = state.end.slice(11);

  if (props.size === 'small') {
    return frame(
      <>
        {ends(icon(40), chip(state.badge, CREAM, ROSE))}
        {gap(6)}
        {text(state.status, MAROON, 22, true)}
        {gap(2)}
        {text(state.line, DARK, 16, false, 2)}
        {state.next ? gap(2) : null}
        {state.next ? text(`Next: ${state.next}`, MUTED, 14, false, 2) : null}
      </>,
      true,
    );
  }

  if (props.size === 'medium') {
    return frame(
      <>
        {ends(
          <Column>
            {text(state.date, MUTED, 16)}
            {text(title, MAROON, 30, true)}
          </Column>,
          icon(48),
        )}
        {gap(6)}
        {on ? ends(text(startTime, DARK, 20, true), text(endTime, DARK, 20, true), text(`ends in ${left}`, MUTED, 16)) : text(state.line, DARK, 20)}
        {on ? gap(4) : null}
        {on ? <LinearProgressIndicator progress={progress} color={MAROON} trackColor={TRACK} modifiers={[fillMaxWidth(), height(8)]} /> : null}
        {gap(6)}
        {ends(text(state.rotation, MUTED, 14), text(state.then ? `Next: ${state.then}` : '', MUTED, 14))}
      </>,
      true,
    );
  }

  const card = (label: string, value: string, maxLines: number) => (
    <Column modifiers={[fillMaxWidth(), background(TRACK), cornerRadius(12), padding(12, 6, 12, 6)]}>
      {text(label, MUTED, 14)}
      {text(value, DARK, 17, true, maxLines)}
    </Column>
  );
  return frame(
    <>
      {ends(text('Duté', MAROON, 20, true), icon(34))}
      <Column modifiers={[fillMaxWidth(), background(MAROON), cornerRadius(16), padding(14, 10, 14, 10)]}>
        {ends(text(title, CREAM, 26, true), chip(on ? `${left} left` : '', MAROON, CREAM))}
        {text(on ? `${startTime}–${endTime}` : state.line, CREAM, 18)}
        {on ? gap(6) : null}
        {on ? <LinearProgressIndicator progress={progress} color={CREAM} trackColor={ROSE} modifiers={[fillMaxWidth(), height(8)]} /> : null}
        {gap(6)}
        {state.rotation ? text(state.rotation, CREAM, 16, true) : null}
        {text(state.fullDate, BORDER, 15)}
      </Column>
      {gap(8)}
      <Row horizontalArrangement="center" modifiers={[fillMaxWidth()]}>
        {state.week.map((d, i) => (
          <Column
            key={i}
            horizontalAlignment="center"
            modifiers={[width(40), ...(d.today ? [background(MAROON), cornerRadius(12)] : []), padding(0, 4, 0, 6)]}>
            {text(d.letter, d.today ? BORDER : MUTED, 12)}
            {text(d.num, d.today ? CREAM : DARK, 17, true)}
            {gap(2)}
            {d.kind ? <Box modifiers={[size(6, 6), cornerRadius(3), background(d.kind === 'duty' ? ROSE : BORDER)]} /> : gap(6)}
          </Column>
        ))}
      </Row>
      {state.next ? gap(8) : null}
      {state.next ? card('Next duty', state.next, 1) : null}
      {state.remember ? gap(6) : null}
      {state.remember ? card('Remember', state.remember, 2) : null}
    </>,
  );
}

const widgets = [
  { size: 'small' as const, widget: createWidget<Props>('DutySmall', DutyWidget, { size: 'small', states: [] }) },
  { size: 'medium' as const, widget: createWidget<Props>('DutyMedium', DutyWidget, { size: 'medium', states: [] }) },
  { size: 'large' as const, widget: createWidget<Props>('DutyLarge', DutyWidget, { size: 'large', states: [] }) },
];

export function updateDutyWidget(states: WidgetState[]): void {
  for (const w of widgets) w.widget.updateSnapshot({ size: w.size, states });
}
