// Floating bottom controls: Today on the left, layers and upcoming on the right.
import { useMemo } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CalendarPalette } from '@/constants/calendar';
import { useCalendarTheme } from '@/hooks/use-calendar-theme';

import { ClockIcon, LayersIcon } from './icons';
import { ClusterButton, Pill, PillCluster } from './pills';

type Props = {
  onToday: () => void;
  onLayers: () => void;
  onUpcoming: () => void;
};

export function BottomBar({ onToday, onLayers, onUpcoming }: Props) {
  const insets = useSafeAreaInsets();
  const theme = useCalendarTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  return (
    <Animated.View
      entering={FadeInDown.delay(160).duration(260)}
      pointerEvents="box-none"
      style={[styles.wrap, { bottom: Math.max(insets.bottom, 10) + 6 }]}>
      <Pill onPress={onToday} accessibilityLabel="Jump to today" style={styles.todayPill}>
        <Text allowFontScaling={false} style={styles.todayText}>
          Today
        </Text>
      </Pill>
      <PillCluster>
        <ClusterButton accessibilityLabel="Calendars and rotation settings" onPress={onLayers}>
          <LayersIcon color={theme.label} size={18} />
        </ClusterButton>
        <ClusterButton accessibilityLabel="Upcoming reminders and shifts" onPress={onUpcoming}>
          <ClockIcon color={theme.label} size={18} />
        </ClusterButton>
      </PillCluster>
    </Animated.View>
  );
}

function makeStyles(theme: CalendarPalette) {
  return StyleSheet.create({
    wrap: {
      position: 'absolute',
      left: 12,
      right: 12,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    todayPill: {
      paddingHorizontal: 18,
      backgroundColor: theme.card,
      shadowColor: '#000',
      shadowOpacity: 0.18,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 4 },
      elevation: 6,
    },
    todayText: { color: theme.today, fontSize: 15, fontWeight: '700' },
  });
}
