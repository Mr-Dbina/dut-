// Selected Day Panel shown under the month grid in List mode.
import { format, parseISO } from 'date-fns';
import { memo, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import type { CalendarPalette } from '@/constants/calendar';
import { dayHours, MODIFIER_LABELS, STATUS_COLORS, STATUS_LABELS, STATUS_SHORT_LABELS } from '@/constants/status';
import { useCalendarTheme } from '@/hooks/use-calendar-theme';
import { useHorizontalSwipe } from '@/hooks/use-horizontal-swipe';
import { eventTimeRange } from '@/lib/calendar-view';
import { readableOn } from '@/lib/color';
import type { DayEvent } from '@/lib/event-plan';
import type { DayDoc, DayStatus } from '@/lib/schedule';

import { Glyph, PlusIcon } from './icons';
import { Badge, TOUCH } from './pills';

type Props = {
  date: string;
  day?: DayDoc;
  events: DayEvent[];
  options: DayStatus[];
  saving: boolean;
  onOverride: (status: DayStatus) => void;
  onUseRotation: () => void;
  onEditEvent: (event: DayEvent) => void;
  onDeleteEvent: (event: DayEvent) => void;
  onAddEvent: () => void;
  onPrevDay: () => void;
  onNextDay: () => void;
};

export const DayPanel = memo(function DayPanel({
  date,
  day,
  events,
  options,
  saving,
  onOverride,
  onUseRotation,
  onEditEvent,
  onDeleteEvent,
  onAddEvent,
  onPrevDay,
  onNextDay,
}: Props) {
  const theme = useCalendarTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const swipe = useHorizontalSwipe({ onSwipeLeft: onNextDay, onSwipeRight: onPrevDay });
  const [expandedDate, setExpandedDate] = useState<string | null>(null);
  const expanded = expandedDate === date;

  const heading = format(parseISO(date), 'EEEE, MMMM d');
  const status = day?.status;
  const statusColor = status ? STATUS_COLORS[status] : theme.labelTertiary;
  const toggleExpanded = () => setExpandedDate((open) => (open === date ? null : date));

  return (
    <Animated.View style={styles.panel} {...swipe}>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text allowFontScaling={false} style={styles.dateHeading}>
            {heading}
          </Text>
          <Text allowFontScaling={false} style={styles.subtitle} numberOfLines={2}>
            {day
              ? `${STATUS_LABELS[day.status]} \u00b7 ${dayHours(day)}${
                  day.modifier ? ` \u00b7 ${MODIFIER_LABELS[day.modifier]}` : ''
                }`
              : 'No shift saved for this day.'}
          </Text>
        </View>
        {status ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            accessibilityLabel={`${STATUS_LABELS[status]}, toggle shift override`}
            onPress={toggleExpanded}
            style={({ pressed }) => [styles.badgeButton, pressed && styles.pressed]}>
            <Badge label={STATUS_SHORT_LABELS[status]} color={STATUS_COLORS[status]} />
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            accessibilityLabel="Toggle shift override"
            onPress={toggleExpanded}
            style={({ pressed }) => [styles.badgeButton, pressed && styles.pressed]}>
            <Text allowFontScaling={false} style={styles.overrideLink}>
              Set shift
            </Text>
          </Pressable>
        )}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel="Toggle shift override options"
        onPress={toggleExpanded}
        style={({ pressed }) => [styles.strip, pressed && styles.pressed]}>
        <View style={[styles.stripDot, { backgroundColor: statusColor }]} />
        <Text allowFontScaling={false} style={styles.stripLabel} numberOfLines={1}>
          {status ? STATUS_LABELS[status] : 'No shift'}
          {day?.source === 'manual' ? '  \u00b7  Manual override' : ''}
        </Text>
        <Glyph name={expanded ? 'up' : 'down'} color={theme.labelSecondary} size={16} bold />
      </Pressable>

      {expanded && (
        <Animated.View entering={FadeIn.duration(140)} exiting={FadeOut.duration(110)}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}>
            {options.map((s) => {
              const active = day?.status === s && day.source === 'manual';
              const color = STATUS_COLORS[s];
              return (
                <Pressable
                  key={s}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active, disabled: saving }}
                  accessibilityLabel={`Override shift to ${STATUS_LABELS[s]}`}
                  disabled={saving}
                  onPress={() => onOverride(s)}
                  style={({ pressed }) => [
                    styles.chip,
                    active && { backgroundColor: color, borderColor: color },
                    (pressed || saving) && styles.pressed,
                  ]}>
                  {!active && <View style={[styles.chipDot, { backgroundColor: color }]} />}
                  <Text
                    allowFontScaling={false}
                    style={[styles.chipText, active && { color: readableOn(color) ?? '#000000' }]}>
                    {STATUS_SHORT_LABELS[s]}
                  </Text>
                </Pressable>
              );
            })}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Use rotation status"
              disabled={saving}
              onPress={onUseRotation}
              style={({ pressed }) => [styles.chip, (pressed || saving) && styles.pressed]}>
              <Text allowFontScaling={false} style={styles.chipText}>
                Use rotation
              </Text>
            </Pressable>
          </ScrollView>
        </Animated.View>
      )}

      <View style={styles.eventsHeader}>
        <Text allowFontScaling={false} style={styles.sectionLabel}>
          EVENTS
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add event on this day"
          onPress={onAddEvent}
          style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}>
          <PlusIcon color={theme.today} size={13} />
          <Text allowFontScaling={false} style={styles.addText}>
            Add
          </Text>
        </Pressable>
      </View>

      {events.length === 0 ? (
        <View style={styles.empty}>
          <Text allowFontScaling={false} style={styles.emptyText}>
            No Events
          </Text>
        </View>
      ) : (
        <View style={styles.card}>
          {events.map((event, index) => (
            <View key={event.id} style={[styles.eventRow, index > 0 && styles.eventDivider]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Edit ${event.title}`}
                onPress={() => onEditEvent(event)}
                style={({ pressed }) => [styles.eventMain, pressed && styles.rowPressed]}>
                <View style={[styles.eventBar, { backgroundColor: theme.event }]} />
                <View style={styles.eventInfo}>
                  <Text allowFontScaling={false} style={styles.eventTitle} numberOfLines={1}>
                    {event.title}
                  </Text>
                  <Text allowFontScaling={false} style={styles.eventTime} numberOfLines={1}>
                    {eventTimeRange(event)}
                    {event.notes ? ` \u00b7 ${event.notes}` : ''}
                  </Text>
                </View>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Delete ${event.title}`}
                onPress={() => onDeleteEvent(event)}
                style={({ pressed }) => [styles.deleteButton, pressed && styles.pressed]}>
                <Glyph name="close" color={theme.labelSecondary} size={18} bold />
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </Animated.View>
  );
});

function makeStyles(theme: CalendarPalette) {
  return StyleSheet.create({
    panel: { paddingHorizontal: 12, paddingTop: 6, gap: 8 },
    headerRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, paddingHorizontal: 4 },
    headerText: { flex: 1, gap: 2 },
    dateHeading: { color: theme.label, fontSize: 22, fontWeight: '800', letterSpacing: -0.3 },
    subtitle: { color: theme.labelSecondary, fontSize: 13, lineHeight: 18 },
    badgeButton: { minHeight: TOUCH, minWidth: TOUCH, alignItems: 'flex-end', justifyContent: 'center' },
    overrideLink: { color: theme.today, fontSize: 13, fontWeight: '700' },
    strip: {
      minHeight: TOUCH,
      borderRadius: 999,
      backgroundColor: theme.glass,
      borderWidth: 1,
      borderColor: theme.glassBorder,
      paddingHorizontal: 14,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    stripDot: { width: 9, height: 9, borderRadius: 999 },
    stripLabel: { flex: 1, color: theme.label, fontSize: 14, fontWeight: '600' },
    chips: { gap: 8, paddingVertical: 2, paddingHorizontal: 2 },
    chip: {
      minHeight: TOUCH,
      paddingHorizontal: 14,
      borderRadius: 999,
      backgroundColor: theme.glass,
      borderWidth: 1,
      borderColor: theme.glassBorder,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    chipDot: { width: 8, height: 8, borderRadius: 999 },
    chipText: { color: theme.label, fontSize: 13, fontWeight: '700', letterSpacing: 0.3 },
    pressed: { opacity: 0.55 },
    eventsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingRight: 2 },
    sectionLabel: { color: theme.labelSecondary, fontSize: 11, fontWeight: '700', letterSpacing: 0.8, paddingHorizontal: 4 },
    addButton: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: TOUCH, paddingHorizontal: 8 },
    addText: { color: theme.today, fontSize: 14, fontWeight: '600' },
    empty: { paddingVertical: 22, alignItems: 'center', backgroundColor: theme.card, borderRadius: 20 },
    emptyText: { color: theme.labelSecondary, fontSize: 15, fontWeight: '500' },
    card: {
      backgroundColor: theme.card,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: theme.glassBorder,
      paddingHorizontal: 12,
      paddingVertical: 2,
    },
    eventRow: { flexDirection: 'row', alignItems: 'center' },
    eventDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.separator },
    eventMain: { flex: 1, minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
    rowPressed: { opacity: 0.65 },
    eventBar: { width: 3, alignSelf: 'stretch', borderRadius: 2 },
    eventInfo: { flex: 1, gap: 2 },
    eventTitle: { color: theme.label, fontSize: 15, fontWeight: '600' },
    eventTime: { color: theme.labelSecondary, fontSize: 12 },
    deleteButton: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  });
}
