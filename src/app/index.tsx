// Apple Calendar-style calendar screen: List, Compact, Stacked, Details + Year overview.
import { addDays, addMonths, format, parseISO, startOfMonth } from 'date-fns';
import { StatusBar } from 'expo-status-bar';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomBar } from '@/components/calendar/bottom-bar';
import { DayPanel } from '@/components/calendar/day-panel';
import { DutySheet } from '@/components/calendar/duty-sheet';
import { EditStatusSheet } from '@/components/calendar/edit-status-sheet';
import { EventSheet } from '@/components/calendar/event-sheet';
import { CalendarHeader } from '@/components/calendar/header';
import { MonthGrid } from '@/components/calendar/month-grid';
import { MultiMonthView } from '@/components/calendar/multi-month-view';
import { LayersSheet, SearchSheet, UpcomingSheet } from '@/components/calendar/sheets';
import { YearOverview } from '@/components/calendar/year-overview';
import type { CalendarPalette } from '@/constants/calendar';
import { EDIT_STATUSES, statusOptions } from '@/constants/status';
import { useCalendarTheme } from '@/hooks/use-calendar-theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useHorizontalSwipe } from '@/hooks/use-horizontal-swipe';
import {
  currentStatusColorOverrides,
  resetStatusColors,
  setStatusColor,
} from '@/hooks/use-status-colors';
import { manualDay } from '@/lib/day-status';
import { DEPARTMENTS } from '@/lib/departments';
import {
  activeBlock,
  blockForDate,
  clearForwardDates,
  normalizeBlocks,
  shiftCycleForward,
  upsertBlock,
  withoutDates,
  type DutyBlock,
} from '@/lib/duty-blocks';
import { updateDutyWidget } from '@/lib/duty-widget';
import { groupEventsByDate, type DayEvent, type EventDraft } from '@/lib/event-plan';
import { deleteEvent, loadEvents, saveEvent } from '@/lib/events';
import { auth, signOut } from '@/lib/firebase';
import { cancelEventAlert, rescheduleReminders, syncEventAlert } from '@/lib/reminders';
import {
  clearDayStatus,
  clearDayStatuses,
  commitDayChanges,
  loadDays,
  planDutyBlockDelete,
  planDutyBlockSave,
  saveStatusColors,
  setDayStatus,
  setDayStatuses,
  type DayDoc,
  type DayStatus,
} from '@/lib/schedule';
import { isAmPm } from '@/lib/rotation';
import { useSession } from '@/lib/session';
import { withStatusColor } from '@/lib/status-colors';
import { planWidget } from '@/lib/widget-plan';
import { DEFAULT_LAYERS, DEFAULT_VIEW_MODE, type Layers, type ViewMode } from '@/lib/calendar-view';
import type { EditScope } from '@/components/calendar/edit-status-sheet';

export default function HomeScreen() {
  const { user, profile, daysVersion, setProfile } = useSession();
  const theme = useCalendarTheme();
  const scheme = useColorScheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [days, setDays] = useState<{ date: string; day: DayDoc }[]>([]);
  const [daysLoaded, setDaysLoaded] = useState(false);
  const [events, setEvents] = useState<DayEvent[]>([]);
  const today = format(new Date(), 'yyyy-MM-dd');
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selectedDate, setSelectedDate] = useState(today);
  const [viewMode, setViewMode] = useState<ViewMode>(DEFAULT_VIEW_MODE);
  const [layers, setLayers] = useState<Layers>(DEFAULT_LAYERS);
  const [yearView, setYearView] = useState(false);
  const [overviewYear, setOverviewYear] = useState(() => new Date().getFullYear());
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);
  const [upcomingOpen, setUpcomingOpen] = useState(false);
  const [eventSheet, setEventSheet] = useState<{ date: string; event: DayEvent | null } | null>(null);
  const [editStatusOpen, setEditStatusOpen] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [dutySheet, setDutySheet] = useState<{ block: DutyBlock | null } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      Promise.all([loadDays(user.uid), loadEvents(user.uid)])
        .then(([loadedDays, loadedEvents]) => {
          setDays(loadedDays);
          setDaysLoaded(true);
          setEvents(loadedEvents);
        })
        .catch((e) => setError(e instanceof Error ? e.message : String(e)));
      // daysVersion is a refresh trigger: reload after a day is confirmed from a notification.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user, daysVersion]),
  );

  const dept = DEPARTMENTS.find((d) => d.code === profile?.departmentCode);
  const blocks = useMemo(() => (profile ? normalizeBlocks(profile) : []), [profile]);
  const options = statusOptions(dept?.shiftMode, activeBlock(blocks, today)?.dutyShift);
  useEffect(() => {
    if (daysLoaded) updateDutyWidget(planWidget({ days, blocks, events }, parseISO(today)));
  }, [daysLoaded, days, blocks, events, today]);
  const daysByDate = useMemo(() => new Map(days.map((d) => [d.date, d.day])), [days]);
  const eventsByDate = useMemo(() => groupEventsByDate(events), [events]);
  const selectedDay = daysByDate.get(selectedDate);
  const selectedEvents = eventsByDate.get(selectedDate) ?? [];

  const jumpToDate = useCallback((date: string) => {
    setSelectedDate(date);
    setMonth(startOfMonth(parseISO(date)));
    setYearView(false);
  }, []);

  const goToday = useCallback(() => {
    const now = new Date();
    setMonth(startOfMonth(now));
    setSelectedDate(format(now, 'yyyy-MM-dd'));
    setYearView(false);
  }, []);

  const changeMonth = useCallback(
    (delta: number) => {
      const next = addMonths(month, delta);
      setMonth(next);
      const selected = parseISO(selectedDate);
      if (selected.getFullYear() !== next.getFullYear() || selected.getMonth() !== next.getMonth()) {
        setSelectedDate(format(next, 'yyyy-MM-dd'));
      }
    },
    [month, selectedDate],
  );

  const prevMonth = useCallback(() => changeMonth(-1), [changeMonth]);
  const nextMonth = useCallback(() => changeMonth(1), [changeMonth]);

  // Swipe on the month grid steps whole months; swipe on the day panel steps single days.
  const swipeMonth = useHorizontalSwipe({ onSwipeLeft: nextMonth, onSwipeRight: prevMonth });

  const stepDay = useCallback(
    (delta: number) => {
      const next = addDays(parseISO(selectedDate), delta);
      setSelectedDate(format(next, 'yyyy-MM-dd'));
      setMonth(startOfMonth(next));
    },
    [selectedDate],
  );

  const prevDay = useCallback(() => stepDay(-1), [stepDay]);
  const nextDay = useCallback(() => stepDay(1), [stepDay]);

  const stepYear = useCallback((delta: number) => setOverviewYear((y) => y + delta), []);
  const prevYear = useCallback(() => stepYear(-1), [stepYear]);
  const nextYear = useCallback(() => stepYear(1), [stepYear]);

  const handleSaveEvent = async (date: string, draft: EventDraft) => {
    if (!user || !eventSheet) return;
    const editingId = eventSheet.event?.id ?? null;
    const saved = await saveEvent(user.uid, editingId, date, draft);
    setEvents((prev) => (editingId ? prev.map((e) => (e.id === saved.id ? saved : e)) : [...prev, saved]));
    syncEventAlert(saved).catch((e) => console.warn('Event alert not scheduled', e));
    setEventSheet(null);
    jumpToDate(date);
  };

  const removeEvent = useCallback(
    async (event: DayEvent) => {
      if (!user) return;
      setError(null);
      try {
        await deleteEvent(user.uid, event.id);
        setEvents((prev) => prev.filter((e) => e.id !== event.id));
        cancelEventAlert(event.id).catch(() => {});
        setEventSheet((open) => (open?.event?.id === event.id ? null : open));
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        throw e;
      }
    },
    [user],
  );

  const endSession = async () => {
    setLayersOpen(false);
    try {
      await signOut(auth);
      updateDutyWidget([]);
      router.replace('/sign-in');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const openYearView = useCallback(() => {
    if (!yearView) setOverviewYear(month.getFullYear());
    setYearView((v) => !v);
  }, [yearView, month]);

  const openSearch = useCallback(() => setSearchOpen(true), []);
  const openNewEvent = useCallback(() => setEventSheet({ date: selectedDate, event: null }), [selectedDate]);
  const editEvent = useCallback(
    (event: DayEvent) => setEventSheet({ date: format(event.startsAt, 'yyyy-MM-dd'), event }),
    [],
  );
  const deleteEventFromPanel = useCallback(
    (event: DayEvent) => {
      removeEvent(event).catch(() => {});
    },
    [removeEvent],
  );
  const updateStatusColor = useCallback(
    async (target: DayStatus, color: string) => {
      setStatusColor(target, color);
      if (!user) return;
      try {
        await saveStatusColors(user.uid, withStatusColor(currentStatusColorOverrides(), target, color));
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    },
    [user],
  );

  const resetColors = useCallback(async () => {
    resetStatusColors();
    if (!user) return;
    try {
      await saveStatusColors(user.uid, {});
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [user]);

  const selectedBlock = blockForDate(blocks, selectedDate);
  const selectedDeptName = DEPARTMENTS.find((d) => d.code === selectedBlock?.departmentCode)?.name;

  // Firestore writes run after the UI updates. A rejected write rolls back; a stalled one (offline)
  // stays queued in the native cache and syncs later, so the sheet never waits on the network.
  const syncInBackground = useCallback((write: Promise<void>, rollback: () => void) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) setError('Saved on this device. It will sync when the connection is back.');
    }, 15000);
    write
      .then(() => setError((e) => (e?.startsWith('Saved on this device') ? null : e)))
      .catch((e) => {
        rollback();
        setError(`Couldn't save: ${e instanceof Error ? e.message : String(e)}. Changes undone — try again.`);
      })
      .finally(() => {
        settled = true;
        clearTimeout(timer);
      });
  }, []);

  // Shows the new days at once, reschedules reminders from them, and syncs the write in the background.
  const applyDays = useCallback(
    (next: { date: string; day: DayDoc }[], write: () => Promise<void>, rollback: () => void) => {
      if (!user) return;
      setDays(next);
      if (profile) {
        rescheduleReminders(user.uid, profile.reminderTime, next).catch((e) => console.warn('Reminders not scheduled', e));
      }
      syncInBackground(write(), rollback);
    },
    [user, profile, syncInBackground],
  );

  // Applies an edit from the status sheet: one day only, or the cycle shifted from this date on.
  const applyEditStatus = useCallback(
    (nextStatus: DayStatus, scope: EditScope) => {
      if (!user) return;
      setError(null);
      const prev = days;
      try {
        let entries: { date: string; day: DayDoc }[];
        if (scope === 'day') {
          entries = [{ date: selectedDate, day: manualDay(nextStatus) }];
        } else {
          const block = blockForDate(blocks, selectedDate);
          if (!block) throw new Error('No duty block covers this date.');
          const before = prev.filter((d) => d.date >= block.startDate && d.date < selectedDate).map((d) => d.day.status);
          entries = shiftCycleForward(block, selectedDate, nextStatus, before.filter(isAmPm).at(-1)).map((entry) => ({ date: entry.date, day: manualDay(entry.status) }));
        }
        const byDate = new Set(entries.map((entry) => entry.date));
        const next = [...prev.filter((d) => !byDate.has(d.date)), ...entries].sort((a, b) => a.date.localeCompare(b.date));
        applyDays(
          next,
          () => (scope === 'day' ? setDayStatus(user.uid, selectedDate, entries[0].day) : setDayStatuses(user.uid, entries)),
          () => setDays(prev),
        );
        setEditStatusOpen(false);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    },
    [user, days, blocks, selectedDate, applyDays],
  );

  // Clears the status from the sheet: just this day, or from this date through the block's end.
  const clearEditStatus = useCallback(
    (scope: EditScope) => {
      if (!user) return;
      setError(null);
      const prev = days;
      try {
        let dates = [selectedDate];
        if (scope !== 'day') {
          const block = blockForDate(blocks, selectedDate);
          if (!block) throw new Error('No duty block covers this date.');
          dates = clearForwardDates(block, selectedDate);
        }
        applyDays(
          withoutDates(prev, dates),
          () => (scope === 'day' ? clearDayStatus(user.uid, selectedDate) : dates.length > 0 ? clearDayStatuses(user.uid, dates) : Promise.resolve()),
          () => setDays(prev),
        );
        setEditStatusOpen(false);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    },
    [user, days, blocks, selectedDate, applyDays],
  );

  // Saves a new/edited duty block. Existing blocks keep their history; overlaps are truncated.
  // Only changed day docs are written, diffed against the days already on screen.
  const saveDuty = useCallback(
    (next: DutyBlock) => {
      if (!user || !profile) return;
      setError(null);
      const prevDays = days;
      const prevProfile = profile;
      try {
        const nextBlocks = upsertBlock(normalizeBlocks(profile), next);
        const plan = planDutyBlockSave(nextBlocks, { ...profile, statusColors: currentStatusColorOverrides() }, prevDays);
        setProfile(plan.profile);
        applyDays(
          plan.next,
          () => commitDayChanges(user.uid, plan.profile, plan.sets, plan.deletes),
          () => {
            setDays(prevDays);
            setProfile(prevProfile);
          },
        );
        setDutySheet(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    },
    [user, profile, days, setProfile, applyDays],
  );

  // Deletes one duty block and its auto-generated days; other blocks and manual overrides stay.
  const removeDuty = useCallback(
    (target: DutyBlock) => {
      if (!user || !profile) return;
      setError(null);
      const prevDays = days;
      const prevProfile = profile;
      const remaining = normalizeBlocks(profile).filter((b) => b.id !== target.id);
      const plan = planDutyBlockDelete(remaining, target, { ...profile, statusColors: currentStatusColorOverrides() }, prevDays);
      setProfile(plan.profile);
      applyDays(
        plan.next,
        () => commitDayChanges(user.uid, plan.profile, [], plan.deletes),
        () => {
          setDays(prevDays);
          setProfile(prevProfile);
        },
      );
      setDutySheet(null);
    },
    [user, profile, days, setProfile, applyDays],
  );

  const selectMonth = useCallback(
    (index: number) => {
      const next = new Date(overviewYear, index, 1);
      setMonth(next);
      setSelectedDate(format(next, 'yyyy-MM-dd'));
      setYearView(false);
    },
    [overviewYear],
  );
  const openLayers = useCallback(() => setLayersOpen(true), []);
  const openUpcoming = useCallback(() => setUpcomingOpen(true), []);
  const closeLayers = useCallback(() => setLayersOpen(false), []);
  const closeUpcoming = useCallback(() => setUpcomingOpen(false), []);
  const pickFromUpcoming = useCallback(
    (date: string) => {
      setUpcomingOpen(false);
      jumpToDate(date);
    },
    [jumpToDate],
  );

  const monthKey = `${month.getFullYear()}-${month.getMonth()}`;

  return (
    <View style={styles.container}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <CalendarHeader
          year={yearView ? overviewYear : month.getFullYear()}
          yearView={yearView}
          mode={viewMode}
          menuOpen={menuOpen}
          onMenuOpenChange={setMenuOpen}
          onYearPress={openYearView}
          onModeChange={setViewMode}
          onSearch={openSearch}
          onAdd={() => setAddMenuOpen(true)}
        />

        {error && (
          <Text allowFontScaling={false} style={styles.error} numberOfLines={2}>
            {error}
          </Text>
        )}

        <Animated.View style={styles.body}>
          {yearView ? (
            <Animated.View key={`year-${overviewYear}`} entering={FadeIn.duration(140)} style={styles.flex}>
              <YearOverview
                year={overviewYear}
                today={today}
                todayMonth={new Date().getMonth()}
                daysByDate={daysByDate}
                layers={layers}
                onPrevYear={prevYear}
                onNextYear={nextYear}
                onSelectMonth={selectMonth}
              />
            </Animated.View>
          ) : viewMode === 'list' ? (
            <Animated.View key="list-view" entering={FadeIn.duration(140)} style={styles.flex}>
              <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
                <Animated.Text
                  key={`month-title-${monthKey}`}
                  entering={FadeIn.duration(140)}
                  allowFontScaling={false}
                  style={styles.monthTitle}>
                  {format(month, 'MMMM yyyy')}
                </Animated.Text>
                <Animated.View
                  key={`month-grid-${monthKey}`}
                  entering={FadeIn.duration(140)}
                  style={styles.monthWrap}
                  {...swipeMonth}>
                  <MonthGrid
                    month={month}
                    mode="list"
                    daysByDate={daysByDate}
                    eventsByDate={eventsByDate}
                    selected={selectedDate}
                    today={today}
                    layers={layers}
                    onSelect={setSelectedDate}
                    showWeekdays
                  />
                </Animated.View>
                <DayPanel
                  date={selectedDate}
                  day={selectedDay}
                  events={selectedEvents}
                  department={selectedDeptName}
                  block={selectedBlock}
                  onEditStatus={() => setEditStatusOpen(true)}
                  onEditEvent={editEvent}
                  onDeleteEvent={deleteEventFromPanel}
                  onAddEvent={openNewEvent}
                  onPrevDay={prevDay}
                  onNextDay={nextDay}
                />
              </ScrollView>
            </Animated.View>
          ) : (
            <MultiMonthView
              key={`${viewMode}-${monthKey}`}
              baseMonth={month}
              mode={viewMode}
              daysByDate={daysByDate}
              eventsByDate={eventsByDate}
              selected={selectedDate}
              today={today}
              layers={layers}
              onSelect={setSelectedDate}
              onPrevMonth={prevMonth}
              onNextMonth={nextMonth}
            />
          )}
        </Animated.View>

        <BottomBar onToday={goToday} onLayers={openLayers} onUpcoming={openUpcoming} />
      </SafeAreaView>

      <LayersSheet
        visible={layersOpen}
        layers={layers}
        options={options}
        profile={profile}
        deptName={dept?.name}
        shiftMode={dept?.shiftMode}
        onLayersChange={setLayers}
        onClose={closeLayers}
        onEditRotation={() => {
          setLayersOpen(false);
          router.push('/onboarding');
        }}
        onAddDuty={() => {
          setLayersOpen(false);
          setDutySheet({ block: null });
        }}
        onEditDuty={() => {
          setLayersOpen(false);
          setDutySheet({ block: selectedBlock ?? activeBlock(blocks, today) ?? null });
        }}
        onSaveStatusColor={(status, color) => {
          updateStatusColor(status, color).catch(() => {});
        }}
        onResetStatusColors={() => {
          resetColors().catch(() => {});
        }}
        onSignOut={endSession}
      />

      {searchOpen && (
        <SearchSheet
          events={events}
          days={days}
          onClose={() => setSearchOpen(false)}
          onPick={(date) => {
            setSearchOpen(false);
            jumpToDate(date);
          }}
        />
      )}

      <UpcomingSheet
        visible={upcomingOpen}
        days={days}
        eventsByDate={eventsByDate}
        today={today}
        onClose={closeUpcoming}
        onPick={pickFromUpcoming}
      />

      {eventSheet && (
        <EventSheet
          key={`${eventSheet.event?.id ?? 'new'}-${eventSheet.date}`}
          date={eventSheet.date}
          event={eventSheet.event}
          onClose={() => setEventSheet(null)}
          onSave={handleSaveEvent}
          onDelete={removeEvent}
        />
      )}

      <EditStatusSheet
        key={`${editStatusOpen ? 'open' : 'closed'}-${selectedDate}-${selectedDay?.status ?? ''}`}
        visible={editStatusOpen}
        date={selectedDate}
        current={selectedDay?.status}
        options={EDIT_STATUSES}
        onClose={() => setEditStatusOpen(false)}
        onApply={applyEditStatus}
        onClear={clearEditStatus}
      />

      <Modal visible={addMenuOpen} transparent animationType="fade" onRequestClose={() => setAddMenuOpen(false)}>
        <Pressable
          accessibilityLabel="Close add menu"
          onPress={() => setAddMenuOpen(false)}
          style={styles.addBackdrop}>
          <Animated.View entering={FadeIn.duration(120)} style={styles.addMenu}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="New event or reminder"
              onPress={() => {
                setAddMenuOpen(false);
                openNewEvent();
              }}
              style={({ pressed }) => [styles.addRow, pressed && styles.addRowPressed]}>
              <Text allowFontScaling={false} style={styles.addRowTitle}>
                New Event or Reminder
              </Text>
            </Pressable>
            <View style={styles.addDivider} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="New duty or switch department"
              onPress={() => {
                setAddMenuOpen(false);
                setDutySheet({ block: null });
              }}
              style={({ pressed }) => [styles.addRow, pressed && styles.addRowPressed]}>
              <Text allowFontScaling={false} style={styles.addRowTitle}>
                New Duty / Switch Department
              </Text>
            </Pressable>
          </Animated.View>
        </Pressable>
      </Modal>

      <DutySheet
        key={dutySheet ? `${dutySheet.block?.id ?? 'new'}-${dutySheet.block?.startDate ?? ''}` : 'closed'}
        visible={dutySheet !== null}
        block={dutySheet?.block}
        today={today}
        onClose={() => setDutySheet(null)}
        onSave={saveDuty}
        onDelete={removeDuty}
      />
    </View>
  );
}

function makeStyles(theme: CalendarPalette) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.canvas },
    safe: { flex: 1, backgroundColor: theme.canvas },
    flex: { flex: 1 },
    body: { flex: 1 },
    error: { color: theme.today, fontSize: 13, fontWeight: '600', paddingHorizontal: 16, paddingBottom: 4 },
    listContent: { paddingBottom: 130 },
    monthTitle: {
      color: theme.label,
      fontSize: 28,
      fontWeight: '800',
      letterSpacing: -0.5,
      paddingHorizontal: 20,
      paddingTop: 2,
      paddingBottom: 4,
    },
    monthWrap: { paddingHorizontal: 8 },
    addBackdrop: {
      flex: 1,
      backgroundColor: theme.scrim,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
    },
    addMenu: {
      width: '100%',
      maxWidth: 360,
      borderRadius: 22,
      backgroundColor: theme.card,
      borderWidth: 1,
      borderColor: theme.glassBorder,
      overflow: 'hidden',
    },
    addRow: { minHeight: 56, paddingHorizontal: 18, justifyContent: 'center' },
    addRowPressed: { backgroundColor: theme.pressed },
    addRowTitle: { color: theme.label, fontSize: 16, fontWeight: '600' },
    addDivider: { height: StyleSheet.hairlineWidth, backgroundColor: theme.separator },
  });
}
