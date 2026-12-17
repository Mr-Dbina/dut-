// Reusable duty duration / end date selector: quick chips, custom amount + unit, live end date.
// Shared by onboarding and the Add / Edit Duty sheet, so both stay in step.
import { format, parseISO } from 'date-fns';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { CalendarPalette } from '@/constants/calendar';
import { DateField } from '@/components/date-field';
import { useCalendarTheme } from '@/hooks/use-calendar-theme';
import { DURATION_PRESETS, durationLabel, endDateFromDuration, type DurationUnit } from '@/lib/duty-blocks';

type Props = {
  startDate: string; // yyyy-MM-dd
  endDate: string; // yyyy-MM-dd
  onChange: (endDate: string) => void;
  min: string;
  max: string;
};

const UNITS: { unit: DurationUnit; label: string }[] = [
  { unit: 'days', label: 'Days' },
  { unit: 'months', label: 'Months' },
  { unit: 'years', label: 'Years' },
];

export function DurationSelector({ startDate, endDate, onChange, min, max }: Props) {
  const theme = useCalendarTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [amount, setAmount] = useState(7);
  const [unit, setUnit] = useState<DurationUnit>('days');
  const [showPicker, setShowPicker] = useState(false);

  const applyCustom = (nextAmount: number, nextUnit: DurationUnit) => {
    setAmount(nextAmount);
    setUnit(nextUnit);
    if (nextAmount >= 1) onChange(endDateFromDuration(startDate, { amount: nextAmount, unit: nextUnit }));
  };

  const endLabel = /^\d{4}-\d{2}-\d{2}$/.test(endDate) ? format(parseISO(endDate), 'MMM d, yyyy') : 'Not set';

  return (
    <View style={styles.wrap}>
      <Text allowFontScaling={false} style={styles.label}>
        DURATION
      </Text>
      <View style={styles.chips}>
        {DURATION_PRESETS.map((preset) => {
          const presetEnd = endDateFromDuration(startDate, preset);
          const selected = endDate === presetEnd;
          return (
            <Pressable
              key={durationLabel(preset)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`Ends after ${durationLabel(preset)}`}
              onPress={() => onChange(presetEnd)}
              style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && styles.pressed]}>
              <Text allowFontScaling={false} style={[styles.chipText, selected && styles.chipTextSelected]}>
                {durationLabel(preset)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.customRow}>
        <TextInput
          value={String(amount)}
          onChangeText={(text) => {
            const next = Number.parseInt(text.replace(/[^0-9]/g, ''), 10);
            applyCustom(Number.isFinite(next) ? next : 0, unit);
          }}
          keyboardType="number-pad"
          selectTextOnFocus
          accessibilityLabel="Custom duration amount"
          style={styles.amountInput}
        />
        {UNITS.map((option) => {
          const selected = unit === option.unit;
          return (
            <Pressable
              key={option.unit}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`Unit ${option.label}`}
              onPress={() => applyCustom(amount, option.unit)}
              style={({ pressed }) => [styles.unit, selected && styles.unitSelected, pressed && styles.pressed]}>
              <Text allowFontScaling={false} style={[styles.unitText, selected && styles.unitTextSelected]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: showPicker }}
        accessibilityLabel="Pick an exact end date"
        onPress={() => setShowPicker((open) => !open)}
        style={({ pressed }) => [styles.readout, pressed && styles.pressed]}>
        <Text allowFontScaling={false} style={styles.readoutText}>
          Ends on {endLabel}
        </Text>
        <Text allowFontScaling={false} style={styles.readoutAction}>
          {showPicker ? 'Hide date picker' : 'Pick date'}
        </Text>
      </Pressable>

      {showPicker && <DateField value={endDate} onChange={onChange} min={min} max={max} label="End date" />}
    </View>
  );
}

function makeStyles(theme: CalendarPalette) {
  return StyleSheet.create({
    wrap: { gap: 10 },
    label: { color: theme.labelSecondary, fontSize: 11, fontWeight: '700', letterSpacing: 0.8 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      minHeight: 44,
      paddingHorizontal: 14,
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
    customRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    amountInput: {
      width: 64,
      minHeight: 44,
      borderRadius: 12,
      backgroundColor: theme.elevated,
      borderWidth: 1,
      borderColor: theme.glassBorder,
      color: theme.label,
      fontSize: 15,
      fontWeight: '700',
      textAlign: 'center',
      paddingHorizontal: 8,
    },
    unit: {
      minHeight: 44,
      paddingHorizontal: 12,
      borderRadius: 12,
      backgroundColor: theme.glass,
      borderWidth: 1,
      borderColor: theme.glassBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    unitSelected: { backgroundColor: theme.elevated, borderColor: theme.label },
    unitText: { color: theme.labelSecondary, fontSize: 13, fontWeight: '600' },
    unitTextSelected: { color: theme.label, fontWeight: '700' },
    readout: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 32 },
    readoutText: { color: theme.label, fontSize: 14, fontWeight: '600' },
    readoutAction: { color: theme.today, fontSize: 13, fontWeight: '700' },
    pressed: { opacity: 0.6 },
  });
}
