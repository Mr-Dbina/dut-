// One month grid rendered for any of the four view modes.
// List and Compact show dots, Stacked shows bars, Details shows labeled pills.
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Calendar, SHIFT_COLORS } from '@/constants/calendar';
import { readableOn } from '@/lib/color';
import {
  dayIndicators,
  monthCells,
  WEEKDAY_INITIALS,
  type Layers,
  type ViewMode,
} from '@/lib/calendar-view';
import type { DayEvent } from '@/lib/event-plan';
import type { DayDoc } from '@/lib/schedule';

export const WEEKDAY_HEIGHT = 28;
export const ROW_HEIGHT: Record<ViewMode, number> = {
  list: 52,
  compact: 58,
  stacked: 64,
  details: 88,
};

type Props = {
  month: Date;
  mode: ViewMode;
  daysByDate: Map<string, DayDoc>;
  eventsByDate: Map<string, DayEvent[]>;
  selected: string | null;
  today: string;
  layers: Layers;
  onSelect: (date: string) => void;
  showWeekdays?: boolean;
};

export function MonthGrid({
  month,
  mode,
  daysByDate,
  eventsByDate,
  selected,
  today,
  layers,
  onSelect,
  showWeekdays,
}: Props) {
  const cells = useMemo(() => monthCells(month), [month]);
  const detailed = mode === 'details';

  return (
    <View>
      {showWeekdays && (
        <View style={styles.weekdays}>
          {WEEKDAY_INITIALS.map((letter, i) => (
            <Text key={i} allowFontScaling={false} style={styles.weekday}>
              {letter}
            </Text>
          ))}
        </View>
      )}
      <View style={styles.grid}>
        {cells.map((cell) => {
          const day = daysByDate.get(cell.date);
          const events = eventsByDate.get(cell.date) ?? [];
          const indicators = dayIndicators({ status: day?.status, events, layers });
          const isToday = cell.date === today;
          const isSelected = cell.date === selected;
          const circle = isToday ? Calendar.today : isSelected ? Calendar.elevated : null;
          const label = `${cell.date}${day ? `, ${day.status}` : ''}${events.length ? `, ${events.length} events` : ''}`;
          return (
            <Pressable
              key={cell.date}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ selected: isSelected }}
              onPress={() => onSelect(cell.date)}
              style={[styles.cell, { height: ROW_HEIGHT[mode] }]}>
              <View style={[styles.circle, circle ? { backgroundColor: circle } : null]}>
                <Text
                  allowFontScaling={false}
                  style={[
                    styles.dayNumber,
                    detailed && styles.dayNumberSmall,
                    isToday && styles.todayNumber,
                    cell.outside && !isToday && styles.outsideNumber,
                  ]}>
                  {cell.dayOfMonth}
                </Text>
              </View>

              {mode === 'list' || mode === 'compact' ? (
                <View style={styles.dots}>
                  {indicators.dots.map((color, i) => (
                    <View key={i} style={[styles.dot, { backgroundColor: color }]} />
                  ))}
                </View>
              ) : null}

              {mode === 'stacked' ? (
                <View style={styles.bars}>
                  {indicators.bars.map((color, i) => (
                    <View key={i} style={[styles.bar, { backgroundColor: color }]} />
                  ))}
                </View>
              ) : null}

              {detailed ? (
                <View style={styles.pills}>
                  {indicators.pills.map((pill, i) => (
                    <View key={i} style={[styles.microPill, { backgroundColor: pill.color }]}>
                      <Text
                        allowFontScaling={false}
                        numberOfLines={1}
                        style={[styles.microPillText, { color: readableOn(pill.color) ?? '#000000' }]}>
                        {pill.label}
                      </Text>
                    </View>
                  ))}
                  {indicators.overflow > 0 && (
                    <Text allowFontScaling={false} style={styles.overflow}>
                      +{indicators.overflow}
                    </Text>
                  )}
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// The shift color used by the List mode day panel badge.
export { SHIFT_COLORS };

const styles = StyleSheet.create({
  weekdays: { flexDirection: 'row', height: WEEKDAY_HEIGHT, alignItems: 'center' },
  weekday: { flexBasis: '14.2857%', textAlign: 'center', color: Calendar.labelSecondary, fontSize: 11, fontWeight: '600', letterSpacing: 0.4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { flexBasis: '14.2857%', alignItems: 'center', paddingTop: 4, gap: 3 },
  circle: { width: 32, height: 32, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  dayNumber: { color: Calendar.label, fontSize: 16, fontWeight: '500' },
  dayNumberSmall: { fontSize: 15 },
  todayNumber: { color: '#FFFFFF', fontWeight: '700' },
  outsideNumber: { color: Calendar.labelTertiary },
  dots: { flexDirection: 'row', gap: 2, height: 5, alignItems: 'center' },
  dot: { width: 5, height: 5, borderRadius: 999 },
  bars: { width: 26, gap: 1.5, alignItems: 'stretch' },
  bar: { height: 3, borderRadius: 2 },
  pills: { width: '100%', paddingHorizontal: 2, gap: 1.5 },
  microPill: { borderRadius: 4, paddingHorizontal: 3, height: 12, justifyContent: 'center' },
  microPillText: { fontSize: 8.5, fontWeight: '800', letterSpacing: 0.1 },
  overflow: { color: Calendar.labelSecondary, fontSize: 9, fontWeight: '600', paddingHorizontal: 3, lineHeight: 11 },
});
