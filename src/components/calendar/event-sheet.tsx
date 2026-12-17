// Apple-style grouped New / Edit Event & Reminder sheet.
import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { addDays, format, parseISO } from 'date-fns';
import { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CalendarPalette } from '@/constants/calendar';
import { useCalendarTheme } from '@/hooks/use-calendar-theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useStatusColors } from '@/hooks/use-status-colors';
import {
  ALERT_OPTIONS,
  alertLabel,
  EVENT_KIND,
  REMINDER_KIND,
  validateEvent,
  type DayEvent,
  type EventDraft,
} from '@/lib/event-plan';

import { Glyph } from './icons';
import { Pill, TOUCH } from './pills';

type PickerTarget = 'startDate' | 'startTime' | 'endDate' | 'endTime';

type Props = {
  date: string;
  event: DayEvent | null;
  onClose: () => void;
  onSave: (date: string, draft: EventDraft) => Promise<void>;
  onDelete?: (event: DayEvent) => Promise<void>;
};

function defaultEndTime(time: string): string {
  const [hh, mm] = time.split(':').map(Number);
  return `${String((hh + 1) % 24).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function timeLabel(time: string): string {
  const [hh, mm] = time.split(':').map(Number);
  const d = new Date(2000, 0, 1, hh, mm);
  return format(d, 'h:mm a');
}

// Mounted only while open (keyed by parent), so initial state comes straight from props.
export function EventSheet({ date, event, onClose, onSave, onDelete }: Props) {
  const insets = useSafeAreaInsets();
  const theme = useCalendarTheme();
  const statusColors = useStatusColors();
  const scheme = useColorScheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const initialStart = event ? format(event.startsAt, 'yyyy-MM-dd') : date;
  const initialStartTime = event ? format(event.startsAt, 'HH:mm') : '09:00';
  const [kind, setKind] = useState<string>(event?.kind === REMINDER_KIND ? REMINDER_KIND : EVENT_KIND);
  const [title, setTitle] = useState(event?.title ?? '');
  const [notes, setNotes] = useState(event?.notes ?? '');
  const [allDay, setAllDay] = useState(event?.allDay ?? false);
  const [startDate, setStartDate] = useState(initialStart);
  const [startTime, setStartTime] = useState(initialStartTime);
  const [endDate, setEndDate] = useState(event ? format(event.endsAt, 'yyyy-MM-dd') : date);
  const [endTime, setEndTime] = useState(
    event && !event.allDay ? format(event.endsAt, 'HH:mm') : event ? defaultEndTime(initialStartTime) : '10:00',
  );
  const [alert, setAlert] = useState<number | null>(event?.alert ?? null);
  const [picker, setPicker] = useState<PickerTarget | null>(null);
  const [alertOpen, setAlertOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const endDisplayDate = allDay ? format(addDays(parseISO(startDate), 1), 'yyyy-MM-dd') : endDate;

  const save = async () => {
    const draft: EventDraft = {
      title: title.trim(),
      ...(allDay ? {} : { time: startTime, endTime, ...(endDate !== startDate ? { endDate } : {}) }),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
      kind,
      ...(alert !== null ? { alert } : {}),
    };
    const invalid = validateEvent(draft);
    if (invalid) {
      setError(invalid);
      return;
    }
    if (!allDay && endDate < startDate) {
      setError('End date cannot be before start date.');
      return;
    }
    if (!allDay && endDate === startDate && endTime <= startTime) {
      setError('End time must be after start time on the same day.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(startDate, draft);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!event || !onDelete) return;
    setSaving(true);
    setError(null);
    try {
      await onDelete(event);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const pickerValue =
    picker === 'startDate'
      ? parseISO(startDate)
      : picker === 'endDate'
        ? parseISO(endDate)
        : parseISO(`2000-01-01T${picker === 'startTime' ? startTime : endTime}:00`);

  const onPickerChange = (_: unknown, d: Date) => {
    if (!picker) return;
    if (picker === 'startDate') {
      const next = format(d, 'yyyy-MM-dd');
      setStartDate(next);
      if (endDate < next) setEndDate(next);
    } else if (picker === 'endDate') {
      setEndDate(format(d, 'yyyy-MM-dd'));
    } else if (picker === 'startTime') {
      setStartTime(format(d, 'HH:mm'));
    } else {
      setEndTime(format(d, 'HH:mm'));
    }
  };

  const categoryColor = kind === REMINDER_KIND ? statusColors.POST : theme.event;
  const canSave = title.trim().length > 0 && !saving;

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Pill onPress={onClose} accessibilityLabel="Close event editor" style={styles.iconPill}>
            <Glyph name="close" color={theme.label} size={22} bold />
          </Pill>
          <View style={styles.segment}>
            {[
              { key: EVENT_KIND, label: 'Event' },
              { key: REMINDER_KIND, label: 'Reminder' },
            ].map((tab) => {
              const active = kind === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={tab.label}
                  onPress={() => setKind(tab.key)}
                  style={[styles.segmentItem, active && styles.segmentActive]}>
                  <Text allowFontScaling={false} style={[styles.segmentText, active && styles.segmentTextActive]}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Pill
            onPress={save}
            accessibilityLabel="Save event"
            disabled={!canSave}
            style={[styles.iconPill, styles.savePill]}>
            <Glyph name="check" color="#FFFFFF" size={20} bold />
          </Pill>
        </View>

        <Animated.View entering={FadeIn.duration(200)} style={styles.flex}>
          <ScrollView
            contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 24 }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {error && (
              <Text allowFontScaling={false} style={styles.error}>
                {error}
              </Text>
            )}

            <View style={styles.group}>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder={kind === REMINDER_KIND ? 'Reminder title' : 'Event title'}
                placeholderTextColor={theme.labelTertiary}
                maxLength={200}
                returnKeyType="next"
                style={styles.titleInput}
              />
              <View style={styles.divider} />
              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder="Location / Notes"
                placeholderTextColor={theme.labelTertiary}
                maxLength={5000}
                multiline
                style={styles.notesInput}
              />
            </View>

            <View style={styles.group}>
              <View style={styles.row}>
                <Text allowFontScaling={false} style={styles.rowLabel}>
                  All-day
                </Text>
                <Switch
                  value={allDay}
                  onValueChange={setAllDay}
                  trackColor={{ false: theme.separator, true: theme.today }}
                  thumbColor="#FFFFFF"
                  ios_backgroundColor={theme.separator}
                />
              </View>
              <View style={styles.divider} />
              <View style={styles.row}>
                <Text allowFontScaling={false} style={styles.rowLabel}>
                  Starts
                </Text>
                <View style={styles.pillRow}>
                  <Pill
                    accessibilityLabel="Change start date"
                    onPress={() => setPicker('startDate')}
                    style={styles.valuePill}>
                    <Text allowFontScaling={false} style={styles.valueText}>
                      {format(parseISO(startDate), 'EEE, MMM d')}
                    </Text>
                  </Pill>
                  {!allDay && (
                    <Pill
                      accessibilityLabel="Change start time"
                      onPress={() => setPicker('startTime')}
                      style={[styles.valuePill, styles.timePill]}>
                      <Text allowFontScaling={false} style={styles.valueText}>
                        {timeLabel(startTime)}
                      </Text>
                    </Pill>
                  )}
                </View>
              </View>
              <View style={styles.divider} />
              <View style={styles.row}>
                <Text allowFontScaling={false} style={styles.rowLabel}>
                  Ends
                </Text>
                <View style={styles.pillRow}>
                  <Pill
                    accessibilityLabel={allDay ? 'All-day events end the next day' : 'Change end date'}
                    onPress={() => !allDay && setPicker('endDate')}
                    disabled={allDay}
                    style={[styles.valuePill, allDay && styles.pillDisabled]}>
                    <Text allowFontScaling={false} style={styles.valueText}>
                      {format(parseISO(endDisplayDate), 'EEE, MMM d')}
                    </Text>
                  </Pill>
                  {!allDay && (
                    <Pill
                      accessibilityLabel="Change end time"
                      onPress={() => setPicker('endTime')}
                      style={[styles.valuePill, styles.timePill]}>
                      <Text allowFontScaling={false} style={styles.valueText}>
                        {timeLabel(endTime)}
                      </Text>
                    </Pill>
                  )}
                </View>
              </View>
            </View>

            <View style={styles.group}>
              <View style={styles.row}>
                <Text allowFontScaling={false} style={styles.rowLabel}>
                  Repeat
                </Text>
                <Text allowFontScaling={false} style={styles.rowValue}>
                  Never
                </Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.row}>
                <Text allowFontScaling={false} style={styles.rowLabel}>
                  Category / Color
                </Text>
                <View style={styles.categoryValue}>
                  <View style={[styles.categoryDot, { backgroundColor: categoryColor }]} />
                  <Text allowFontScaling={false} style={styles.rowValue}>
                    {kind === REMINDER_KIND ? 'Reminder' : 'Personal Event'}
                  </Text>
                </View>
              </View>
              <View style={styles.divider} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Change alert timing"
                onPress={() => setAlertOpen(true)}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
                <Text allowFontScaling={false} style={styles.rowLabel}>
                  Alert
                </Text>
                <View style={styles.categoryValue}>
                  <Text allowFontScaling={false} style={styles.rowValue}>
                    {alertLabel(alert)}
                  </Text>
                  <Glyph name="right" color={theme.labelSecondary} size={20} bold />
                </View>
              </Pressable>
            </View>

            {event && onDelete ? (
              <View style={styles.group}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Delete event"
                  disabled={saving}
                  onPress={remove}
                  style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
                  <Text allowFontScaling={false} style={[styles.rowLabel, styles.destructive]}>
                    Delete {kind === REMINDER_KIND ? 'Reminder' : 'Event'}
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </ScrollView>
        </Animated.View>

        <Modal visible={!!picker} transparent animationType="fade" onRequestClose={() => setPicker(null)}>
          <View style={styles.pickerBackdrop}>
            <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close picker" onPress={() => setPicker(null)} />
            <View style={styles.pickerCard}>
              <View style={styles.pickerHeader}>
                <Text allowFontScaling={false} style={styles.pickerTitle}>
                  {picker === 'startDate'
                    ? 'Start date'
                    : picker === 'startTime'
                      ? 'Start time'
                      : picker === 'endDate'
                        ? 'End date'
                        : 'End time'}
                </Text>
                <Pill onPress={() => setPicker(null)} accessibilityLabel="Done picking" style={styles.donePill}>
                  <Text allowFontScaling={false} style={styles.doneText}>
                    Done
                  </Text>
                </Pill>
              </View>
              {picker && (
                <DateTimePicker
                  value={pickerValue}
                  mode={picker === 'startDate' || picker === 'endDate' ? 'date' : 'time'}
                  display={picker === 'startDate' || picker === 'endDate' ? 'inline' : 'spinner'}
                  presentation="inline"
                  is24Hour={false}
                  accentColor={theme.today}
                  themeVariant={scheme === 'dark' ? 'dark' : 'light'}
                  minimumDate={picker === 'endDate' ? parseISO(startDate) : undefined}
                  onValueChange={onPickerChange}
                />
              )}
            </View>
          </View>
        </Modal>

        <Modal visible={alertOpen} transparent animationType="fade" onRequestClose={() => setAlertOpen(false)}>
          <View style={styles.pickerBackdrop}>
            <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close alert options" onPress={() => setAlertOpen(false)} />
            <View style={[styles.alertCard, { marginBottom: Math.max(insets.bottom, 12) }]}>
              <Text allowFontScaling={false} style={styles.pickerTitle}>
                Alert
              </Text>
              {ALERT_OPTIONS.map((option, i) => {
                const active = (alert ?? null) === option.minutes;
                return (
                  <Pressable
                    key={option.label}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      setAlert(option.minutes);
                      setAlertOpen(false);
                    }}
                    style={({ pressed }) => [styles.alertRow, i > 0 && styles.alertDivider, pressed && styles.rowPressed]}>
                    <Text allowFontScaling={false} style={[styles.rowLabel, active && styles.alertActive]}>
                      {option.label}
                    </Text>
                    {active && <Glyph name="check" color={theme.today} size={18} bold />}
                  </Pressable>
                );
              })}
            </View>
          </View>
        </Modal>
      </View>
    </Modal>
  );
}

function makeStyles(theme: CalendarPalette) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.canvas },
    flex: { flex: 1 },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 12,
      paddingVertical: 6,
      gap: 8,
    },
    iconPill: { paddingHorizontal: 0, width: TOUCH, backgroundColor: theme.card },
    savePill: { backgroundColor: theme.today },
    segment: {
      flexDirection: 'row',
      backgroundColor: theme.card,
      borderRadius: 999,
      padding: 2,
    },
    segmentItem: { minHeight: 36, paddingHorizontal: 18, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
    segmentActive: { backgroundColor: theme.elevated },
    segmentText: { color: theme.labelSecondary, fontSize: 14, fontWeight: '600' },
    segmentTextActive: { color: theme.label, fontWeight: '700' },
    content: { paddingHorizontal: 12, paddingTop: 10, gap: 14 },
    error: { color: theme.today, fontSize: 13, fontWeight: '600', paddingHorizontal: 6 },
    group: {
      backgroundColor: theme.card,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: theme.glassBorder,
      overflow: 'hidden',
    },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: theme.separator, marginLeft: 14 },
    titleInput: { color: theme.label, fontSize: 20, fontWeight: '700', paddingHorizontal: 14, paddingVertical: 12, minHeight: 52 },
    notesInput: {
      color: theme.label,
      fontSize: 15,
      paddingHorizontal: 14,
      paddingVertical: 12,
      minHeight: 56,
      textAlignVertical: 'top',
    },
    row: {
      minHeight: 52,
      paddingHorizontal: 14,
      paddingVertical: 8,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    rowPressed: { backgroundColor: theme.pressed },
    rowLabel: { color: theme.label, fontSize: 15, fontWeight: '500' },
    rowValue: { color: theme.labelSecondary, fontSize: 15, fontWeight: '500' },
    pillRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
    valuePill: { paddingHorizontal: 12, backgroundColor: theme.elevated },
    timePill: { paddingHorizontal: 10 },
    pillDisabled: { opacity: 0.55 },
    valueText: { color: theme.label, fontSize: 14, fontWeight: '600' },
    categoryValue: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    categoryDot: { width: 9, height: 9, borderRadius: 999 },
    destructive: { color: theme.today, fontWeight: '600' },
    pickerBackdrop: { flex: 1, backgroundColor: theme.scrim, justifyContent: 'center', paddingHorizontal: 16 },
    pickerCard: {
      backgroundColor: theme.card,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: theme.glassBorder,
      padding: 12,
    },
    pickerHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 6 },
    pickerTitle: { color: theme.label, fontSize: 17, fontWeight: '700', paddingHorizontal: 6 },
    donePill: { paddingHorizontal: 14, backgroundColor: theme.elevated },
    doneText: { color: theme.today, fontSize: 14, fontWeight: '700' },
    alertCard: {
      backgroundColor: theme.card,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: theme.glassBorder,
      padding: 6,
      maxHeight: '80%',
    },
    alertRow: {
      minHeight: 50,
      paddingHorizontal: 12,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    alertDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.separator },
    alertActive: { color: theme.today, fontWeight: '700' },
  });
}
