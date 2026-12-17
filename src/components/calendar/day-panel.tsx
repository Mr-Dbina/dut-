// Selected Day Panel shown under the month grid in List mode.
import { format, parseISO } from 'date-fns';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Calendar } from '@/constants/calendar';
import { dayHours, MODIFIER_LABELS, STATUS_COLORS, STATUS_LABELS, STATUS_SHORT_LABELS } from '@/constants/status';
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
};

export function DayPanel({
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
}: Props) {
  const heading = format(parseISO(date), 'EEEE, MMMM d');
  const status = day?.status;

  return (
    <View style={styles.panel}>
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
        {status ? <Badge label={STATUS_SHORT_LABELS[status]} color={STATUS_COLORS[status]} /> : null}
      </View>

      <View style={styles.card}>
        <Text allowFontScaling={false} style={styles.sectionLabel}>
          SHIFT
        </Text>
        <View style={styles.chips}>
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
            style={({ pressed }) => [styles.chip, styles.rotationChip, (pressed || saving) && styles.pressed]}>
            <Text allowFontScaling={false} style={styles.chipText}>
              Use rotation
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.eventsHeader}>
        <Text allowFontScaling={false} style={styles.sectionLabel}>
          EVENTS
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add event on this day"
          onPress={onAddEvent}
          style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}>
          <PlusIcon color={Calendar.today} size={13} />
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
                <View style={styles.eventBar} />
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
                <Glyph name="close" color={Calendar.labelSecondary} size={18} bold />
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { paddingHorizontal: 12, paddingTop: 10, gap: 10 },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, paddingHorizontal: 4 },
  headerText: { flex: 1, gap: 2 },
  dateHeading: { color: Calendar.label, fontSize: 22, fontWeight: '800', letterSpacing: -0.3 },
  subtitle: { color: Calendar.labelSecondary, fontSize: 13, lineHeight: 18 },
  card: { backgroundColor: Calendar.card, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 },
  sectionLabel: { color: Calendar.labelSecondary, fontSize: 11, fontWeight: '700', letterSpacing: 0.8, paddingHorizontal: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 8, paddingBottom: 4 },
  chip: {
    minHeight: TOUCH,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: Calendar.elevated,
    borderWidth: 1,
    borderColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  rotationChip: { backgroundColor: Calendar.elevated },
  chipDot: { width: 8, height: 8, borderRadius: 999 },
  chipText: { color: Calendar.label, fontSize: 13, fontWeight: '700', letterSpacing: 0.3 },
  pressed: { opacity: 0.55 },
  eventsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingRight: 2 },
  addButton: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36, paddingHorizontal: 8 },
  addText: { color: Calendar.today, fontSize: 14, fontWeight: '600' },
  empty: { paddingVertical: 26, alignItems: 'center', backgroundColor: Calendar.card, borderRadius: 14 },
  emptyText: { color: Calendar.labelSecondary, fontSize: 15, fontWeight: '500' },
  eventRow: { flexDirection: 'row', alignItems: 'center' },
  eventDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Calendar.separator },
  eventMain: { flex: 1, minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  rowPressed: { opacity: 0.65 },
  eventBar: { width: 3, alignSelf: 'stretch', borderRadius: 2, backgroundColor: Calendar.event },
  eventInfo: { flex: 1, gap: 2 },
  eventTitle: { color: Calendar.label, fontSize: 15, fontWeight: '600' },
  eventTime: { color: Calendar.labelSecondary, fontSize: 12 },
  deleteButton: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
});
