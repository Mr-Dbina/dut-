// Grouped sheets: Calendars/Layers + rotation summary, Search, and Upcoming reminders.
import { format, parseISO } from 'date-fns';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CalendarPalette } from '@/constants/calendar';
import { STATUS_LABELS } from '@/constants/status';
import { useCalendarTheme } from '@/hooks/use-calendar-theme';
import { useStatusColors } from '@/hooks/use-status-colors';
import { setThemePreference, useThemePreference } from '@/hooks/use-theme-preference';
import {
  eventTimeLabel,
  searchDays,
  searchEvents,
  upcomingDays,
  type Layers,
} from '@/lib/calendar-view';
import { activeBlock, normalizeBlocks } from '@/lib/duty-blocks';
import type { DayEvent } from '@/lib/event-plan';
import type { DayDoc, DayStatus, Profile } from '@/lib/schedule';
import { STATUS_COLOR_ROWS } from '@/lib/status-colors';
import { THEME_OPTIONS } from '@/lib/theme-mode';

import { ColorPickerModal } from './color-picker';
import { Glyph, SearchIcon } from './icons';
import { Badge, Dot, Pill, TOUCH } from './pills';

function SheetHeader({ title, onClose, closeLabel = 'Done' }: { title: string; onClose: () => void; closeLabel?: string }) {
  const theme = useCalendarTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  return (
    <View style={styles.sheetHeader}>
      <Text allowFontScaling={false} style={styles.sheetTitle}>
        {title}
      </Text>
      <Pill onPress={onClose} accessibilityLabel={closeLabel} style={styles.donePill}>
        <Text allowFontScaling={false} style={styles.doneText}>
          {closeLabel}
        </Text>
      </Pill>
    </View>
  );
}

// ---------- Calendars / Layers sheet ----------

type LayersProps = {
  visible: boolean;
  layers: Layers;
  options: DayStatus[];
  profile: Profile | null;
  deptName?: string;
  shiftMode?: string;
  onLayersChange: (layers: Layers) => void;
  onClose: () => void;
  onEditRotation: () => void;
  onAddDuty: () => void;
  onEditDuty: () => void;
  onSaveStatusColor: (status: DayStatus, color: string) => void;
  onResetStatusColors: () => void;
  onSignOut: () => void;
};

function Toggle({ on, label, color, onPress }: { on: boolean; label: string; color: string; onPress: () => void }) {
  const theme = useCalendarTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}>
      <View style={[styles.checkbox, on && { backgroundColor: color, borderColor: color }]}>
        {on && <Glyph name="check" color="#FFFFFF" size={14} bold />}
      </View>
    </Pressable>
  );
}

export function LayersSheet({
  visible,
  layers,
  options,
  profile,
  deptName,
  shiftMode,
  onLayersChange,
  onClose,
  onEditRotation,
  onAddDuty,
  onEditDuty,
  onSaveStatusColor,
  onResetStatusColors,
  onSignOut,
}: LayersProps) {
  const insets = useSafeAreaInsets();
  const theme = useCalendarTheme();
  const colors = useStatusColors();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const themePreference = useThemePreference();
  const [picking, setPicking] = useState<DayStatus | null>(null);
  const cycle = profile?.cycle;
  const summary = profile
    ? `${profile.position}${deptName ? ` \u00b7 ${deptName}` : ''}`
    : 'No rotation configured';
  const active = profile ? activeBlock(normalizeBlocks(profile), format(new Date(), 'yyyy-MM-dd')) : undefined;
  const office = active?.pattern === 'office';
  const detail = profile && active
    ? office
      ? `Mon\u2013Fri \u00b7 8 AM\u20135 PM \u00b7 until ${profile.rotationEnd}`
      : cycle && shiftMode !== 'amPm'
      ? `${cycle.pre} PRE \u00b7 ${cycle.duty} ${active.dutyShift === '12H' ? '12-HOUR DUTY' : active.dutyShift ? 'AM/PM' : 'DUTY'} \u00b7 ${cycle.post} FROM \u00b7 until ${profile.rotationEnd}`
      : `Until ${profile.rotationEnd}`
    : 'Set up a rotation to see shift statuses.';

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close calendars" onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
          <SheetHeader title="Calendars" onClose={onClose} />
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text allowFontScaling={false} style={styles.groupLabel}>
              CALENDARS
            </Text>
            <View style={styles.group}>
              <View style={styles.row}>
                <View style={styles.rowText}>
                  <Text allowFontScaling={false} style={styles.rowTitle}>
                    Clinical Shifts
                  </Text>
                  <View style={styles.legendRow}>
                    {options.map((s) => (
                      <View key={s} style={styles.legendItem}>
                        <Dot color={colors[s]} size={7} />
                        <Text allowFontScaling={false} style={styles.legendText}>
                          {s}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
                <Toggle
                  on={layers.shifts}
                  label="Show clinical shifts"
                  color={theme.label}
                  onPress={() => onLayersChange({ ...layers, shifts: !layers.shifts })}
                />
              </View>
              <View style={styles.divider} />
              <View style={styles.row}>
                <View style={styles.rowText}>
                  <Text allowFontScaling={false} style={styles.rowTitle}>
                    Personal Events
                  </Text>
                  <View style={styles.legendItem}>
                    <Dot color={theme.event} size={7} />
                    <Text allowFontScaling={false} style={styles.legendText}>
                      Events &amp; reminders
                    </Text>
                  </View>
                </View>
                <Toggle
                  on={layers.events}
                  label="Show personal events"
                  color={theme.event}
                  onPress={() => onLayersChange({ ...layers, events: !layers.events })}
                />
              </View>
            </View>

            <Text allowFontScaling={false} style={styles.groupLabel}>
              ACTIVE ROTATION
            </Text>
            <View style={styles.group}>
              <View style={styles.infoBlock}>
                <Text allowFontScaling={false} style={styles.rowTitle}>
                  {summary}
                </Text>
                <Text allowFontScaling={false} style={styles.rowSub}>
                  {detail}
                </Text>
              </View>
              <View style={styles.divider} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Edit rotation"
                onPress={onEditRotation}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
                <Text allowFontScaling={false} style={[styles.rowTitle, styles.actionText]}>
                  Edit Rotation
                </Text>
                <Glyph name="right" color={theme.labelSecondary} size={22} bold />
              </Pressable>
              <View style={styles.divider} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Edit current duty"
                onPress={onEditDuty}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
                <Text allowFontScaling={false} style={[styles.rowTitle, styles.actionText]}>
                  Edit Current Duty
                </Text>
                <Glyph name="right" color={theme.labelSecondary} size={22} bold />
              </Pressable>
              <View style={styles.divider} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add duty or switch departments"
                onPress={onAddDuty}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
                <Text allowFontScaling={false} style={[styles.rowTitle, styles.actionText]}>
                  Add Duty / Switch Department
                </Text>
                <Glyph name="right" color={theme.labelSecondary} size={22} bold />
              </Pressable>
            </View>

            <Text allowFontScaling={false} style={styles.groupLabel}>
              APPEARANCE
            </Text>
            <View style={styles.group} accessibilityRole="radiogroup">
              {THEME_OPTIONS.map((option, index) => (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  aria-checked={themePreference === option.value}
                  accessibilityLabel={`${option.label} appearance`}
                  onPress={() => setThemePreference(option.value)}
                  style={({ pressed }) => [
                    styles.row,
                    index > 0 && styles.rowTopDivider,
                    pressed && styles.rowPressed,
                  ]}>
                  <Text allowFontScaling={false} style={styles.rowTitle}>
                    {option.label}
                  </Text>
                  {themePreference === option.value && <Glyph name="check" color={theme.today} size={18} bold />}
                </Pressable>
              ))}
            </View>

            <Text allowFontScaling={false} style={styles.groupLabel}>
              STATUS COLORS
            </Text>
            <View style={styles.group}>
              {STATUS_COLOR_ROWS.map((row, index) => (
                <Pressable
                  key={row.status}
                  accessibilityRole="button"
                  accessibilityLabel={`${row.label} color, ${colors[row.status].toUpperCase()}`}
                  onPress={() => setPicking(row.status)}
                  style={({ pressed }) => [
                    styles.row,
                    index > 0 && styles.rowTopDivider,
                    pressed && styles.rowPressed,
                  ]}>
                  <Dot color={colors[row.status]} size={20} />
                  <View style={styles.rowText}>
                    <Text allowFontScaling={false} style={styles.rowTitle}>
                      {row.label}
                    </Text>
                    <Text allowFontScaling={false} style={styles.rowSub}>
                      {colors[row.status].toUpperCase()}
                    </Text>
                  </View>
                  <Glyph name="right" color={theme.labelSecondary} size={22} bold />
                </Pressable>
              ))}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Reset status colors to default"
                onPress={onResetStatusColors}
                style={({ pressed }) => [styles.row, styles.rowTopDivider, pressed && styles.rowPressed]}>
                <Text allowFontScaling={false} style={[styles.rowTitle, styles.destructive]}>
                  Reset to Default Colors
                </Text>
              </Pressable>
            </View>

            <Text allowFontScaling={false} style={styles.groupLabel}>
              ACCOUNT
            </Text>
            <View style={styles.group}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Sign out"
                onPress={onSignOut}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
                <Text allowFontScaling={false} style={[styles.rowTitle, styles.destructive]}>
                  Sign Out
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
        <ColorPickerModal
          key={`${picking ?? 'closed'}-${picking ? colors[picking] : ''}`}
          visible={picking !== null}
          status={picking}
          current={picking ? colors[picking] : '#FFFFFF'}
          onClose={() => setPicking(null)}
          onSave={(status, color) => {
            onSaveStatusColor(status, color);
            setPicking(null);
          }}
        />
      </View>
    </Modal>
  );
}

// ---------- Search sheet ----------

type SearchProps = {
  events: DayEvent[];
  days: { date: string; day: DayDoc }[];
  onClose: () => void;
  onPick: (date: string) => void;
};

// Mounted only while open, so the query starts empty every time.
export function SearchSheet({ events, days, onClose, onPick }: SearchProps) {
  const insets = useSafeAreaInsets();
  const theme = useCalendarTheme();
  const colors = useStatusColors();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [query, setQuery] = useState('');

  const eventHits = useMemo(() => searchEvents(events, query), [events, query]);
  const dayHits = useMemo(() => searchDays(days, query).slice(0, 40), [days, query]);
  const hasQuery = query.trim().length > 0;

  return (
    <Modal visible animationType="fade" onRequestClose={onClose}>
      <View style={[styles.searchScreen, { paddingTop: insets.top + 8, paddingBottom: insets.bottom }]}>
        <View style={styles.searchBar}>
          <View style={styles.searchInputWrap}>
            <SearchIcon color={theme.labelSecondary} size={16} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              autoFocus
              placeholder="Search events, shifts, dates"
              placeholderTextColor={theme.labelSecondary}
              selectionColor={theme.today}
              returnKeyType="search"
              style={styles.searchInput}
            />
            {query.length > 0 && (
              <Pressable accessibilityLabel="Clear search" onPress={() => setQuery('')} style={styles.clearButton}>
                <Glyph name="close" color={theme.labelSecondary} size={18} bold />
              </Pressable>
            )}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Cancel search" onPress={onClose} style={styles.cancelButton}>
            <Text allowFontScaling={false} style={styles.cancelText}>
              Cancel
            </Text>
          </Pressable>
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.searchContent}
          showsVerticalScrollIndicator={false}>
          {!hasQuery && (
            <Text allowFontScaling={false} style={styles.searchHint}>
              Search personal events and shift notes by title, date, or status.
            </Text>
          )}
          {hasQuery && eventHits.length === 0 && dayHits.length === 0 && (
            <Text allowFontScaling={false} style={styles.searchHint}>
              No Results
            </Text>
          )}
          {eventHits.length > 0 && (
            <>
              <Text allowFontScaling={false} style={styles.groupLabel}>
                EVENTS
              </Text>
              <View style={styles.group}>
                {eventHits.map((e, i) => (
                  <Pressable
                    key={e.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${e.title}`}
                    onPress={() => onPick(format(e.startsAt, 'yyyy-MM-dd'))}
                    style={({ pressed }) => [styles.searchRow, i > 0 && styles.rowTopDivider, pressed && styles.rowPressed]}>
                    <Dot color={theme.event} size={8} />
                    <View style={styles.rowText}>
                      <Text allowFontScaling={false} style={styles.rowTitle} numberOfLines={1}>
                        {e.title}
                      </Text>
                      <Text allowFontScaling={false} style={styles.rowSub} numberOfLines={1}>
                        {format(e.startsAt, 'EEE, MMM d, yyyy')} · {eventTimeLabel(e)}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            </>
          )}
          {dayHits.length > 0 && (
            <>
              <Text allowFontScaling={false} style={styles.groupLabel}>
                SHIFT DAYS
              </Text>
              <View style={styles.group}>
                {dayHits.map((d, i) => (
                  <Pressable
                    key={d.date}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${d.date}, ${STATUS_LABELS[d.day.status]}`}
                    onPress={() => onPick(d.date)}
                    style={({ pressed }) => [styles.searchRow, i > 0 && styles.rowTopDivider, pressed && styles.rowPressed]}>
                    <View style={styles.rowText}>
                      <Text allowFontScaling={false} style={styles.rowTitle}>
                        {format(parseISO(d.date), 'EEEE, MMM d, yyyy')}
                      </Text>
                      <Text allowFontScaling={false} style={styles.rowSub}>
                        {STATUS_LABELS[d.day.status]}
                      </Text>
                    </View>
                    <Badge label={d.day.status} color={colors[d.day.status]} small />
                  </Pressable>
                ))}
              </View>
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

// ---------- Upcoming sheet ----------

type UpcomingProps = {
  visible: boolean;
  days: { date: string; day: DayDoc }[];
  eventsByDate: Map<string, DayEvent[]>;
  today: string;
  onClose: () => void;
  onPick: (date: string) => void;
};

export function UpcomingSheet({ visible, days, eventsByDate, today, onClose, onPick }: UpcomingProps) {
  const insets = useSafeAreaInsets();
  const theme = useCalendarTheme();
  const colors = useStatusColors();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const items = useMemo(() => upcomingDays(days, eventsByDate, today, 8), [days, eventsByDate, today]);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close upcoming" onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
          <SheetHeader title="Upcoming" onClose={onClose} />
          <ScrollView showsVerticalScrollIndicator={false}>
            {items.length === 0 ? (
              <Text allowFontScaling={false} style={styles.searchHint}>
                Nothing scheduled yet.
              </Text>
            ) : (
              <View style={styles.group}>
                {items.map((item, i) => (
                  <Pressable
                    key={item.date}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${item.date}`}
                    onPress={() => onPick(item.date)}
                    style={({ pressed }) => [styles.searchRow, i > 0 && styles.rowTopDivider, pressed && styles.rowPressed]}>
                    <View style={styles.dateBadge}>
                      <Text allowFontScaling={false} style={styles.dateBadgeDay}>
                        {format(parseISO(item.date), 'd')}
                      </Text>
                      <Text allowFontScaling={false} style={styles.dateBadgeMonth}>
                        {format(parseISO(item.date), 'MMM').toUpperCase()}
                      </Text>
                    </View>
                    <View style={styles.rowText}>
                      <Text allowFontScaling={false} style={styles.rowTitle} numberOfLines={1}>
                        {item.events.length > 0 ? item.events.map((e) => e.title).join(', ') : STATUS_LABELS[item.day!.status]}
                      </Text>
                      <Text allowFontScaling={false} style={styles.rowSub} numberOfLines={1}>
                        {format(parseISO(item.date), 'EEEE')}
                        {item.day ? ` \u00b7 ${STATUS_LABELS[item.day.status]}` : ''}
                        {item.events.length > 0 && item.day ? ` \u00b7 ${item.events.length} event${item.events.length > 1 ? 's' : ''}` : ''}
                      </Text>
                    </View>
                    {item.day ? <Badge label={item.day.status} color={colors[item.day.status]} small /> : null}
                  </Pressable>
                ))}
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function makeStyles(theme: CalendarPalette) {
  return StyleSheet.create({
    backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: theme.scrim },
    sheet: {
      maxHeight: '86%',
      backgroundColor: theme.card,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      borderWidth: 1,
      borderColor: theme.glassBorder,
      paddingHorizontal: 16,
      paddingTop: 12,
    },
    sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 6 },
    sheetTitle: { color: theme.label, fontSize: 20, fontWeight: '800' },
    donePill: { paddingHorizontal: 16, backgroundColor: theme.elevated },
    doneText: { color: theme.today, fontSize: 15, fontWeight: '700' },
    groupLabel: {
      color: theme.labelSecondary,
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.8,
      paddingHorizontal: 10,
      paddingTop: 16,
      paddingBottom: 6,
    },
    group: {
      backgroundColor: theme.elevated,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: theme.glassBorder,
      overflow: 'hidden',
    },
    row: {
      minHeight: 52,
      paddingHorizontal: 12,
      paddingVertical: 8,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    rowPressed: { backgroundColor: theme.pressed },
    rowText: { flex: 1, gap: 2 },
    rowTitle: { color: theme.label, fontSize: 15, fontWeight: '600' },
    rowSub: { color: theme.labelSecondary, fontSize: 12 },
    actionText: { color: theme.label },
    destructive: { color: theme.today },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: theme.separator, marginLeft: 12 },
    rowTopDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.separator },
    infoBlock: { paddingHorizontal: 12, paddingVertical: 12, gap: 3 },
    legendRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingTop: 3 },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    legendText: { color: theme.labelSecondary, fontSize: 11, fontWeight: '600' },
    toggle: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
    checkbox: {
      width: 24,
      height: 24,
      borderRadius: 999,
      borderWidth: 1.5,
      borderColor: theme.labelTertiary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: { opacity: 0.6 },

    searchScreen: { flex: 1, backgroundColor: theme.canvas, paddingHorizontal: 12 },
    searchBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 8 },
    searchInputWrap: {
      flex: 1,
      minHeight: TOUCH,
      borderRadius: 12,
      backgroundColor: theme.card,
      paddingHorizontal: 12,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    searchInput: { flex: 1, color: theme.label, fontSize: 16, paddingVertical: 8 },
    clearButton: { width: 30, height: 40, alignItems: 'center', justifyContent: 'center' },
    cancelButton: { minHeight: TOUCH, justifyContent: 'center', paddingHorizontal: 8 },
    cancelText: { color: theme.today, fontSize: 16, fontWeight: '600' },
    searchContent: { paddingBottom: 40 },
    searchHint: { color: theme.labelSecondary, fontSize: 15, textAlign: 'center', paddingTop: 40, paddingHorizontal: 24, lineHeight: 22 },
    searchRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 8 },
    dateBadge: {
      width: 42,
      height: 44,
      borderRadius: 10,
      backgroundColor: theme.card,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dateBadgeDay: { color: theme.label, fontSize: 17, fontWeight: '800', lineHeight: 20 },
    dateBadgeMonth: { color: theme.labelSecondary, fontSize: 9, fontWeight: '700', letterSpacing: 0.5 },
  });
}
