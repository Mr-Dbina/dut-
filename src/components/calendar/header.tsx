// Top chrome: year overview pill on the left, view-mode menu / search / add cluster on the right.
import { Fragment, memo, useMemo } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { cubicBezier, FadeIn, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CalendarPalette } from '@/constants/calendar';
import { VIEW_MODES, type ViewMode } from '@/lib/calendar-view';
import { useCalendarTheme } from '@/hooks/use-calendar-theme';

import { ChevronIcon, Glyph, PlusIcon, SearchIcon, ViewModeIcon } from './icons';
import { ClusterButton, Pill, PillCluster, TOUCH } from './pills';

// The menu grows out of the pill's top-right corner and overshoots slightly before it settles.
const MENU_EASE = cubicBezier(0.3, 1.25, 0.5, 1);
const MENU_GROW = { from: { opacity: 0, transform: [{ scale: 0.5 }] }, to: { opacity: 1, transform: [{ scale: 1 }] } };
const MENU_FADE = { from: { opacity: 0 }, to: { opacity: 1 } };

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
  const reducedMotion = useReducedMotion();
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

      <PillCluster style={menuOpen && styles.hidden}>
        <ClusterButton accessibilityLabel="Calendar view options" onPress={() => onMenuOpenChange(true)}>
          <Animated.View key={mode} entering={FadeIn.duration(180)}>
            <ViewModeIcon mode={mode} color={theme.label} size={20} />
          </Animated.View>
        </ClusterButton>
        <ClusterButton accessibilityLabel="Search events and shifts" onPress={onSearch}>
          <SearchIcon color={theme.label} size={20} />
        </ClusterButton>
        <ClusterButton accessibilityLabel="New event or reminder" onPress={onAdd}>
          <PlusIcon color={theme.label} size={17} />
        </ClusterButton>
      </PillCluster>

      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => onMenuOpenChange(false)}>
        <Pressable style={styles.backdrop} accessibilityLabel="Close view options" onPress={() => onMenuOpenChange(false)}>
          <Animated.View
            style={[
              styles.popover,
              {
                top: insets.top + 4,
                animationName: reducedMotion ? MENU_FADE : MENU_GROW,
                animationDuration: 260,
                animationTimingFunction: MENU_EASE,
              },
            ]}>
            {VIEW_MODES.map((option) => {
              const active = option.mode === mode;
              return (
                <Fragment key={option.mode}>
                  {option.mode === 'list' && <View style={styles.menuDivider} />}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`${option.label} view`}
                    onPress={() => {
                      onModeChange(option.mode);
                      onMenuOpenChange(false);
                    }}
                    style={({ pressed }) => [styles.menuRow, pressed && styles.menuPressed]}>
                    <View style={styles.menuCheck}>{active && <Glyph name="check" color={theme.label} size={16} bold />}</View>
                    <ViewModeIcon mode={option.mode} color={theme.label} size={18} />
                    <Text allowFontScaling={false} style={styles.menuLabel}>
                      {option.label}
                    </Text>
                  </Pressable>
                </Fragment>
              );
            })}
            <View style={styles.menuDivider} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Search events and shifts"
              onPress={() => {
                onMenuOpenChange(false);
                onSearch();
              }}
              style={({ pressed }) => [styles.menuRow, pressed && styles.menuPressed]}>
              <View style={styles.menuCheck} />
              <SearchIcon color={theme.label} size={18} />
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
    hidden: { opacity: 0 },
    backdrop: { flex: 1 },
    popover: {
      position: 'absolute',
      right: 12,
      minWidth: 232,
      borderRadius: 32,
      backgroundColor: theme.card,
      borderWidth: 1,
      borderColor: theme.pillBorder,
      paddingVertical: 12,
      transformOrigin: 'top right',
      shadowColor: '#000',
      shadowOpacity: 0.45,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 10 },
      elevation: 12,
    },
    menuRow: {
      minHeight: TOUCH,
      marginHorizontal: 8,
      paddingHorizontal: 8,
      borderRadius: 14,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    menuDivider: { height: StyleSheet.hairlineWidth, marginHorizontal: 20, marginVertical: 6, backgroundColor: theme.separator },
    menuPressed: { backgroundColor: theme.pressed },
    menuLabel: { flex: 1, color: theme.label, fontSize: 17 },
    menuCheck: { width: 16, alignItems: 'center' },
  });
}
