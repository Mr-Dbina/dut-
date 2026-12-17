// One month grid rendered for any of the four view modes.
// List and Compact show dots, Stacked shows bars, Details shows labeled pills.
import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { SHIFT_COLORS, type CalendarPalette } from '@/constants/calendar';
import { useCalendarTheme } from '@/hooks/use-calendar-theme';
import { readableOn } from '@/lib/color';
import {
  dayIndicators,
  monthCells,
  WEEKDAY_INITIALS,
  type DayIndicators,
  type Layers,
  type MonthCell,
  type ViewMode,
} from '@/lib/calendar-view';
import type { DayEvent } from '@/lib/event-plan';
import type { DayDoc } from '@/lib/schedule';

export const WEEKDAY_HEIGHT = 26;
export const ROW_HEIGHT: Record<ViewMode, number> = {
  list: 46,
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

function DayCell({
  cell,
  mode,
  day,
  indicators,
  isToday,
  isSelected,
  styles,
  theme,
  onSelect,
}: {
  cell: MonthCell;
  mode: ViewMode;
  day?: DayDoc;
  indicators: DayIndicators;
  isToday: boolean;
  isSelected: boolean;
  styles: ReturnType<typeof makeStyles>;
  theme: CalendarPalette;
  onSelect: (date: string) => void;
}) {
  const detailed = mode === 'details';
  const scale = useSharedValue(1);
  useEffect(() => {
    scale.value = withSpring(isSelected ? 1.08 : 1, { damping: 16, stiffness: 240 });
  }, [isSelected, scale]);
  const circleAnim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const circle = isToday ? theme.today : isSelected ? theme.elevated : null;
  const label = `${cell.date}${day ? `, ${day.status}` : ''}${indicators.dots.length ? `, ${indicators.dots.length} markers` : ''}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: isSelected }}
      onPress={() => onSelect(cell.date)}
      style={({ pressed }) => [styles.cell, { height: ROW_HEIGHT[mode] }, pressed && styles.cellPressed]}>
      <Animated.View
        style={[
          styles.circle,
          circle ? { backgroundColor: circle } : null,
          isSelected && !isToday ? styles.selectedRing : null,
          circleAnim,
        ]}>
        <Text
          allowFontScaling={false}
          style={[
            styles.dayNumber,
            detailed && styles.dayNumberSmall,
            isToday && { color: theme.onToday, fontWeight: '700' },
            cell.outside && !isToday && styles.outsideNumber,
          ]}>
          {cell.dayOfMonth}
        </Text>
      </Animated.View>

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
          {indicators.overflow > 0 && <Text allowFontScaling={false} style={styles.overflow}>+{indicators.overflow}</Text>}
        </View>
      ) : null}
    </Pressable>
  );
}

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
  const theme = useCalendarTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const cells = useMemo(() => monthCells(month), [month]);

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
          return (
            <DayCell
              key={cell.date}
              cell={cell}
              mode={mode}
              day={day}
              indicators={indicators}
              isToday={cell.date === today}
              isSelected={cell.date === selected}
              styles={styles}
              theme={theme}
              onSelect={onSelect}
            />
          );
        })}
      </View>
    </View>
  );
}

// The shift color used by the List mode day panel badge.
export { SHIFT_COLORS };

function makeStyles(theme: CalendarPalette) {
  return StyleSheet.create({
    weekdays: { flexDirection: 'row', height: WEEKDAY_HEIGHT, alignItems: 'center' },
    weekday: {
      flexBasis: '14.2857%',
      textAlign: 'center',
      color: theme.labelSecondary,
      fontSize: 11,
      fontWeight: '600',
      letterSpacing: 0.4,
    },
    grid: { flexDirection: 'row', flexWrap: 'wrap' },
    cell: { flexBasis: '14.2857%', alignItems: 'center', paddingTop: 3, gap: 3 },
    cellPressed: { opacity: 0.6 },
    circle: { width: 32, height: 32, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
    selectedRing: { borderWidth: 1.5, borderColor: theme.labelTertiary },
    dayNumber: { color: theme.label, fontSize: 16, fontWeight: '500' },
    dayNumberSmall: { fontSize: 15 },
    outsideNumber: { color: theme.labelTertiary },
    dots: { flexDirection: 'row', gap: 2, height: 5, alignItems: 'center' },
    dot: { width: 5, height: 5, borderRadius: 999 },
    bars: { width: 26, gap: 1.5, alignItems: 'stretch' },
    bar: { height: 3, borderRadius: 2 },
    pills: { width: '100%', paddingHorizontal: 2, gap: 1.5 },
    microPill: { borderRadius: 4, paddingHorizontal: 3, height: 12, justifyContent: 'center' },
    microPillText: { fontSize: 8.5, fontWeight: '800', letterSpacing: 0.1 },
    overflow: { color: theme.labelSecondary, fontSize: 9, fontWeight: '600', paddingHorizontal: 3, lineHeight: 11 },
  });
}
