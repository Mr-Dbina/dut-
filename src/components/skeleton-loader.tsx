// Pure-black startup skeleton mirroring the List calendar layout.
// Hides the native splash on first layout, then fades out when auth/Firestore hydration ends.
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useMemo } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

const PLACEHOLDER = '#1C1C1E';
const PLACEHOLDER_BRIGHT = '#2C2C2E';

type BlockProps = {
  style?: StyleProp<ViewStyle>;
  delay?: number;
  bright?: boolean;
};

// One shimmering placeholder. Stagger delays left-to-right so the sweep moves across the grid.
function Block({ style, delay = 0, bright }: BlockProps) {
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.value = withDelay(
      delay,
      withRepeat(withSequence(withTiming(1, { duration: 650 }), withTiming(0, { duration: 650 })), -1, false),
    );
  }, [delay, pulse]);
  const animatedStyle = useAnimatedStyle(() => ({ opacity: 0.5 + pulse.value * 0.45 }));
  return <Animated.View style={[styles.block, bright && styles.blockBright, style, animatedStyle]} />;
}

type Props = {
  loading: boolean;
  onDone: () => void;
};

export function SkeletonLoader({ loading, onDone }: Props) {
  const insets = useSafeAreaInsets();
  const opacity = useSharedValue(1);
  const weeks = useMemo(() => Array.from({ length: 6 }, (_, i) => i), []);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => i), []);

  useEffect(() => {
    if (loading) return;
    opacity.value = withTiming(0, { duration: 180 }, (finished) => {
      if (finished) scheduleOnRN(onDone);
    });
  }, [loading, opacity, onDone]);

  const fadeStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      pointerEvents={loading ? 'auto' : 'none'}
      onLayout={() => {
        SplashScreen.hideAsync().catch(() => {});
      }}
      style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 12) + 8 }, fadeStyle]}>
      <View style={styles.topBar}>
        <Block style={styles.yearPill} />
        <View style={styles.cluster}>
          {[0, 1, 2].map((i) => (
            <Block key={i} style={styles.clusterButton} delay={i * 60} />
          ))}
        </View>
      </View>

      <Block style={styles.monthTitle} delay={40} />
      <Block style={styles.monthSubtitle} delay={80} />

      <View style={styles.weekdays}>
        {days.map((i) => (
          <View key={i} style={styles.weekdaySlot}>
            <Block style={styles.weekday} delay={i * 30} />
          </View>
        ))}
      </View>

      <View style={styles.grid}>
        {weeks.map((week) =>
          days.map((day) => {
            const isToday = week === 2 && day === 3;
            return (
              <View key={`${week}-${day}`} style={styles.cell}>
                <Block
                  style={[styles.circle, isToday && styles.circleToday]}
                  bright={isToday}
                  delay={(day + week * 0.5) * 35}
                />
                <Block style={styles.dot} delay={(day + week * 0.5) * 35 + 80} />
              </View>
            );
          }),
        )}
      </View>

      <View style={styles.agenda}>
        <View style={styles.agendaHeader}>
          <Block style={styles.agendaTitle} delay={60} />
          <Block style={styles.agendaBadge} delay={120} />
        </View>
        <Block style={styles.deptPill} delay={100} />
        <View style={styles.statusRow}>
          {[0, 1, 2, 3, 4].map((i) => (
            <Block key={i} style={styles.statusPill} delay={i * 50} />
          ))}
        </View>
        <Block style={styles.card} delay={80} />
        <Block style={styles.card} delay={140} />
      </View>

      <View style={[styles.bottomBar, { bottom: Math.max(insets.bottom, 10) + 16 }]}>
        <Block style={styles.todayPill} />
        <View style={styles.cluster}>
          {[0, 1].map((i) => (
            <Block key={i} style={styles.clusterButton} delay={i * 60} />
          ))}
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#000000',
    zIndex: 1000,
    paddingHorizontal: 12,
  },
  block: { backgroundColor: PLACEHOLDER, borderRadius: 8 },
  blockBright: { backgroundColor: PLACEHOLDER_BRIGHT },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2, paddingBottom: 10 },
  yearPill: { width: 92, height: 44, borderRadius: 999 },
  cluster: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  clusterButton: { width: 42, height: 44, borderRadius: 999 },
  monthTitle: { width: 190, height: 30, marginLeft: 8, marginTop: 4, borderRadius: 8 },
  monthSubtitle: { width: 120, height: 12, marginLeft: 8, marginTop: 6, marginBottom: 10, borderRadius: 6 },
  weekdays: { flexDirection: 'row', height: 26, alignItems: 'center' },
  weekdaySlot: { flexBasis: '14.2857%', alignItems: 'center' },
  weekday: { width: 12, height: 10, borderRadius: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { flexBasis: '14.2857%', alignItems: 'center', paddingTop: 5, gap: 5 },
  circle: { width: 32, height: 32, borderRadius: 999 },
  circleToday: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' },
  dot: { width: 5, height: 5, borderRadius: 999 },
  agenda: { paddingHorizontal: 4, paddingTop: 18, gap: 10 },
  agendaHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  agendaTitle: { width: 164, height: 24, borderRadius: 8 },
  agendaBadge: { width: 62, height: 28, borderRadius: 999 },
  deptPill: { width: 208, height: 44, borderRadius: 999 },
  statusRow: { flexDirection: 'row', gap: 8 },
  statusPill: { width: 58, height: 34, borderRadius: 999 },
  card: {
    height: Platform.OS === 'ios' ? 150 : 140,
    borderRadius: 22,
    backgroundColor: '#1C1C1E',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  bottomBar: {
    position: 'absolute',
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  todayPill: { width: 92, height: 44, borderRadius: 999 },
});
