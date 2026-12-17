// Top chrome: year overview pill on the left, view-mode menu / search / add cluster on the right.
import { memo, useMemo } from 'react';
import { Modal, Pressable, StyleSheet, Text } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CalendarPalette } from '@/constants/calendar';
import { VIEW_MODES, type ViewMode } from '@/lib/calendar-view';
import { useCalendarTheme } from '@/hooks/use-calendar-theme';

import { ChevronIcon, Glyph, ModeWireframe, PlusIcon, SearchIcon, ViewModeIcon } from './icons';
import { ClusterButton, Pill, PillCluster, TOUCH } from './pills';

type Props = {
  year: number;
  yearView: boolean;
  mode: ViewMode;
  menuOpen: boolean;
  onMenuOpenChange: (open: boolean) => void;
  onYearPress: () => void;
  onModeChange: (mode: ViewMode) => void;
  onSearch: () => void;
  onAdd: () => void;
};

export const CalendarHeader = memo(function CalendarHeader({
  year,
  yearView,
  mode,
  menuOpen,
  onMenuOpenChange,
  onYearPress,
  onModeChange,
  onSearch,
  onAdd,
}: Props) {
  const insets = useSafeAreaInsets();
  const theme = useCalendarTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  return (
    <Animated.View entering={FadeIn.duration(160)} style={styles.topBar}>
      <Pill
        onPress={onYearPress}
        accessibilityLabel={yearView ? `Back to month, ${year}` : `Year overview, ${year}`}
        style={styles.yearPill}>
        <ChevronIcon direction={yearView ? 'down' : 'left'} color={theme.label} size={18} stroke={2.5} />
        <Text allowFontScaling={false} style={styles.yearText}>
          {year}
        </Text>
      </Pill>

      <PillCluster>
        <ClusterButton accessibilityLabel="Calendar view options" onPress={() => onMenuOpenChange(true)}>
          <ViewModeIcon color={theme.label} size={18} />
        </ClusterButton>
        <ClusterButton accessibilityLabel="Search events and shifts" onPress={onSearch}>
          <SearchIcon color={theme.label} size={18} />
        </ClusterButton>
        <ClusterButton accessibilityLabel="New event or reminder" onPress={onAdd}>
          <PlusIcon color={theme.today} size={20} />
        </ClusterButton>
      </PillCluster>

      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => onMenuOpenChange(false)}>
        <Pressable style={styles.backdrop} accessibilityLabel="Close view options" onPress={() => onMenuOpenChange(false)}>
          <Animated.View entering={ZoomIn.duration(140)} style={[styles.popover, { top: insets.top + 56 }]}>
            {VIEW_MODES.map((option, index) => {
              const active = option.mode === mode;
              return (
                <Pressable
                  key={option.mode}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`${option.label} view`}
                  onPress={() => {
                    onModeChange(option.mode);
                    onMenuOpenChange(false);
                  }}
                  style={({ pressed }) => [
                    styles.menuRow,
                    index > 0 && styles.menuDivider,
                    pressed && styles.menuPressed,
                  ]}>
                  <ModeWireframe mode={option.mode} color={active ? theme.today : theme.labelSecondary} size={17} />
                  <Text allowFontScaling={false} style={[styles.menuLabel, active && styles.menuActive]}>
                    {option.label}
                  </Text>
                  {active && <Glyph name="check" color={theme.today} size={18} bold />}
                </Pressable>
              );
            })}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Search events and shifts"
              onPress={() => {
                onMenuOpenChange(false);
                onSearch();
              }}
              style={({ pressed }) => [styles.menuRow, styles.menuDivider, pressed && styles.menuPressed]}>
              <SearchIcon color={theme.labelSecondary} size={16} />
              <Text allowFontScaling={false} style={styles.menuLabel}>
                Search
              </Text>
            </Pressable>
          </Animated.View>
        </Pressable>
      </Modal>
    </Animated.View>
  );
});

function makeStyles(theme: CalendarPalette) {
  return StyleSheet.create({
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 12,
      paddingTop: 4,
      paddingBottom: 6,
    },
    yearPill: { paddingHorizontal: 12, gap: 5 },
    yearText: { color: theme.label, fontSize: 17, fontWeight: '700', lineHeight: 20, includeFontPadding: false },
    backdrop: { flex: 1, backgroundColor: theme.scrim },
    popover: {
      position: 'absolute',
      right: 12,
      minWidth: 212,
      borderRadius: 22,
      backgroundColor: theme.elevated,
      borderWidth: 1,
      borderColor: theme.glassBorder,
      paddingVertical: 6,
      shadowColor: '#000',
      shadowOpacity: 0.45,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 10 },
      elevation: 12,
    },
    menuRow: {
      minHeight: TOUCH,
      paddingHorizontal: 14,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    menuDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.separator },
    menuPressed: { backgroundColor: theme.pressed },
    menuLabel: { flex: 1, color: theme.label, fontSize: 16, fontWeight: '500' },
    menuActive: { fontWeight: '700' },
  });
}
