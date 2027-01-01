// Android home screen widget: today's duty and its start time.
import { Box, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, height, openURL, padding, paddingAll, size } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { WidgetEntry } from './widget-plan';

type Props = { entries: WidgetEntry[] };

// Runs in its own runtime, redrawn by Android about every 30 minutes: no hooks, imports or module variables in here.
function DutyToday(props: Props, environment: WidgetEnvironment) {
  'widget';
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const entry = (props.entries ?? []).find((e) => e.date === today);
  const dark = environment.colorScheme === 'dark';
  const label = dark ? '#FFFFFF' : '#1C1C1E';
  const secondary = dark ? '#AEAEB2' : '#636366';

  return (
    <Column
      verticalArrangement="center"
      modifiers={[fillMaxSize(), background(dark ? '#1C1C1E' : '#FFFFFF'), cornerRadius(22), paddingAll(16), openURL('dute://')]}>
      <Text color={secondary} style={{ fontSize: 12 }}>
        Today
      </Text>
      <Row verticalAlignment="center">
        {entry ? <Box modifiers={[size(12, 12), cornerRadius(6), background(entry.color)]} /> : null}
        <Text color={label} maxLines={1} style={{ fontSize: 20, fontWeight: 'bold' }} modifiers={[padding(entry ? 8 : 0, 0, 0, 0)]}>
          {entry ? entry.label : 'Open Duté to update'}
        </Text>
      </Row>
      <Spacer modifiers={[height(4)]} />
      <Text color={label} maxLines={1} style={{ fontSize: 15 }}>
        {entry ? (entry.start ? `Starts ${entry.start}` : 'No duty hours') : ''}
      </Text>
      <Text color={secondary} maxLines={2} style={{ fontSize: 12 }}>
        {entry ? entry.hours : ''}
      </Text>
    </Column>
  );
}

const widget = createWidget<Props>('DutyToday', DutyToday, { entries: [] });

export function updateDutyWidget(entries: WidgetEntry[]): void {
  widget.updateSnapshot({ entries });
}
