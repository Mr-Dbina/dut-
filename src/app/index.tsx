// Month calendar. Tap a day to override its status, or to add and delete that day's events.
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, parseISO, startOfMonth, startOfWeek } from 'date-fns';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Choice } from '@/components/choice';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { dayHours, MODIFIER_LABELS, STATUS_COLORS, STATUS_LABELS, statusOptions } from '@/constants/status';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { autoDayFor, manualDay } from '@/lib/day-status';
import { DEPARTMENTS } from '@/lib/departments';
import { groupEventsByDate, validateEvent, type DayEvent } from '@/lib/event-plan';
import { addEvent, deleteEvent, loadEvents } from '@/lib/events';
import { auth, signOut } from '@/lib/firebase';
import { rescheduleReminders } from '@/lib/reminders';
import { loadDays, setDayStatus, type DayDoc } from '@/lib/schedule';
import { useSession } from '@/lib/session';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function HomeScreen() {
  const { user, profile, daysVersion } = useSession();
  const theme = useTheme();
  const [days, setDays] = useState<{ date: string; day: DayDoc }[]>([]);
  const [events, setEvents] = useState<DayEvent[]>([]);
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selected, setSelected] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const today = format(new Date(), 'yyyy-MM-dd');

  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      Promise.all([loadDays(user.uid), loadEvents(user.uid)])
        .then(([loadedDays, loadedEvents]) => {
          setDays(loadedDays);
          setEvents(loadedEvents);
        })
        .catch((e) => setError(e instanceof Error ? e.message : String(e)));
      // daysVersion is a refresh trigger: reload after a day is confirmed from a notification.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user, daysVersion]),
  );

  const dept = DEPARTMENTS.find((d) => d.code === profile?.departmentCode);
  const options = statusOptions(dept?.shiftMode);
  const daysByDate = useMemo(() => new Map(days.map((d) => [d.date, d.day])), [days]);
  const eventsByDate = useMemo(() => groupEventsByDate(events), [events]);
  const cells = useMemo(
    () => eachDayOfInterval({ start: startOfWeek(month), end: endOfWeek(endOfMonth(month)) }),
    [month],
  );
  const selectedDay = selected ? daysByDate.get(selected) : undefined;
  const selectedEvents = selected ? eventsByDate.get(selected) ?? [] : [];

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

  const createEvent = async () => {
    if (!user || !selected) return;
    const invalid = validateEvent({ title: draftTitle });
    if (invalid) {
      setError(invalid);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const created = await addEvent(user.uid, selected, { title: draftTitle });
      setEvents((prev) => [...prev, created]);
      setDraftTitle('');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  // The route guard also redirects, but push explicitly so sign-out reads as an action.
  const endSession = async () => {
    try {
      await signOut(auth);
      router.replace('/sign-in');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const removeEvent = async (eventId: string) => {
    if (!user) return;
    setSaving(true);
    setError(null);
    try {
      await deleteEvent(user.uid, eventId);
      setEvents((prev) => prev.filter((e) => e.id !== eventId));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <ThemedText type="subtitle">Rotation</ThemedText>
          <View style={styles.actions}>
            <Choice label="Edit rotation" onPress={() => router.push('/onboarding')} />
            <Choice label="Sign out" onPress={endSession} />
          </View>
        </View>
        <View style={styles.header}>
          <ThemedText type="small" themeColor="textSecondary">
            {profile?.position} · {dept?.name} · until {profile?.rotationEnd}
          </ThemedText>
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
            const hasEvents = (eventsByDate.get(date)?.length ?? 0) > 0;
            const outside = d.getMonth() !== month.getMonth();
            return (
              <Pressable
                key={date}
                accessibilityRole="button"
                accessibilityLabel={`${format(d, 'EEEE, MMMM d')}: ${day ? STATUS_LABELS[day.status] : 'no status'}${
                  hasEvents ? ', has events' : ''
                }`}
                onPress={() => setSelected(date)}
                style={[styles.cell, date === today && { borderWidth: 2, borderColor: theme.text }]}>
                <ThemedText type="small" themeColor={outside ? 'textSecondary' : undefined}>
                  {d.getDate()}
                </ThemedText>
                <View style={styles.dotRow}>
                  {day && <View style={[styles.dot, { backgroundColor: STATUS_COLORS[day.status] }]} />}
                  {day?.confirmed && (
                    <ThemedText type="small" accessibilityLabel="Confirmed" style={styles.check}>
                      ✓
                    </ThemedText>
                  )}
                </View>
                {hasEvents && <View style={[styles.eventDot, { backgroundColor: theme.textSecondary }]} />}
              </Pressable>
            );
          })}
        </View>

        <View style={styles.legend}>
          {options.map((s) => (
            <View key={s} style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: STATUS_COLORS[s] }]} />
              <ThemedText type="small" themeColor="textSecondary">
                = {s}
              </ThemedText>
            </View>
          ))}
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

                <View style={styles.eventList}>
                  <ThemedText type="smallBold">Events</ThemedText>
                  {selectedEvents.length === 0 && (
                    <ThemedText type="small" themeColor="textSecondary">
                      No events yet.
                    </ThemedText>
                  )}
                  {selectedEvents.map((e) => (
                    <View key={e.id} style={styles.eventRow}>
                      <ThemedText type="small" numberOfLines={2} style={styles.eventTitle}>
                        {e.title}
                      </ThemedText>
                      <Choice label="Delete" disabled={saving} onPress={() => removeEvent(e.id)} />
                    </View>
                  ))}
                  <View style={styles.eventRow}>
                    <TextInput
                      value={draftTitle}
                      onChangeText={setDraftTitle}
                      placeholder="Event title"
                      placeholderTextColor={theme.textSecondary}
                      maxLength={200}
                      returnKeyType="done"
                      onSubmitEditing={createEvent}
                      style={[styles.input, { borderColor: theme.backgroundSelected, color: theme.text }]}
                    />
                    <Choice label="Add" disabled={saving || !draftTitle.trim()} onPress={createEvent} />
                  </View>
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
  header: { paddingHorizontal: Spacing.four, paddingBottom: Spacing.two },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.two,
  },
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: Spacing.two, paddingBottom: Spacing.two },
  cell: {
    flexBasis: '14.2857%',
    minHeight: 56,
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: 12,
    alignItems: 'center',
    paddingVertical: Spacing.one,
  },
  dotRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.half, minHeight: 18 },
  // Hairline keeps the light Linen dot legible on white.
  dot: { width: 11, height: 11, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(76, 20, 19, 0.25)' },
  check: { fontSize: 11, lineHeight: 14 },
  eventDot: { position: 'absolute', top: Spacing.one, right: Spacing.one, width: 6, height: 6, borderRadius: 999 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, paddingHorizontal: Spacing.four, paddingBottom: Spacing.four },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0, 0, 0, 0.4)' },
  sheet: { padding: Spacing.four, gap: Spacing.three, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  eventList: { gap: Spacing.two },
  eventRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  eventTitle: { flex: 1 },
  input: { flex: 1, borderWidth: 1, borderRadius: 8, paddingHorizontal: Spacing.two, paddingVertical: Spacing.one, minHeight: 36 },
});
