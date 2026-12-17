// Vertically scrolling multi-month calendar for Compact, Stacked and Details views.
import { format } from 'date-fns';
import { useMemo } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import type { CalendarPalette } from '@/constants/calendar';
import { useCalendarTheme } from '@/hooks/use-calendar-theme';
import { monthCells, type Layers, type ViewMode } from '@/lib/calendar-view';
import type { DayEvent } from '@/lib/event-plan';
import type { DayDoc } from '@/lib/schedule';

import { MonthGrid, ROW_HEIGHT, WEEKDAY_HEIGHT } from './month-grid';

export const MONTH_HEADING = 44;
export const MONTH_GAP = 10;
const BEFORE = 6;
const AFTER = 12;

type Props = {
  baseMonth: Date;
  mode: Exclude<ViewMode, 'list'>;
  daysByDate: Map<string, DayDoc>;
  eventsByDate: Map<string, DayEvent[]>;
  selected: string | null;
  today: string;
  layers: Layers;
  onSelect: (date: string) => void;
};

function shiftMonth(base: Date, delta: number): Date {
  return new Date(base.getFullYear(), base.getMonth() + delta, 1);
}

export function MultiMonthView({ baseMonth, mode, daysByDate, eventsByDate, selected, today, layers, onSelect }: Props) {
  const theme = useCalendarTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const months = useMemo(
    () => Array.from({ length: BEFORE + AFTER + 1 }, (_, i) => shiftMonth(baseMonth, i - BEFORE)),
    [baseMonth],
  );
  // Fixed offsets so FlatList can jump straight to the displayed month.
  const offsets = useMemo(() => {
    const list: number[] = [];
    const heights: number[] = [];
    let y = 0;
    for (const m of months) {
      const rows = monthCells(m).length / 7;
      const h = MONTH_HEADING + WEEKDAY_HEIGHT + 8 + rows * ROW_HEIGHT[mode] + MONTH_GAP;
      list.push(y);
      heights.push(h);
      y += h;
    }
    return { offsets: list, heights };
  }, [months, mode]);

  return (
    <Animated.View entering={FadeIn.duration(220)} style={styles.wrap}>
      <FlatList
        data={months}
        keyExtractor={(m) => `${m.getFullYear()}-${m.getMonth()}`}
        initialScrollIndex={BEFORE}
        getItemLayout={(_, index) => ({ length: offsets.heights[index], offset: offsets.offsets[index], index })}
        onScrollToIndexFailed={() => {}}
        windowSize={5}
        initialNumToRender={4}
        maxToRenderPerBatch={4}
        removeClippedSubviews
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        renderItem={({ item }) => (
          <View style={styles.month}>
            <View style={styles.heading}>
              <Text allowFontScaling={false} style={styles.monthName}>
                {format(item, 'MMMM')}
              </Text>
              <Text allowFontScaling={false} style={styles.year}>
                {format(item, 'yyyy')}
              </Text>
            </View>
            <MonthGrid
              month={item}
              mode={mode}
              daysByDate={daysByDate}
              eventsByDate={eventsByDate}
              selected={selected}
              today={today}
              layers={layers}
              onSelect={onSelect}
              showWeekdays
            />
          </View>
        )}
      />
    </Animated.View>
  );
}

function makeStyles(theme: CalendarPalette) {
  return StyleSheet.create({
    wrap: { flex: 1 },
    content: { paddingHorizontal: 8, paddingTop: 4, paddingBottom: 140 },
    month: { marginBottom: MONTH_GAP },
    heading: {
      height: MONTH_HEADING,
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      paddingHorizontal: 8,
    },
    monthName: { color: theme.label, fontSize: 22, fontWeight: '700', letterSpacing: -0.3 },
    year: { color: theme.labelSecondary, fontSize: 14, fontWeight: '600' },
  });
}
