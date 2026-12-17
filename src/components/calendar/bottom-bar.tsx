// Floating bottom controls: Today on the left, layers and upcoming on the right.
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Calendar } from '@/constants/calendar';

import { ClockIcon, LayersIcon } from './icons';
import { ClusterButton, Pill, PillCluster } from './pills';

type Props = {
  onToday: () => void;
  onLayers: () => void;
  onUpcoming: () => void;
};

export function BottomBar({ onToday, onLayers, onUpcoming }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, 10) + 6 }]}>
      <Pill onPress={onToday} accessibilityLabel="Jump to today" style={styles.todayPill}>
        <Text allowFontScaling={false} style={styles.todayText}>
          Today
        </Text>
      </Pill>
      <PillCluster>
        <ClusterButton accessibilityLabel="Calendars and rotation settings" onPress={onLayers}>
          <LayersIcon color={Calendar.label} size={18} />
        </ClusterButton>
        <ClusterButton accessibilityLabel="Upcoming reminders and shifts" onPress={onUpcoming}>
          <ClockIcon color={Calendar.label} size={18} />
        </ClusterButton>
      </PillCluster>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  todayPill: { paddingHorizontal: 18, backgroundColor: Calendar.card },
  todayText: { color: Calendar.today, fontSize: 15, fontWeight: '700' },
});
