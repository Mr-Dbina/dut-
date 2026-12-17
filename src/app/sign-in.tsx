import { addDays, format } from 'date-fns';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { STATUS_SHORT_LABELS } from '@/constants/status';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { readableOn } from '@/lib/color';
import { completeEmailLinkIfPresent, sendEmailLink, signInWithGoogle } from '@/lib/sign-in';
import { defaultStatusColors } from '@/lib/status-colors';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Clinical white and blush, or near-black burgundy: both sampled from the app icon.
const PALETTES = {
  light: {
    canvas: '#FFF5F7',
    card: '#FFFFFF',
    inset: '#FDEBEF',
    line: '#F0D3DA',
    label: '#3A0612',
    secondary: '#80505C',
    accent: '#C4274E',
    clip: '#570618',
    error: '#B3261E',
  },
  dark: {
    canvas: '#16070B',
    card: '#260E15',
    inset: '#35151E',
    line: '#4A222D',
    label: '#FFF1F4',
    secondary: '#C9A0AB',
    accent: '#F0476F',
    clip: '#8E2440',
    error: '#FF8A80',
  },
};
type Palette = (typeof PALETTES)['light'];

// One heartbeat trace across the chart: x is a fraction of the width, y is pixels from the top.
const PULSE_HEIGHT = 44;
const PULSE: [number, number][] = [
  [0, 28], [0.1, 28], [0.14, 23], [0.18, 28], [0.22, 31], [0.25, 18], [0.28, 32], [0.31, 28],
  [0.42, 28], [0.45, 33], [0.5, 3], [0.55, 41], [0.58, 28], [0.64, 21], [0.7, 28],
  [0.8, 28], [0.83, 20], [0.86, 31], [0.89, 28], [1, 28],
];

const EASE_OUT = cubicBezier(0.23, 1, 0.32, 1);
const FADE = { from: { opacity: 0 }, to: { opacity: 1 } };
const RISE = {
  from: { opacity: 0, transform: [{ translateY: 16 }] },
  to: { opacity: 1, transform: [{ translateY: 0 }] },
};

type Message = { text: string; error: boolean };

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const palette = PALETTES[scheme];
  const styles = useMemo(() => makeStyles(palette), [palette]);
  const reducedMotion = useReducedMotion();

  const enter = (keyframes: typeof FADE | typeof RISE, delay: number) => ({
    animationName: reducedMotion ? FADE : keyframes,
    animationDuration: 500,
    animationDelay: reducedMotion ? 0 : delay,
    animationTimingFunction: EASE_OUT,
    animationFillMode: 'both' as const,
  });

  const run = async (fn: () => Promise<unknown>, success?: string) => {
    setBusy(true);
    setMessage(null);
    try {
      await fn();
      if (success) setMessage({ text: success, error: false });
    } catch (e) {
      setMessage({ text: e instanceof Error ? e.message : String(e), error: true });
    } finally {
      setBusy(false);
    }
  };

  // Finish sign-in when this page was opened from the emailed link.
  useEffect(() => {
    completeEmailLinkIfPresent().catch((e) =>
      setMessage({ text: e instanceof Error ? e.message : String(e), error: true }),
    );
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          bounces={false}>
          <View style={styles.hero}>
            <View style={styles.brand}>
              <View style={styles.logo}>
                <Image style={styles.logoImage} source={require('@/assets/images/icon.png')} contentFit="contain" />
              </View>
              <Text allowFontScaling={false} style={styles.wordmark}>
                Duté<Text style={styles.wordmarkAccent}>.</Text>
              </Text>
            </View>

            <DutyChart scheme={scheme} styles={styles} enter={enter} />

            <Animated.View style={[styles.pitch, enter(RISE, 150)]}>
              <Text accessibilityRole="header" style={styles.headline}>
                Know your next duty
              </Text>
              <Text style={styles.body}>
                Set your rotation once. Duté fills in every PRE, DUTY and FROM day, and your phone reminds you the night
                before.
              </Text>
            </Animated.View>
          </View>

          <Animated.View style={[styles.dock, enter(RISE, 200)]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Continue with Google"
              accessibilityState={{ disabled: busy, busy }}
              disabled={busy}
              onPress={() => run(signInWithGoogle)}
              style={({ pressed }) => [styles.googleButton, (pressed || busy) && styles.pressed]}>
              {busy ? <ActivityIndicator color="#000000" /> : <GoogleGIcon />}
              <Text allowFontScaling={false} style={styles.googleText}>
                Continue with Google
              </Text>
            </Pressable>

            {message && (
              <View style={[styles.messagePill, message.error ? styles.errorPill : styles.infoPill]}>
                <Text
                  style={[styles.messageText, message.error ? styles.errorText : styles.infoText]}>
                  {message.text}
                </Text>
              </View>
            )}

            {Platform.OS === 'web' && (
              <View style={styles.webSection}>
                <Text allowFontScaling={false} style={styles.webLabel}>
                  Or get a sign-in link by email
                </Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  placeholderTextColor={palette.secondary}
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  accessibilityLabel="Email address"
                  style={styles.input}
                />
                <Pressable
                  accessibilityRole="button"
                  disabled={busy || !EMAIL_RE.test(email.trim())}
                  onPress={() =>
                    run(() => sendEmailLink(email.trim()), 'Check your inbox and open the link on this device.')
                  }
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    (pressed || busy || !EMAIL_RE.test(email.trim())) && styles.pressed,
                  ]}>
                  <Text allowFontScaling={false} style={styles.secondaryText}>
                    Email me a link
                  </Text>
                </Pressable>
              </View>
            )}

            <Text style={styles.footer}>Your schedule syncs privately with your Google account.</Text>
          </Animated.View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

// Example of what the app makes: one PRE, DUTY, FROM cycle and its night-before reminder.
function DutyChart({
  scheme,
  styles,
  enter,
}: {
  scheme: 'light' | 'dark';
  styles: ReturnType<typeof makeStyles>;
  enter: (keyframes: typeof FADE | typeof RISE, delay: number) => object;
}) {
  const colors = defaultStatusColors(scheme);
  const rows = [
    { status: 'PRE', day: 'Today', hours: '7 AM – 5 PM' },
    { status: 'DUTY', day: 'Tomorrow', hours: '24 hours' },
    { status: 'POST', day: format(addDays(new Date(), 2), 'EEE'), hours: 'Until 12 or 5 PM' },
  ] as const;
  return (
    <Animated.View
      accessible
      accessibilityLabel="Sample rotation in Surgery: PRE today, DUTY tomorrow for 24 hours, then FROM. At 11:55 PM the night before, a reminder asks you to confirm."
      style={[styles.chart, enter(RISE, 0)]}>
      <View style={styles.clip}>
        <View style={styles.clipHole} />
      </View>

      <View style={styles.chartHeader}>
        <Text allowFontScaling={false} style={styles.chartTitle}>
          Sample rotation
        </Text>
        <View style={styles.department}>
          <View style={styles.cross}>
            <View style={styles.crossAcross} />
            <View style={styles.crossDown} />
          </View>
          <Text allowFontScaling={false} style={styles.departmentText}>
            Surgery
          </Text>
        </View>
      </View>

      <PulseLine styles={styles} enter={enter} />

      {rows.map(({ status, day, hours }, i) => (
        <Animated.View key={status} style={[styles.row, i > 0 && styles.rowDivider, enter(RISE, 450 + i * 200)]}>
          <View style={[styles.status, { backgroundColor: colors[status] }]}>
            <Text allowFontScaling={false} style={[styles.statusText, { color: readableOn(colors[status]) ?? '#FFFFFF' }]}>
              {STATUS_SHORT_LABELS[status]}
            </Text>
          </View>
          <Text allowFontScaling={false} style={styles.rowDay}>
            {day}
          </Text>
          <Text allowFontScaling={false} numberOfLines={1} style={styles.rowHours}>
            {hours}
          </Text>
        </Animated.View>
      ))}

      <Animated.View style={[styles.reminder, enter(RISE, 1100)]}>
        <Text allowFontScaling={false} style={styles.reminderTime}>
          11:55 PM
        </Text>
        <Text allowFontScaling={false} style={styles.reminderText}>
          Tomorrow: Duty. Tap to confirm.
        </Text>
      </Animated.View>
    </Animated.View>
  );
}

// Straight segments between the PULSE points, revealed left to right.
function PulseLine({
  styles,
  enter,
}: {
  styles: ReturnType<typeof makeStyles>;
  enter: (keyframes: typeof FADE, delay: number) => object;
}) {
  const [width, setWidth] = useState(0);
  return (
    <View style={styles.pulse} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 &&
        PULSE.slice(1).map(([endX, endY], i) => {
          const [startX, startY] = PULSE[i];
          const dx = (endX - startX) * width;
          const dy = endY - startY;
          const length = Math.hypot(dx, dy) + 1; // overlap hides the joints
          return (
            <View
              key={endX}
              style={{
                position: 'absolute',
                left: ((startX + endX) * width - length) / 2,
                top: (startY + endY) / 2 - 1,
                width: length,
                transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }],
              }}>
              <Animated.View style={[styles.pulseSegment, enter(FADE, 250 + startX * 800), { animationDuration: 120 }]} />
            </View>
          );
        })}
    </View>
  );
}

// Four-color ring with an open right side and a crossbar: the Google "G", drawn with Views.
function GoogleGIcon({ size = 18 }: { size?: number }) {
  const stroke = Math.max(2, Math.round(size * 0.17));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          position: 'absolute',
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: stroke,
          borderTopColor: '#EA4335',
          borderRightColor: '#4285F4',
          borderBottomColor: '#34A853',
          borderLeftColor: '#FBBC05',
        }}
      />
      <View
        style={{
          position: 'absolute',
          right: -stroke / 2,
          top: size * 0.3,
          width: size * 0.42,
          height: size * 0.36,
          backgroundColor: '#FFFFFF',
        }}
      />
      <View
        style={{
          position: 'absolute',
          right: 0,
          top: size / 2 - stroke / 2,
          width: size * 0.5,
          height: stroke,
          backgroundColor: '#4285F4',
        }}
      />
    </View>
  );
}

function makeStyles(p: Palette) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: p.canvas },
    safe: { flex: 1 },
    scroll: { flex: 1 },
    content: {
      flexGrow: 1,
      width: '100%',
      maxWidth: 448,
      alignSelf: 'center',
      paddingHorizontal: 24,
      paddingVertical: 12,
      gap: 24,
    },

    hero: { flexGrow: 1, justifyContent: 'center', gap: 24 },
    brand: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 8 },
    logo: {
      width: 64,
      height: 64,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      backgroundColor: '#FFFFFF',
      borderWidth: 1,
      borderColor: p.line,
    },
    // The artwork has wide transparent margins, so it overfills the tile.
    logoImage: { width: 76, height: 76 },
    wordmark: { color: p.label, fontSize: 40, fontWeight: '800', letterSpacing: -1 },
    wordmarkAccent: { color: p.accent },

    chart: {
      borderRadius: 20,
      paddingHorizontal: 16,
      paddingTop: 24,
      paddingBottom: 16,
      backgroundColor: p.card,
      borderWidth: 1,
      borderColor: p.line,
    },
    clip: {
      position: 'absolute',
      top: -12,
      alignSelf: 'center',
      width: 96,
      height: 24,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: p.clip,
    },
    clipHole: { width: 8, height: 8, borderRadius: 4, backgroundColor: p.canvas },
    chartHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    chartTitle: { color: p.label, fontSize: 16, fontWeight: '700' },
    department: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    departmentText: { color: p.secondary, fontSize: 13, fontWeight: '600' },
    cross: { width: 12, height: 12, alignItems: 'center', justifyContent: 'center' },
    crossAcross: { position: 'absolute', width: 12, height: 4, borderRadius: 1, backgroundColor: p.accent },
    crossDown: { position: 'absolute', width: 4, height: 12, borderRadius: 1, backgroundColor: p.accent },

    pulse: { height: PULSE_HEIGHT, marginVertical: 8 },
    pulseSegment: { height: 2, borderRadius: 1, backgroundColor: p.accent },

    row: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 12 },
    rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.line },
    status: { width: 52, height: 24, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
    statusText: { fontSize: 12, fontWeight: '700' },
    rowDay: { color: p.label, fontSize: 15, fontWeight: '600' },
    rowHours: { flex: 1, color: p.secondary, fontSize: 13, textAlign: 'right' },

    reminder: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      columnGap: 8,
      marginTop: 12,
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 10,
      backgroundColor: p.inset,
    },
    reminderTime: { color: p.accent, fontSize: 13, fontWeight: '700' },
    reminderText: { color: p.label, fontSize: 13, fontWeight: '500' },

    pitch: { gap: 8 },
    headline: { color: p.label, fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
    body: { color: p.secondary, fontSize: 16, lineHeight: 23 },

    dock: { gap: 12 },
    googleButton: {
      minHeight: 54,
      borderRadius: 999,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      backgroundColor: '#FFFFFF',
      borderWidth: 1,
      borderColor: p.line,
      paddingHorizontal: 20,
    },
    googleText: { color: '#000000', fontSize: 16, fontWeight: '600' },
    pressed: { opacity: 0.7 },

    messagePill: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, backgroundColor: p.card },
    errorPill: { borderColor: p.error },
    infoPill: { borderColor: p.line },
    messageText: { fontSize: 13, textAlign: 'center' },
    errorText: { color: p.error },
    infoText: { color: p.label },

    webSection: { gap: 8 },
    webLabel: { color: p.secondary, fontSize: 13, fontWeight: '600', textAlign: 'center' },
    input: {
      minHeight: 48,
      borderRadius: 12,
      paddingHorizontal: 16,
      fontSize: 16,
      color: p.label,
      backgroundColor: p.card,
      borderWidth: 1,
      borderColor: p.line,
    },
    secondaryButton: {
      minHeight: 44,
      borderRadius: 999,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: p.inset,
      borderWidth: 1,
      borderColor: p.line,
    },
    secondaryText: { color: p.label, fontSize: 14, fontWeight: '600' },

    footer: { color: p.secondary, fontSize: 12, textAlign: 'center', paddingTop: 2 },
  });
}
