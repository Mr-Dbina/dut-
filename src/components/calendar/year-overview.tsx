// 12-month year overview: 3-column mini calendars. Tap a month to zoom into it.
import { addDays, format, startOfMonth, startOfWeek } from 'date-fns';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Calendar, SHIFT_COLORS } from '@/constants/calendar';
import { monthCells, yearMonths, type Layers } from '@/lib/calendar-view';
import type { DayDoc } from '@/lib/schedule';

import { Glyph } from './icons';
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

function MiniMonth({
  month,
  highlight,
  today,
  daysByDate,
  layers,
  onPress,
}: {
  month: Date;
  highlight: boolean;
  today: string;
  daysByDate: Map<string, DayDoc>;
  layers: Layers;
  onPress: () => void;
}) {
  const cells = useMemo(() => monthCells(month), [month]);
  const weekdays = useMemo(() => {
    const start = startOfWeek(startOfMonth(month));
    return Array.from({ length: 7 }, (_, i) => format(addDays(start, i), 'EEEEE'));
  }, [month]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${format(month, 'MMMM yyyy')}`}
      onPress={onPress}
      style={({ pressed }) => [styles.monthCard, pressed && styles.monthPressed]}>
      <Text allowFontScaling={false} style={[styles.monthTitle, highlight && styles.monthTitleToday]}>
        {format(month, 'MMM')}
      </Text>
      <View style={styles.miniRow}>
        {weekdays.map((w, i) => (
          <Text key={i} allowFontScaling={false} style={styles.miniWeekday}>
            {w}
          </Text>
        ))}
      </View>
      <View style={styles.miniGrid}>
        {cells.map((cell) => {
          const isToday = cell.date === today;
          const day = daysByDate.get(cell.date);
          const dot = layers.shifts && day ? SHIFT_COLORS[day.status] : null;
          return (
            <View key={cell.date} style={styles.miniCell}>
              <View style={[styles.miniCircle, isToday && styles.miniCircleToday]}>
                <Text
                  allowFontScaling={false}
                  style={[styles.miniDay, cell.outside && styles.miniDayOutside, isToday && styles.miniDayToday]}>
                  {cell.dayOfMonth}
                </Text>
              </View>
              <View style={[styles.miniDot, dot ? { backgroundColor: dot } : null]} />
            </View>
          );
        })}
      </View>
    </Pressable>
  );
}

export function YearOverview({ year, today, todayMonth, daysByDate, layers, onSelectMonth, onPrevYear, onNextYear }: Props) {
  const months = useMemo(() => yearMonths(year), [year]);
  const highlightMonth = year === Number(today.slice(0, 4)) ? todayMonth : -1;

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.yearNav}>
        <Pill accessibilityLabel="Previous year" onPress={onPrevYear} style={styles.navPill}>
          <Glyph name="left" color={Calendar.label} size={22} bold />
        </Pill>
        <Text allowFontScaling={false} style={styles.yearLabel}>
          {year}
        </Text>
        <Pill accessibilityLabel="Next year" onPress={onNextYear} style={styles.navPill}>
          <Glyph name="right" color={Calendar.label} size={22} bold />
        </Pill>
      </View>

      <View style={styles.grid}>
        {months.map((m) => (
          <View key={m.index} style={styles.col}>
            <MiniMonth
              month={m.date}
              highlight={m.index === highlightMonth}
              today={today}
              daysByDate={daysByDate}
              layers={layers}
              onPress={() => onSelectMonth(m.index)}
            />
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 10, paddingBottom: 120 },
  yearNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, paddingBottom: 8 },
  navPill: { paddingHorizontal: 12 },
  yearLabel: { color: Calendar.label, fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  col: { width: '33.333%', padding: 4 },
  monthCard: { backgroundColor: Calendar.card, borderRadius: 14, paddingHorizontal: 4, paddingTop: 6, paddingBottom: 6 },
  monthPressed: { backgroundColor: Calendar.elevated },
  monthTitle: { color: Calendar.label, fontSize: 13, fontWeight: '700', textAlign: 'center', marginBottom: 3 },
  monthTitleToday: { color: Calendar.today },
  miniRow: { flexDirection: 'row' },
  miniWeekday: { width: '14.2857%', textAlign: 'center', color: Calendar.labelTertiary, fontSize: 7, fontWeight: '700' },
  miniGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  miniCell: { width: '14.2857%', alignItems: 'center', height: 19 },
  miniCircle: { width: 16, height: 16, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  miniCircleToday: { backgroundColor: Calendar.today },
  miniDay: { color: Calendar.label, fontSize: 9, fontWeight: '500' },
  miniDayOutside: { color: Calendar.labelTertiary },
  miniDayToday: { color: '#FFFFFF', fontWeight: '800' },
  miniDot: { width: 3, height: 3, borderRadius: 3, marginTop: 0 },
});
