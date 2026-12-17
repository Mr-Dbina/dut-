// 12-month year overview: 3-column mini calendars. Tap a month to zoom into it.
import { format } from 'date-fns';
import { memo, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import type { CalendarPalette } from '@/constants/calendar';
import { useCalendarTheme } from '@/hooks/use-calendar-theme';
import { useHorizontalSwipe } from '@/hooks/use-horizontal-swipe';
import { useStatusColors } from '@/hooks/use-status-colors';
import { monthCells, WEEKDAY_INITIALS, yearMonths, type Layers } from '@/lib/calendar-view';
import type { DayDoc } from '@/lib/schedule';

import { ChevronIcon } from './icons';
import { Pill } from './pills';

type Props = {
  year: number;
  today: string;
  todayMonth: number;
  daysByDate: Map<string, DayDoc>;
  layers: Layers;
  onSelectMonth: (monthIndex: number) => void;
  onPrevYear: () => void;
  onNextYear: () => void;
};

const MiniMonth = memo(function MiniMonth({
  year,
  monthIndex,
  highlight,
  today,
  daysByDate,
  layers,
  onSelectMonth,
}: {
  year: number;
  monthIndex: number;
  highlight: boolean;
  today: string;
  daysByDate: Map<string, DayDoc>;
  layers: Layers;
  onSelectMonth: (monthIndex: number) => void;
}) {
  const theme = useCalendarTheme();
  const colors = useStatusColors();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const month = useMemo(() => new Date(year, monthIndex, 1), [year, monthIndex]);
  const cells = useMemo(() => monthCells(month), [month]);
  return (
    <View style={styles.col}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${format(month, 'MMMM yyyy')}`}
        onPress={() => onSelectMonth(monthIndex)}
        style={({ pressed }) => [styles.monthCard, pressed && styles.monthPressed]}>
        <Text allowFontScaling={false} style={[styles.monthTitle, highlight && styles.monthTitleToday]}>
          {format(month, 'MMM')}
        </Text>
        <View style={styles.miniRow}>
          {WEEKDAY_INITIALS.map((w, i) => (
            <Text key={i} allowFontScaling={false} style={styles.miniWeekday}>
              {w}
            </Text>
          ))}
        </View>
        <View style={styles.miniGrid}>
          {cells.map((cell) => {
            const isToday = cell.date === today;
            const day = daysByDate.get(cell.date);
            const dot = layers.shifts && day ? colors[day.status] : null;
            return (
              <View key={cell.date} style={styles.miniCell}>
                <View style={[styles.miniCircle, isToday && styles.miniCircleToday]}>
                  <Text
                    allowFontScaling={false}
                    style={[styles.miniDay, cell.outside && !isToday && styles.miniDayOutside, isToday && styles.miniDayToday]}>
                    {cell.dayOfMonth}
                  </Text>
                </View>
                <View style={[styles.miniDot, dot ? { backgroundColor: dot } : null]} />
              </View>
            );
          })}
        </View>
      </Pressable>
    </View>
  );
});

export function YearOverview({ year, today, todayMonth, daysByDate, layers, onSelectMonth, onPrevYear, onNextYear }: Props) {
  const theme = useCalendarTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const swipe = useHorizontalSwipe({ onSwipeLeft: onNextYear, onSwipeRight: onPrevYear });
  const months = useMemo(() => yearMonths(year), [year]);
  const highlightMonth = year === Number(today.slice(0, 4)) ? todayMonth : -1;

  return (
    <Animated.View entering={FadeIn.duration(160)} style={styles.wrap} {...swipe}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.yearNav}>
          <Pill accessibilityLabel="Previous year" onPress={onPrevYear} style={styles.navPill}>
            <ChevronIcon direction="left" color={theme.label} size={20} stroke={2.5} />
          </Pill>
          <Text allowFontScaling={false} style={styles.yearLabel}>
            {year}
          </Text>
          <Pill accessibilityLabel="Next year" onPress={onNextYear} style={styles.navPill}>
            <ChevronIcon direction="right" color={theme.label} size={20} stroke={2.5} />
          </Pill>
        </View>

        <View style={styles.grid}>
          {months.map((m) => (
            <MiniMonth
              key={`${year}-${m.index}`}
              year={year}
              monthIndex={m.index}
              highlight={m.index === highlightMonth}
              today={today}
              daysByDate={daysByDate}
              layers={layers}
              onSelectMonth={onSelectMonth}
            />
          ))}
        </View>
      </ScrollView>
    </Animated.View>
  );
}

function makeStyles(theme: CalendarPalette) {
  return StyleSheet.create({
    wrap: { flex: 1 },
    content: { paddingHorizontal: 10, paddingBottom: 120 },
    yearNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, paddingBottom: 8 },
    navPill: { paddingHorizontal: 12 },
    yearLabel: { color: theme.label, fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
    col: { width: '33.333%', padding: 4 },
    monthCard: {
      backgroundColor: theme.card,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: theme.glassBorder,
      paddingHorizontal: 4,
      paddingTop: 6,
      paddingBottom: 6,
    },
    monthPressed: { backgroundColor: theme.elevated },
    monthTitle: { color: theme.label, fontSize: 13, fontWeight: '700', textAlign: 'center', marginBottom: 3 },
    monthTitleToday: { color: theme.today },
    miniRow: { flexDirection: 'row' },
    miniWeekday: { width: '14.2857%', textAlign: 'center', color: theme.labelTertiary, fontSize: 7, fontWeight: '700' },
    miniGrid: { flexDirection: 'row', flexWrap: 'wrap' },
    miniCell: { width: '14.2857%', alignItems: 'center', height: 19 },
    miniCircle: { width: 16, height: 16, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
    miniCircleToday: { backgroundColor: theme.today },
    miniDay: { color: theme.label, fontSize: 9, fontWeight: '500' },
    miniDayOutside: { color: theme.labelTertiary },
    miniDayToday: { color: theme.onToday, fontWeight: '800' },
    miniDot: { width: 3, height: 3, borderRadius: 3, marginTop: 0 },
  });
}
