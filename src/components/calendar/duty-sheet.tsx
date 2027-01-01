// Add / Edit Duty sheet: department, start date, duration and rotation pattern.
// Saving a new department starts a dated block; the previous block is truncated, history stays.
import { addDays, format, parseISO } from 'date-fns';
import { useMemo, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CalendarPalette } from '@/constants/calendar';
import { DateField } from '@/components/date-field';
import { DurationSelector } from '@/components/duration-selector';
import { TimeField } from '@/components/time-field';
import { clockLabel, dayHours, STATUS_LABELS } from '@/constants/status';
import { useCalendarTheme } from '@/hooks/use-calendar-theme';
import { DEPARTMENTS } from '@/lib/departments';
import { anchorFor, type DutyBlock } from '@/lib/duty-blocks';
import { MAX_DAYS, type Cycle, type Shift } from '@/lib/rotation';

import { Glyph } from './icons';
import { Pill, TOUCH } from './pills';

type Props = {
  visible: boolean;
  block?: DutyBlock | null;
  today: string;
  saving?: boolean;
  onClose: () => void;
  onSave: (block: DutyBlock) => Promise<void> | void;
  onDelete: (block: DutyBlock) => Promise<void> | void;
};

const CYCLES: { label: string; cycle: Cycle }[] = [
  { label: 'Every 3 days', cycle: { pre: 1, duty: 1, post: 1 } },
  { label: 'Every 4 days', cycle: { pre: 2, duty: 1, post: 1 } },
];
const PATTERNS: { pattern: 'office' | 'amPm'; label: string; a11y: string; helper: string }[] = [
  { pattern: 'office', label: 'Office hours', a11y: 'Office hours, Monday to Friday, 8 AM to 5 PM', helper: 'Mon–Fri · 8 AM–5 PM · Sat & Sun OFF' },
  { pattern: 'amPm', label: 'AM & PM Duty', a11y: 'AM and PM duty, alternating every day', helper: 'Alternates every day · AM 7 AM–7 PM · PM 7 PM–7 AM' },
];

const newDutyId = (startDate: string, departmentCode: string) => `duty-${startDate}-${departmentCode}-${Date.now()}`;

export function DutySheet({ visible, block, today, saving, onClose, onSave, onDelete }: Props) {
  const insets = useSafeAreaInsets();
  const theme = useCalendarTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const editing = !!block;
  const [departmentCode, setDepartmentCode] = useState(block?.departmentCode ?? 'IM');
  const [startDate, setStartDate] = useState(block?.startDate ?? today);
  const [endDate, setEndDate] = useState(block?.endDate ?? format(addDays(parseISO(today), 29), 'yyyy-MM-dd'));
  const [cycle, setCycle] = useState<Cycle>(block?.cycle ?? { pre: 1, duty: 1, post: 1 });
  // 12-hour shift departments run the AM & PM pattern unless office hours is chosen.
  const defaultPattern = (code: string): DutyBlock['pattern'] =>
    DEPARTMENTS.find((d) => d.code === code)?.shiftMode ? 'amPm' : undefined;
  const [pattern, setPattern] = useState<DutyBlock['pattern']>(block?.pattern ?? defaultPattern(departmentCode));
  const [anchorShift, setAnchorShift] = useState<Shift>(block?.anchorShift ?? 'AM');
  const [preStart, setPreStart] = useState(block?.preStart ?? '07:00');
  const [preEnd, setPreEnd] = useState(block?.preEnd ?? '17:00');
  const [timePicker, setTimePicker] = useState<'start' | 'end' | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Parent remounts this via key whenever the sheet opens for a new or edited block.
  const dept = DEPARTMENTS.find((d) => d.code === departmentCode);
  const max = format(addDays(parseISO(startDate), MAX_DAYS - 1), 'yyyy-MM-dd');
  const datesOk = endDate >= startDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate);
  const hoursOk = !!pattern || preEnd > preStart;
  const valid = !!dept && datesOk && hoursOk;
  const rotation = {
    startDate,
    departmentCode,
    cycle,
    weekendMode: dept?.weekendMode ?? 'continuous',
    // Shift departments already alternate AM/PM, so their saved blocks carry no pattern for it.
    ...(pattern && pattern !== defaultPattern(departmentCode) ? { pattern } : {}),
  };
  const anchor = anchorFor(block, rotation);

  const save = () => {
    if (!dept) return setError('Pick a department.');
    if (!datesOk) return setError('End date must be on or after the start date.');
    if (!hoursOk) return;
    void onSave({
      id: block?.id ?? newDutyId(startDate, departmentCode),
      endDate,
      ...rotation,
      ...anchor,
      ...(pattern === 'amPm' ? { anchorShift } : {}),
      ...(pattern ? {} : { preStart, preEnd }),
    });
  };

  const confirmDelete = () => {
    if (!block || saving) return;
    Alert.alert(
      'Delete Duty Block?',
      'This removes the block and its auto-generated days. Days you edited yourself and other duties stay.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => void onDelete(block) },
      ],
    );
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close duty sheet" onPress={onClose} />
        <Animated.View
          entering={FadeIn.duration(120)}
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text allowFontScaling={false} style={styles.title}>
                {editing ? 'Edit Duty' : 'New Duty'}
              </Text>
              <Text allowFontScaling={false} style={styles.subtitle}>
                Switching departments keeps past rotations.
              </Text>
            </View>
            <Pill onPress={onClose} accessibilityLabel="Close duty sheet" style={styles.donePill}>
              <Text allowFontScaling={false} style={styles.doneText}>
                Cancel
              </Text>
            </Pill>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <Text allowFontScaling={false} style={styles.groupLabel}>
              DEPARTMENT
            </Text>
            <View style={styles.chips}>
              {DEPARTMENTS.map((d) => {
                const selected = d.code === departmentCode;
                return (
                  <Pressable
                    key={d.code}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={d.name}
                    onPress={() => {
                      setDepartmentCode(d.code);
                      setCycle(d.defaultCycle);
                      setPattern(defaultPattern(d.code));
                    }}
                    style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && styles.pressed]}>
                    <Text allowFontScaling={false} style={[styles.chipText, selected && styles.chipTextSelected]}>
                      {d.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text allowFontScaling={false} style={styles.groupLabel}>
              ROTATION PATTERN
            </Text>
            <View style={styles.chips}>
              {(dept?.shiftMode ? [] : CYCLES).map((option) => {
                const selected =
                  !pattern && option.cycle.pre === cycle.pre && option.cycle.duty === cycle.duty && option.cycle.post === cycle.post;
                return (
                  <Pressable
                    key={option.label}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={option.label}
                    onPress={() => {
                      setCycle(option.cycle);
                      setPattern(undefined);
                    }}
                    style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && styles.pressed]}>
                    <Text allowFontScaling={false} style={[styles.chipText, selected && styles.chipTextSelected]}>
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
              {PATTERNS.map((option) => {
                const selected = pattern === option.pattern;
                return (
                  <Pressable
                    key={option.pattern}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={option.a11y}
                    onPress={() => setPattern(option.pattern)}
                    style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && styles.pressed]}>
                    <Text allowFontScaling={false} style={[styles.chipText, selected && styles.chipTextSelected]}>
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {pattern && (
              <Text allowFontScaling={false} style={styles.helper}>
                {PATTERNS.find((p) => p.pattern === pattern)?.helper}
              </Text>
            )}

            {pattern === 'amPm' && (
              <>
                <Text allowFontScaling={false} style={styles.groupLabel}>
                  DUTY ON {format(parseISO(anchor.anchorDate), 'MMM d, yyyy').toUpperCase()}
                </Text>
                <View style={styles.chips}>
                  {(['AM', 'PM'] as const).map((shift) => {
                    const selected = anchorShift === shift;
                    return (
                      <Pressable
                        key={shift}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        accessibilityLabel={`${STATUS_LABELS[shift]}, ${dayHours({ status: shift })}`}
                        onPress={() => setAnchorShift(shift)}
                        style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && styles.pressed]}>
                        <Text allowFontScaling={false} style={[styles.chipText, selected && styles.chipTextSelected]}>
                          {STATUS_LABELS[shift]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}

            {!pattern && (
              <>
                <Text allowFontScaling={false} style={styles.groupLabel}>
                  PRE-DUTY HOURS
                </Text>
                <View style={styles.chips}>
                  {(['start', 'end'] as const).map((which) => {
                    const open = timePicker === which;
                    const label = `${which === 'start' ? 'Starts' : 'Ends'} ${clockLabel(which === 'start' ? preStart : preEnd)}`;
                    return (
                      <Pressable
                        key={which}
                        accessibilityRole="button"
                        accessibilityState={{ expanded: open }}
                        accessibilityLabel={`Pre-Duty ${label}`}
                        onPress={() => setTimePicker(open ? null : which)}
                        style={({ pressed }) => [styles.chip, open && styles.chipSelected, pressed && styles.pressed]}>
                        <Text allowFontScaling={false} style={[styles.chipText, open && styles.chipTextSelected]}>
                          {label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                {timePicker && (
                  <TimeField
                    key={timePicker}
                    value={timePicker === 'start' ? preStart : preEnd}
                    onChange={timePicker === 'start' ? setPreStart : setPreEnd}
                    label={`Pre-Duty ${timePicker} time`}
                  />
                )}
                {!hoursOk && (
                  <Text allowFontScaling={false} style={styles.error}>
                    Pre-Duty end time must be after its start time.
                  </Text>
                )}
              </>
            )}

            <Text allowFontScaling={false} style={styles.groupLabel}>
              START DATE
            </Text>
            <DateField
              value={startDate}
              onChange={(next) => {
                setStartDate(next);
                if (endDate < next) setEndDate(next);
              }}
              min={block?.startDate ?? today}
              max={max}
              label="Duty start date"
            />

            <DurationSelector startDate={startDate} endDate={endDate} onChange={setEndDate} min={startDate} max={max} />

            {error && (
              <Text allowFontScaling={false} style={styles.error}>
                {error}
              </Text>
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !valid || saving }}
              accessibilityLabel={editing ? 'Save duty block' : 'Add duty block'}
              disabled={!valid || saving}
              onPress={save}
              style={({ pressed }) => [styles.saveButton, (!valid || saving) && styles.saveDisabled, pressed && styles.pressed]}>
              <Glyph name="check" color={theme.canvas} size={18} bold />
              <Text allowFontScaling={false} style={styles.saveText}>
                {saving ? 'Saving…' : editing ? 'Save Duty' : 'Add Duty'}
              </Text>
            </Pressable>

            {editing && block && (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: saving }}
                accessibilityLabel="Delete duty block"
                disabled={saving}
                onPress={confirmDelete}
                style={({ pressed }) => [styles.deleteButton, saving && styles.saveDisabled, pressed && styles.pressed]}>
                <Text allowFontScaling={false} style={styles.deleteText}>
                  Delete Duty Block
                </Text>
              </Pressable>
            )}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

function makeStyles(theme: CalendarPalette) {
  return StyleSheet.create({
    backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: theme.scrim },
    sheet: {
      maxHeight: '90%',
      backgroundColor: theme.card,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      borderWidth: 1,
      borderColor: theme.glassBorder,
      paddingHorizontal: 16,
      paddingTop: 12,
    },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingBottom: 6 },
    headerText: { flex: 1, gap: 2 },
    title: { color: theme.label, fontSize: 20, fontWeight: '800' },
    subtitle: { color: theme.labelSecondary, fontSize: 12 },
    donePill: { paddingHorizontal: 16, backgroundColor: theme.elevated },
    doneText: { color: theme.today, fontSize: 15, fontWeight: '700' },
    content: { paddingBottom: 8, gap: 10 },
    groupLabel: {
      color: theme.labelSecondary,
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.8,
      paddingTop: 10,
      paddingBottom: 2,
    },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      minHeight: TOUCH,
      paddingHorizontal: 12,
      borderRadius: 999,
      backgroundColor: theme.glass,
      borderWidth: 1,
      borderColor: theme.glassBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    chipSelected: { backgroundColor: theme.elevated, borderColor: theme.label },
    chipText: { color: theme.label, fontSize: 13, fontWeight: '600' },
    chipTextSelected: { fontWeight: '800' },
    helper: { color: theme.labelSecondary, fontSize: 12, fontWeight: '600' },
    error: { color: theme.today, fontSize: 13, fontWeight: '600' },
    saveButton: {
      minHeight: TOUCH,
      marginTop: 8,
      borderRadius: 14,
      backgroundColor: theme.label,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    saveDisabled: { opacity: 0.35 },
    saveText: { color: theme.canvas, fontSize: 16, fontWeight: '800' },
    deleteButton: {
      minHeight: TOUCH,
      marginTop: 2,
      borderRadius: 14,
      backgroundColor: theme.elevated,
      borderWidth: 1,
      borderColor: theme.glassBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    deleteText: { color: theme.today, fontSize: 15, fontWeight: '700' },
    pressed: { opacity: 0.6 },
  });
}
