// Status color picker: curated swatches plus a validated #RRGGBB field.
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CalendarPalette } from '@/constants/calendar';
import { STATUS_LABELS } from '@/constants/status';
import { useCalendarTheme } from '@/hooks/use-calendar-theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import type { DayStatus } from '@/lib/schedule';
import { defaultStatusColors, isValidHexColor, STATUS_COLOR_PRESETS } from '@/lib/status-colors';

import { Glyph } from './icons';
import { Pill, TOUCH } from './pills';

type Props = {
  visible: boolean;
  status: DayStatus | null;
  current: string;
  onClose: () => void;
  onSave: (status: DayStatus, color: string) => void;
};

export function ColorPickerModal({ visible, status, current, onClose, onSave }: Props) {
  const insets = useSafeAreaInsets();
  const theme = useCalendarTheme();
  const scheme = useColorScheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  // Parent remounts this via key when the picked status changes, so state starts from `current`.
  const [hex, setHex] = useState(current);

  const value = hex.trim();
  const valid = isValidHexColor(value);
  const preview = valid ? value : current;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close color picker" onPress={onClose} />
        <Animated.View
          entering={FadeIn.duration(120)}
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text allowFontScaling={false} style={styles.title}>
                {status ? STATUS_LABELS[status] : 'Status'} Color
              </Text>
              <Text allowFontScaling={false} style={styles.subtitle}>
                Applies to dots, bars, badges and legends.
              </Text>
            </View>
            <Pill onPress={onClose} accessibilityLabel="Close color picker" style={styles.donePill}>
              <Text allowFontScaling={false} style={styles.doneText}>
                Cancel
              </Text>
            </Pill>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={styles.previewRow}>
              <View style={[styles.previewDot, { backgroundColor: preview }]} />
              <Text allowFontScaling={false} style={styles.previewHex}>
                {preview.toUpperCase()}
              </Text>
            </View>

            <Text allowFontScaling={false} style={styles.groupLabel}>
              PRESETS
            </Text>
            <View style={styles.swatches}>
              {STATUS_COLOR_PRESETS.map((preset) => {
                const selected = preset.toLowerCase() === value.toLowerCase();
                return (
                  <Pressable
                    key={preset}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`Use color ${preset}`}
                    onPress={() => setHex(preset)}
                    style={({ pressed }) => [styles.swatchButton, pressed && styles.pressed]}>
                    <View style={[styles.swatch, { backgroundColor: preset }]}>
                      {selected && <Glyph name="check" color={preset === '#FFFFFF' ? '#000000' : '#FFFFFF'} size={16} bold />}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            <Text allowFontScaling={false} style={styles.groupLabel}>
              HEX
            </Text>
            <View style={styles.hexRow}>
              <TextInput
                value={hex}
                onChangeText={setHex}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={7}
                placeholder="#RRGGBB"
                placeholderTextColor={theme.labelSecondary}
                accessibilityLabel="Custom hex color"
                style={[styles.hexInput, !valid && styles.hexInvalid]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Restore the default color for this status"
                onPress={() => status && setHex(defaultStatusColors(scheme)[status])}
                style={({ pressed }) => [styles.defaultButton, pressed && styles.pressed]}>
                <Text allowFontScaling={false} style={styles.defaultText}>
                  Default
                </Text>
              </Pressable>
            </View>
            {!valid && (
              <Text allowFontScaling={false} style={styles.error}>
                Enter a color like #EA6B7E.
              </Text>
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !valid || !status }}
              accessibilityLabel="Save status color"
              disabled={!valid || !status}
              onPress={() => status && onSave(status, value)}
              style={({ pressed }) => [styles.saveButton, (!valid || !status) && styles.saveDisabled, pressed && styles.pressed]}>
              <Text allowFontScaling={false} style={styles.saveText}>
                Save Color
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
    subtitle: { color: theme.labelSecondary, fontSize: 12 },
    donePill: { paddingHorizontal: 16, backgroundColor: theme.elevated },
    doneText: { color: theme.today, fontSize: 15, fontWeight: '700' },
    previewRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 16 },
    previewDot: { width: 44, height: 44, borderRadius: 999, borderWidth: 1, borderColor: theme.glassBorder },
    previewHex: { color: theme.label, fontSize: 18, fontWeight: '800', letterSpacing: 0.6 },
    groupLabel: {
      color: theme.labelSecondary,
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.8,
      paddingHorizontal: 4,
      paddingTop: 8,
      paddingBottom: 8,
    },
    swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
    swatchButton: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
    swatch: { width: 34, height: 34, borderRadius: 999, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.glassBorder },
    hexRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    hexInput: {
      flex: 1,
      minHeight: TOUCH,
      borderRadius: 12,
      backgroundColor: theme.elevated,
      borderWidth: 1,
      borderColor: theme.glassBorder,
      color: theme.label,
      fontSize: 16,
      fontWeight: '700',
      paddingHorizontal: 12,
    },
    hexInvalid: { borderColor: theme.today },
    defaultButton: {
      minHeight: TOUCH,
      paddingHorizontal: 14,
      borderRadius: 12,
      backgroundColor: theme.elevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    defaultText: { color: theme.label, fontSize: 13, fontWeight: '700' },
    error: { color: theme.today, fontSize: 12, fontWeight: '600', paddingTop: 4, paddingLeft: 2 },
    saveButton: {
      minHeight: TOUCH,
      marginTop: 18,
      borderRadius: 14,
      backgroundColor: theme.label,
      alignItems: 'center',
      justifyContent: 'center',
    },
    saveDisabled: { opacity: 0.35 },
    saveText: { color: theme.canvas, fontSize: 16, fontWeight: '800' },
    pressed: { opacity: 0.6 },
  });
}
