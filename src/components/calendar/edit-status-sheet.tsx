// Liquid Glass "Edit Status" sheet: pick a status and choose this day only or the cycle forward.
import { format, parseISO } from 'date-fns';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CalendarPalette } from '@/constants/calendar';
import { STATUS_LABELS, STATUS_SHORT_LABELS } from '@/constants/status';
import { useCalendarTheme } from '@/hooks/use-calendar-theme';
import { useStatusColors } from '@/hooks/use-status-colors';
import type { DayStatus } from '@/lib/schedule';

import { Glyph } from './icons';
import { Pill, TOUCH } from './pills';

export type EditScope = 'day' | 'forward';

type Props = {
  visible: boolean;
  date: string;
  current?: DayStatus;
  options: DayStatus[];
  saving?: boolean;
  onClose: () => void;
  onApply: (status: DayStatus, scope: EditScope) => Promise<void> | void;
  onClear: (scope: EditScope) => Promise<void> | void;
};

export function EditStatusSheet({ visible, date, current, options, saving, onClose, onApply, onClear }: Props) {
  const insets = useSafeAreaInsets();
  const theme = useCalendarTheme();
  const colors = useStatusColors();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  // Parent remounts this via key when the sheet opens, so it starts from the selected day.
  const [status, setStatus] = useState<DayStatus | null>(current ?? null);
  const [scope, setScope] = useState<EditScope>('day');

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close edit status" onPress={onClose} />
        <Animated.View
          entering={FadeIn.duration(120)}
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text allowFontScaling={false} style={styles.title}>
                Edit Status
              </Text>
              <Text allowFontScaling={false} style={styles.subtitle}>
                {format(parseISO(date), 'EEEE, MMM d, yyyy')}
              </Text>
            </View>
            <Pill onPress={onClose} accessibilityLabel="Close edit status" style={styles.donePill}>
              <Text allowFontScaling={false} style={styles.doneText}>
                Cancel
              </Text>
            </Pill>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            <Text allowFontScaling={false} style={styles.groupLabel}>
              STATUS
            </Text>
            <View style={styles.group}>
              {options.map((option, index) => {
                const selected = option === status;
                const color = colors[option];
                return (
                  <Pressable
                    key={option}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={STATUS_LABELS[option]}
                    onPress={() => setStatus(option)}
                    style={({ pressed }) => [
                      styles.row,
                      index > 0 && styles.divider,
                      pressed && styles.rowPressed,
                    ]}>
                    <View style={[styles.swatch, { backgroundColor: color }]} />
                    <View style={styles.rowText}>
                      <Text allowFontScaling={false} style={styles.rowTitle}>
                        {STATUS_LABELS[option]}
                      </Text>
                      <Text allowFontScaling={false} style={styles.rowSub}>
                        {STATUS_SHORT_LABELS[option]}
                      </Text>
                    </View>
                    {selected && <Glyph name="check" color={theme.today} size={20} bold />}
                  </Pressable>
                );
              })}
            </View>

            <Text allowFontScaling={false} style={styles.groupLabel}>
              APPLY TO
            </Text>
            <View style={styles.group}>
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ selected: scope === 'day' }}
                accessibilityLabel="This day only"
                onPress={() => setScope('day')}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
                <View style={styles.rowText}>
                  <Text allowFontScaling={false} style={styles.rowTitle}>
                    This day only
                  </Text>
                  <Text allowFontScaling={false} style={styles.rowSub}>
                    Override just this date.
                  </Text>
                </View>
                <View style={[styles.radio, scope === 'day' && styles.radioOn]}>
                  {scope === 'day' && <View style={[styles.radioDot, { backgroundColor: theme.label }]} />}
                </View>
              </Pressable>
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ selected: scope === 'forward' }}
                accessibilityLabel="Shift cycle from this date forward"
                onPress={() => setScope('forward')}
                style={({ pressed }) => [styles.row, styles.divider, pressed && styles.rowPressed]}>
                <View style={styles.rowText}>
                  <Text allowFontScaling={false} style={styles.rowTitle}>
                    Shift cycle forward
                  </Text>
                  <Text allowFontScaling={false} style={styles.rowSub}>
                    Repeats from this date to the end of the duty block. Past days stay unchanged.
                  </Text>
                </View>
                <View style={[styles.radio, scope === 'forward' && styles.radioOn]}>
                  {scope === 'forward' && <View style={[styles.radioDot, { backgroundColor: theme.label }]} />}
                </View>
              </Pressable>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: saving }}
              accessibilityLabel={scope === 'day' ? 'Clear this day status' : 'Clear status from this date forward'}
              disabled={saving}
              onPress={() => onClear(scope)}
              style={({ pressed }) => [
                styles.clearButton,
                saving && styles.applyDisabled,
                pressed && styles.pressed,
              ]}>
              <Text allowFontScaling={false} style={styles.clearText}>
                {scope === 'day' ? 'Clear status' : 'Clear from this date forward'}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !status || saving }}
              accessibilityLabel="Apply status"
              disabled={!status || saving}
              onPress={() => status && onApply(status, scope)}
              style={({ pressed }) => [
                styles.applyButton,
                (!status || saving) && styles.applyDisabled,
                pressed && styles.pressed,
              ]}>
              <Text allowFontScaling={false} style={styles.applyText}>
                {saving ? 'Saving…' : 'Apply'}
              </Text>
            </Pressable>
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
      maxHeight: '86%',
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
    subtitle: { color: theme.labelSecondary, fontSize: 13 },
    donePill: { paddingHorizontal: 16, backgroundColor: theme.elevated },
    doneText: { color: theme.today, fontSize: 15, fontWeight: '700' },
    content: { paddingBottom: 8 },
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
      gap: 12,
    },
    rowPressed: { backgroundColor: theme.pressed },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.separator },
    rowText: { flex: 1, gap: 2 },
    rowTitle: { color: theme.label, fontSize: 15, fontWeight: '600' },
    rowSub: { color: theme.labelSecondary, fontSize: 12, lineHeight: 16 },
    swatch: { width: 22, height: 22, borderRadius: 999 },
    radio: {
      width: 24,
      height: 24,
      borderRadius: 999,
      borderWidth: 1.5,
      borderColor: theme.labelTertiary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    radioOn: { borderColor: theme.today },
    radioDot: { width: 12, height: 12, borderRadius: 999 },
    clearButton: {
      minHeight: TOUCH,
      marginTop: 18,
      borderRadius: 14,
      backgroundColor: theme.elevated,
      borderWidth: 1,
      borderColor: theme.glassBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    clearText: { color: theme.today, fontSize: 16, fontWeight: '700' },
    applyButton: {
      minHeight: TOUCH,
      marginTop: 10,
      borderRadius: 14,
      backgroundColor: theme.label,
      alignItems: 'center',
      justifyContent: 'center',
    },
    applyDisabled: { opacity: 0.35 },
    applyText: { color: theme.canvas, fontSize: 16, fontWeight: '800' },
    pressed: { opacity: 0.6 },
  });
}
