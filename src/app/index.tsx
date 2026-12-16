// Month calendar. Tap a day to override its status or reset it to the rotation.
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, parseISO, startOfMonth, startOfWeek } from 'date-fns';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Choice } from '@/components/choice';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { dayHours, MODIFIER_LABELS, STATUS_CODES, STATUS_COLORS, STATUS_LABELS } from '@/constants/status';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { autoDayFor, manualDay } from '@/lib/day-status';
import { DEPARTMENTS } from '@/lib/departments';
import { auth, signOut } from '@/lib/firebase';
import { rescheduleReminders } from '@/lib/reminders';
import { loadDays, setDayStatus, type DayDoc, type DayStatus } from '@/lib/schedule';
import { useSession } from '@/lib/session';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const CYCLE_OPTIONS: DayStatus[] = ['PRE', 'DUTY', 'POST', 'OFF'];
const SHIFT_OPTIONS: DayStatus[] = ['AM', 'PM', 'OFF'];

export default function HomeScreen() {
  const { user, profile, daysVersion } = useSession();
  const theme = useTheme();
  const [days, setDays] = useState<{ date: string; day: DayDoc }[]>([]);
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selected, setSelected] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const today = format(new Date(), 'yyyy-MM-dd');

  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      loadDays(user.uid)
        .then(setDays)
        .catch((e) => setError(e instanceof Error ? e.message : String(e)));
      // daysVersion is a refresh trigger: reload after a day is confirmed from a notification.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user, daysVersion]),
  );

  const dept = DEPARTMENTS.find((d) => d.code === profile?.departmentCode);
  const options = dept?.shiftMode === 'amPm' ? SHIFT_OPTIONS : CYCLE_OPTIONS;
  const daysByDate = useMemo(() => new Map(days.map((d) => [d.date, d.day])), [days]);
  const cells = useMemo(
    () => eachDayOfInterval({ start: startOfWeek(month), end: endOfWeek(endOfMonth(month)) }),
    [month],
  );
  const selectedDay = selected ? daysByDate.get(selected) : undefined;

  // Writes one day, updates the grid, and reschedules reminders. Reminders are a no-op on web.
  const save = useCallback(
    async (date: string, day: DayDoc) => {
      if (!user) return;
      setSaving(true);
      setError(null);
      try {
        await setDayStatus(user.uid, date, day);
        setDays((prev) => [...prev.filter((d) => d.date !== date), { date, day }].sort((a, b) => a.date.localeCompare(b.date)));
        if (profile) await rescheduleReminders(user.uid, profile.reminderTime);
        setSelected(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setSaving(false);
      }
    },
    [user, profile],
  );

  const useRotation = () => {
    if (!selected) return;
    save(selected, profile ? autoDayFor(profile, selected) : { status: 'OFF', source: 'auto' });
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <ThemedText type="subtitle">Rotation</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {profile?.position} · {dept?.name} · until {profile?.rotationEnd}
          </ThemedText>
          <View style={styles.actions}>
            <Choice label="Edit rotation" onPress={() => router.push('/onboarding')} />
            <Choice label="Sign out" onPress={() => signOut(auth)} />
          </View>
        </View>

        {error && (
          <ThemedText type="small" style={styles.error}>
            {error}
          </ThemedText>
        )}

        <View style={styles.monthBar}>
          <Choice label="‹" accessibilityLabel="Previous month" onPress={() => setMonth((m) => addMonths(m, -1))} />
          <ThemedText type="smallBold">{format(month, 'MMMM yyyy')}</ThemedText>
          <Choice label="›" accessibilityLabel="Next month" onPress={() => setMonth((m) => addMonths(m, 1))} />
        </View>

        <View style={styles.weekdays}>
          {WEEKDAYS.map((w) => (
            <ThemedText key={w} type="small" themeColor="textSecondary" style={styles.weekday}>
              {w}
            </ThemedText>
          ))}
        </View>

        <View style={styles.grid}>
          {cells.map((d) => {
            const date = format(d, 'yyyy-MM-dd');
            const day = daysByDate.get(date);
            const outside = d.getMonth() !== month.getMonth();
            return (
              <Pressable
                key={date}
                accessibilityRole="button"
                accessibilityLabel={`${format(d, 'EEEE, MMMM d')}: ${day ? STATUS_LABELS[day.status] : 'no status'}`}
                onPress={() => setSelected(date)}
                style={[styles.cell, date === today && { borderColor: theme.text }]}>
                <ThemedText type="small" themeColor={outside ? 'textSecondary' : undefined}>
                  {d.getDate()}
                </ThemedText>
                {day && (
                  <ThemedText type="smallBold" style={{ color: STATUS_COLORS[day.status] }}>
                    {STATUS_CODES[day.status]}
                  </ThemedText>
                )}
                {day?.confirmed && (
                  <ThemedText type="small" accessibilityLabel="Confirmed">
                    ✓
                  </ThemedText>
                )}
              </Pressable>
            );
          })}
        </View>
      </SafeAreaView>

      <Modal visible={!!selected} transparent animationType="fade" onRequestClose={() => setSelected(null)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close" onPress={() => setSelected(null)} />
          <ThemedView style={styles.sheet}>
            {selected && (
              <>
                <ThemedText type="smallBold">{format(parseISO(selected), 'EEEE, MMM d, yyyy')}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {selectedDay
                    ? `${STATUS_LABELS[selectedDay.status]} · ${dayHours(selectedDay)}${selectedDay.modifier ? ` · ${MODIFIER_LABELS[selectedDay.modifier]}` : ''}`
                    : 'No status saved yet.'}
                </ThemedText>
                <View style={styles.pills}>
                  {options.map((s) => (
                    <Choice
                      key={s}
                      label={STATUS_LABELS[s]}
                      color={STATUS_COLORS[s]}
                      selected={selectedDay?.status === s && selectedDay.source === 'manual'}
                      disabled={saving}
                      onPress={() => save(selected, manualDay(s))}
                    />
                  ))}
                </View>
                <View style={styles.pills}>
                  <Choice label="Use rotation" disabled={saving} onPress={useRotation} />
                  <Choice label="Cancel" disabled={saving} onPress={() => setSelected(null)} />
                </View>
              </>
            )}
          </ThemedView>
        </View>
      </Modal>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safe: { flex: 1, width: '100%', maxWidth: 640 },
  header: { padding: Spacing.four, gap: Spacing.two },
  error: { paddingHorizontal: Spacing.four },
  actions: { flexDirection: 'row', gap: Spacing.two },
  monthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.two,
  },
  weekdays: { flexDirection: 'row', paddingHorizontal: Spacing.two },
  weekday: { flexBasis: '14.2857%', textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: Spacing.two, paddingBottom: Spacing.four },
  cell: {
    flexBasis: '14.2857%',
    minHeight: 56,
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: 12,
    alignItems: 'center',
    paddingVertical: Spacing.one,
  },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0, 0, 0, 0.4)' },
  sheet: { padding: Spacing.four, gap: Spacing.three, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
