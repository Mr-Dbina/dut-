// Top chrome: year overview pill on the left, view-mode menu / search / add cluster on the right.
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Calendar } from '@/constants/calendar';
import { VIEW_MODES, type ViewMode } from '@/lib/calendar-view';

import { Glyph, PlusIcon, SearchIcon, ViewModeIcon } from './icons';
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

export function CalendarHeader({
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
  return (
    <View style={styles.topBar}>
      <Pill
        onPress={onYearPress}
        accessibilityLabel={yearView ? `Back to month, ${year}` : `Year overview, ${year}`}
        style={styles.yearPill}>
        {yearView ? (
          <Glyph name="down" color={Calendar.label} size={20} bold />
        ) : (
          <Glyph name="left" color={Calendar.label} size={22} bold />
        )}
        <Text allowFontScaling={false} style={styles.yearText}>
          {year}
        </Text>
      </Pill>

      <PillCluster>
        <ClusterButton accessibilityLabel="Calendar view options" onPress={() => onMenuOpenChange(true)}>
          <ViewModeIcon color={Calendar.label} size={18} />
        </ClusterButton>
        <ClusterButton accessibilityLabel="Search events and shifts" onPress={onSearch}>
          <SearchIcon color={Calendar.label} size={18} />
        </ClusterButton>
        <ClusterButton accessibilityLabel="New event or reminder" onPress={onAdd}>
          <PlusIcon color={Calendar.today} size={20} />
        </ClusterButton>
      </PillCluster>

      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => onMenuOpenChange(false)}>
        <Pressable style={styles.backdrop} accessibilityLabel="Close view options" onPress={() => onMenuOpenChange(false)}>
          <View style={[styles.popover, { top: insets.top + 56 }]}>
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
                  <Text allowFontScaling={false} style={[styles.menuLabel, active && styles.menuActive]}>
                    {option.label}
                  </Text>
                  {active && <Glyph name="check" color={Calendar.today} size={18} bold />}
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingTop: 4,
    paddingBottom: 6,
  },
  yearPill: { paddingHorizontal: 12, gap: 2 },
  yearText: { color: Calendar.label, fontSize: 17, fontWeight: '700' },
  backdrop: { flex: 1, backgroundColor: Calendar.scrim },
  popover: {
    position: 'absolute',
    right: 12,
    minWidth: 196,
    borderRadius: 14,
    backgroundColor: Calendar.elevated,
    paddingVertical: 4,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  menuRow: {
    minHeight: TOUCH,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  menuDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Calendar.separator },
  menuPressed: { backgroundColor: 'rgba(255,255,255,0.08)' },
  menuLabel: { color: Calendar.label, fontSize: 16, fontWeight: '500' },
  menuActive: { fontWeight: '700' },
});
