// Shared floating pills, icon clusters and status badges.
import { createContext, memo, type ReactNode, useContext, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';

import type { CalendarPalette } from '@/constants/calendar';
import { useCalendarTheme } from '@/hooks/use-calendar-theme';
import { readableOn } from '@/lib/color';

export const TOUCH = 44;

const EASE_OUT = cubicBezier(0.23, 1, 0.32, 1);

type PillProps = {
  children: ReactNode;
  onPress: () => void;
  accessibilityLabel: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

// Floating pill with a 44px touch target; shared by header buttons and the bottom bar.
export const Pill = memo(function Pill({ children, onPress, accessibilityLabel, disabled, style }: PillProps) {
  const theme = useCalendarTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.pill, pressed && styles.pressed, disabled && styles.disabled, style]}>
      {children}
    </Pressable>
  );
});

// Lets a pressed ClusterButton light up the whole pill around it.
const ClusterPress = createContext<(pressed: boolean) => void>(() => {});

// One glass pill holding several icon buttons. It swells and brightens while any of them is pressed.
export const PillCluster = memo(function PillCluster({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useCalendarTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const reducedMotion = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  return (
    <ClusterPress.Provider value={setPressed}>
      <Animated.View
        style={[
          styles.cluster,
          pressed && styles.pressed,
          {
            transform: [{ scale: pressed && !reducedMotion ? 1.06 : 1 }],
            transitionProperty: ['transform', 'backgroundColor', 'opacity'],
            transitionDuration: 150,
            transitionTimingFunction: EASE_OUT,
          },
          style,
        ]}>
        {children}
      </Animated.View>
    </ClusterPress.Provider>
  );
});

export const ClusterButton = memo(function ClusterButton({
  children,
  onPress,
  accessibilityLabel,
}: {
  children: ReactNode;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  const theme = useCalendarTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const setClusterPressed = useContext(ClusterPress);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={4}
      onPress={onPress}
      onPressIn={() => setClusterPressed(true)}
      onPressOut={() => setClusterPressed(false)}
      style={({ pressed }) => [styles.clusterButton, pressed && styles.clusterButtonPressed]}>
      {children}
    </Pressable>
  );
});

// Filled status chip: label + color, text picked for contrast on the fill.
export const Badge = memo(function Badge({ label, color, small }: { label: string; color: string; small?: boolean }) {
  const theme = useCalendarTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const text = readableOn(color) ?? theme.label;
  return (
    <View style={[styles.badge, small && styles.badgeSmall, { backgroundColor: color }]}>
      <Text
        allowFontScaling={false}
        style={[styles.badgeText, small && styles.badgeTextSmall, { color: text }]}
        numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
});

export const Dot = memo(function Dot({ color, size = 6 }: { color: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: 999, backgroundColor: color }} />;
});

function makeStyles(theme: CalendarPalette) {
  return StyleSheet.create({
    pill: {
      minHeight: TOUCH,
      minWidth: TOUCH,
      paddingHorizontal: 14,
      borderRadius: 999,
      backgroundColor: theme.glass,
      borderWidth: 1,
      borderColor: theme.pillBorder,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    cluster: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: 999,
      backgroundColor: theme.glass,
      borderWidth: 1,
      borderColor: theme.pillBorder,
    },
    clusterButton: { width: 50, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
    clusterButtonPressed: { opacity: 0.5 },
    pressed: { backgroundColor: theme.elevated },
    disabled: { opacity: 0.4 },
    badge: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
    badgeSmall: { paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4 },
    badgeText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
    badgeTextSmall: { fontSize: 9, letterSpacing: 0.2 },
  });
}
