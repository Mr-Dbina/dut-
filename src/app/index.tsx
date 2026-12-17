// Apple Calendar-style calendar screen: List, Compact, Stacked, Details + Year overview.
import { addMonths, format, parseISO, startOfMonth } from 'date-fns';
import { StatusBar } from 'expo-status-bar';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { PanResponder, ScrollView, StyleSheet, Text, useColorScheme, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp, LinearTransition } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomBar } from '@/components/calendar/bottom-bar';
import { DayPanel } from '@/components/calendar/day-panel';
import { EventSheet } from '@/components/calendar/event-sheet';
import { CalendarHeader } from '@/components/calendar/header';
import { MonthGrid } from '@/components/calendar/month-grid';
import { MultiMonthView } from '@/components/calendar/multi-month-view';
import { LayersSheet, SearchSheet, UpcomingSheet } from '@/components/calendar/sheets';
import { YearOverview } from '@/components/calendar/year-overview';
import type { CalendarPalette } from '@/constants/calendar';
import { statusOptions } from '@/constants/status';
import { useCalendarTheme } from '@/hooks/use-calendar-theme';
import { autoDayFor, manualDay } from '@/lib/day-status';
import { DEPARTMENTS } from '@/lib/departments';
import { groupEventsByDate, type DayEvent, type EventDraft } from '@/lib/event-plan';
import { deleteEvent, loadEvents, saveEvent } from '@/lib/events';
import { auth, signOut } from '@/lib/firebase';
import { cancelEventAlert, rescheduleReminders, syncEventAlert } from '@/lib/reminders';
import { loadDays, setDayStatus, type DayDoc } from '@/lib/schedule';
import { useSession } from '@/lib/session';
import { DEFAULT_LAYERS, DEFAULT_VIEW_MODE, type Layers, type ViewMode } from '@/lib/calendar-view';

export default function HomeScreen() {
  const { user, profile, daysVersion } = useSession();
  const theme = useCalendarTheme();
  const scheme = useColorScheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [days, setDays] = useState<{ date: string; day: DayDoc }[]>([]);
  const [events, setEvents] = useState<DayEvent[]>([]);
  const today = format(new Date(), 'yyyy-MM-dd');
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selectedDate, setSelectedDate] = useState(today);
  const [viewMode, setViewMode] = useState<ViewMode>(DEFAULT_VIEW_MODE);
  const [layers, setLayers] = useState<Layers>(DEFAULT_LAYERS);
  const [yearView, setYearView] = useState(false);
  const [overviewYear, setOverviewYear] = useState(() => new Date().getFullYear());
  const [monthDir, setMonthDir] = useState(1);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);
  const [upcomingOpen, setUpcomingOpen] = useState(false);
  const [eventSheet, setEventSheet] = useState<{ date: string; event: DayEvent | null } | null>(null);
  const [savingShift, setSavingShift] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
  const selectedDay = daysByDate.get(selectedDate);
  const selectedEvents = eventsByDate.get(selectedDate) ?? [];

  const jumpToDate = useCallback((date: string) => {
    setSelectedDate(date);
    setMonth(startOfMonth(parseISO(date)));
    setYearView(false);
  }, []);

  const goToday = useCallback(() => {
    const now = new Date();
    setMonthDir(1);
    setMonth(startOfMonth(now));
    setSelectedDate(format(now, 'yyyy-MM-dd'));
    setYearView(false);
  }, []);

  const changeMonth = useCallback(
    (delta: number) => {
      setMonthDir(delta);
      const next = addMonths(month, delta);
      setMonth(next);
      const selected = parseISO(selectedDate);
      if (selected.getFullYear() !== next.getFullYear() || selected.getMonth() !== next.getMonth()) {
        setSelectedDate(format(next, 'yyyy-MM-dd'));
      }
    },
    [month, selectedDate],
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) =>
          Math.abs(g.dy) > 18 && Math.abs(g.dy) > Math.abs(g.dx) * 1.4,
        onPanResponderRelease: (_, g) => {
          if (g.dy < -48) changeMonth(1);
          else if (g.dy > 48) changeMonth(-1);
        },
      }),
    [changeMonth],
  );

  // Writes one day, updates the grid, and reschedules reminders. Reminders are a no-op on web.
  const saveShift = useCallback(
    async (date: string, day: DayDoc) => {
      if (!user) return;
      setSavingShift(true);
      setError(null);
      try {
        await setDayStatus(user.uid, date, day);
        setDays((prev) =>
          [...prev.filter((d) => d.date !== date), { date, day }].sort((a, b) => a.date.localeCompare(b.date)),
        );
        if (profile) await rescheduleReminders(user.uid, profile.reminderTime);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setSavingShift(false);
      }
    },
    [user, profile],
  );

  const useRotation = () => {
    saveShift(selectedDate, profile ? autoDayFor(profile, selectedDate) : { status: 'OFF', source: 'auto' });
  };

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
      router.replace('/sign-in');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const openYearView = () => {
    if (!yearView) setOverviewYear(month.getFullYear());
    setYearView((v) => !v);
  };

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
          onSearch={() => setSearchOpen(true)}
          onAdd={() => setEventSheet({ date: selectedDate, event: null })}
        />

        {error && (
          <Text allowFontScaling={false} style={styles.error} numberOfLines={2}>
            {error}
          </Text>
        )}

        <Animated.View layout={LinearTransition.duration(220)} style={styles.body}>
          {yearView ? (
            <Animated.View key={`year-${overviewYear}`} entering={FadeIn.duration(220)} style={styles.flex}>
              <YearOverview
                year={overviewYear}
                today={today}
                todayMonth={new Date().getMonth()}
                daysByDate={daysByDate}
                layers={layers}
                onPrevYear={() => setOverviewYear((y) => y - 1)}
                onNextYear={() => setOverviewYear((y) => y + 1)}
                onSelectMonth={(index) => {
                  const next = new Date(overviewYear, index, 1);
                  setMonthDir(1);
                  setMonth(next);
                  setSelectedDate(format(next, 'yyyy-MM-dd'));
                  setYearView(false);
                }}
              />
            </Animated.View>
          ) : viewMode === 'list' ? (
            <Animated.View key="list-view" entering={FadeIn.duration(200)} style={styles.flex}>
              <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
                <Animated.Text
                  key={`month-title-${monthKey}`}
                  entering={monthDir > 0 ? FadeInDown.duration(200) : FadeInUp.duration(200)}
                  allowFontScaling={false}
                  style={styles.monthTitle}>
                  {format(month, 'MMMM')}
                </Animated.Text>
                <Animated.View
                  key={`month-grid-${monthKey}`}
                  entering={monthDir > 0 ? FadeInDown.duration(220) : FadeInUp.duration(220)}
                  style={styles.monthWrap}
                  {...panResponder.panHandlers}>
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
                  options={options}
                  saving={savingShift}
                  onOverride={(status) => saveShift(selectedDate, manualDay(status))}
                  onUseRotation={useRotation}
                  onEditEvent={(event) => setEventSheet({ date: format(event.startsAt, 'yyyy-MM-dd'), event })}
                  onDeleteEvent={(event) => {
                    removeEvent(event).catch(() => {});
                  }}
                  onAddEvent={() => setEventSheet({ date: selectedDate, event: null })}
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
            />
          )}
        </Animated.View>

        <BottomBar
          onToday={goToday}
          onLayers={() => setLayersOpen(true)}
          onUpcoming={() => setUpcomingOpen(true)}
        />
      </SafeAreaView>

      <LayersSheet
        visible={layersOpen}
        layers={layers}
        options={options}
        profile={profile}
        deptName={dept?.name}
        shiftMode={dept?.shiftMode}
        onLayersChange={setLayers}
        onClose={() => setLayersOpen(false)}
        onEditRotation={() => {
          setLayersOpen(false);
          router.push('/onboarding');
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
        onClose={() => setUpcomingOpen(false)}
        onPick={(date) => {
          setUpcomingOpen(false);
          jumpToDate(date);
        }}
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
  });
}
