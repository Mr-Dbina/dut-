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
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { STATUS_SHORT_LABELS } from '@/constants/status';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { completeEmailLinkIfPresent, sendEmailLink, signInWithGoogle } from '@/lib/sign-in';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Dark maroon and crimson, or blush and white: values from the "Duté – Sign in" design.
const PALETTES = {
  dark: {
    bg: '#14090D',
    glow: '#5A1230',
    card: '#1D0E14',
    card2: '#2A1520',
    line: '#3D1C29',
    text: '#FFF6F8',
    muted: '#C7A1AE',
    brand: '#F43F5E',
    brandDeep: '#BE123C',
    preBg: '#FBB6C8',
    preFg: '#4A0D22',
    btn: '#FFFFFF',
    btnFg: '#1A0A10',
    error: '#FF8A80',
  },
  light: {
    bg: '#FFF5F7',
    glow: '#FFD3DE',
    card: '#FFFFFF',
    card2: '#FFEEF2',
    line: '#F3CCD6',
    text: '#2B0A14',
    muted: '#7D4A5A',
    brand: '#F43F5E',
    brandDeep: '#BE123C',
    preBg: '#FFD0DC',
    preFg: '#5A0F27',
    btn: '#2B0A14',
    btnFg: '#FFFFFF',
    error: '#B3261E',
  },
};
type Palette = (typeof PALETTES)['light'];

// Same in both modes, as in the design.
const TAGS = {
  DUTY: { bg: '#F43F5E', fg: '#2B0510' },
  POST: { bg: '#B4475F', fg: '#FFFFFF' },
};
const OK = '#4ADE80';
const WIDE = 880; // two-column layout from this width, like the design's desktop breakpoint

// The design's heartbeat path on a 400 × 64 box: x is a fraction of the width, y is pixels from the top.
const PULSE_HEIGHT = 64;
const PULSE: [number, number][] = [
  [0, 40], [58, 40], [72, 32], [86, 40], [130, 40], [142, 24], [154, 40], [192, 40], [208, 4],
  [226, 62], [240, 32], [268, 24], [296, 32], [346, 32], [358, 18], [370, 32], [400, 32],
].map(([x, y]) => [x / 400, y] as [number, number]);

const EASE_OUT = cubicBezier(0.23, 1, 0.32, 1);
const FADE = { from: { opacity: 0 }, to: { opacity: 1 } };
const RISE = {
  from: { opacity: 0, transform: [{ translateY: 16 }] },
  to: { opacity: 1, transform: [{ translateY: 0 }] },
};
// CSS `trace`: draw left to right, hold, then fade to 25% before the next beat.
const TRACE = {
  '0%': { width: '0%', opacity: 1 },
  '55%': { width: '100%', opacity: 1 },
  '85%': { width: '100%', opacity: 1 },
  '100%': { width: '100%', opacity: 0.25 },
};

type Message = { text: string; error: boolean };
type Enter = (keyframes: typeof FADE | typeof RISE, delay: number) => object;

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const palette = PALETTES[scheme];
  const { width, height } = useWindowDimensions();
  const wide = width >= WIDE;
  const short = !wide && height <= 700;
  // h1: clamp(2rem, 7.4vw, 3.6rem)
  const headlineSize = Math.min(57.6, Math.max(32, width * 0.074));
  const styles = useMemo(() => makeStyles(palette, wide, short, headlineSize), [palette, wide, short, headlineSize]);
  const reducedMotion = useReducedMotion();

  const enter: Enter = (keyframes, delay) => ({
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

  const hero = (
    <Animated.View style={[styles.hero, enter(RISE, 0)]}>
      <View style={styles.brand}>
        <View style={styles.logo}>
          <Image style={styles.logoImage} source={require('@/assets/images/icon.png')} contentFit="contain" />
        </View>
        <Text allowFontScaling={false} style={styles.wordmark}>
          Duté<Text style={styles.wordmarkAccent}>.</Text>
        </Text>
      </View>
      <Text accessibilityRole="header" style={styles.headline}>
        Know your next duty
      </Text>
      <Text style={styles.lead}>
        Set your rotation once. Duté fills in every PRE, DUTY and FROM day, and your phone reminds you the night before.
      </Text>
    </Animated.View>
  );

  const cta = (
    <Animated.View style={[styles.cta, enter(RISE, 200)]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Continue with Google"
        accessibilityState={{ disabled: busy, busy }}
        disabled={busy}
        onPress={() => run(signInWithGoogle)}>
        {({ pressed }) => (
          <Animated.View
            style={[
              styles.google,
              {
                transform: [{ scale: pressed && !reducedMotion ? 0.98 : 1 }],
                transitionProperty: 'transform',
                transitionDuration: 150,
              },
            ]}>
            {busy ? <ActivityIndicator color={palette.btnFg} /> : <GoogleGIcon size={22} mask={palette.btn} />}
            <Text allowFontScaling={false} style={styles.googleText}>
              {busy ? 'Connecting…' : 'Continue with Google'}
            </Text>
          </Animated.View>
        )}
      </Pressable>

      {message && (
        <View style={[styles.messagePill, message.error ? styles.errorPill : styles.infoPill]}>
          <Text style={[styles.messageText, message.error ? styles.errorText : styles.infoText]}>{message.text}</Text>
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
            placeholderTextColor={palette.muted}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            accessibilityLabel="Email address"
            style={styles.input}
          />
          <Pressable
            accessibilityRole="button"
            disabled={busy || !EMAIL_RE.test(email.trim())}
            onPress={() => run(() => sendEmailLink(email.trim()), 'Check your inbox and open the link on this device.')}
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

      <View style={styles.privacy}>
        <LockIcon color={palette.muted} />
        <Text style={styles.privacyText}>Your schedule syncs privately with your Google account.</Text>
      </View>
    </Animated.View>
  );

  const card = <SampleCard palette={palette} styles={styles} enter={enter} reducedMotion={reducedMotion} />;

  return (
    <View style={styles.container}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <View pointerEvents="none" style={styles.glow} />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.shell}
          showsVerticalScrollIndicator={false}
          bounces={false}>
          {wide ? (
            <>
              <View style={styles.leftColumn}>
                {hero}
                {cta}
              </View>
              <View style={styles.rightColumn}>{card}</View>
            </>
          ) : (
            <>
              {hero}
              {card}
              {cta}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

// Example of what the app makes: one PRE, DUTY, FROM cycle and its night-before reminder.
function SampleCard({
  palette,
  styles,
  enter,
  reducedMotion,
}: {
  palette: Palette;
  styles: ReturnType<typeof makeStyles>;
  enter: Enter;
  reducedMotion: boolean;
}) {
  const [confirmed, setConfirmed] = useState(false);
  const rows = [
    { status: 'PRE', day: 'Today', hours: '7 AM – 5 PM', bg: palette.preBg, fg: palette.preFg },
    { status: 'DUTY', day: 'Tomorrow', hours: '24 hours', ...TAGS.DUTY },
    { status: 'POST', day: format(addDays(new Date(), 2), 'EEEE'), hours: 'Until 12 or 5 PM', ...TAGS.POST },
  ] as const;
  return (
    <Animated.View accessibilityLabel="Sample rotation preview" style={[styles.card, enter(RISE, 100)]}>
      <View style={styles.cardHead}>
        <Text allowFontScaling={false} style={styles.cardTitle}>
          Sample rotation
        </Text>
        <View style={styles.dept}>
          <CrossIcon color={palette.brand} />
          <Text allowFontScaling={false} style={styles.deptText}>
            Surgery
          </Text>
        </View>
      </View>

      <PulseLine styles={styles} reducedMotion={reducedMotion} />

      {rows.map(({ status, day, hours, bg, fg }, i) => (
        <Animated.View key={status} style={[styles.row, i > 0 && styles.rowDivider, enter(RISE, 400 + i * 150)]}>
          <View style={[styles.tag, { backgroundColor: bg }]}>
            <Text allowFontScaling={false} style={[styles.tagText, { color: fg }]}>
              {STATUS_SHORT_LABELS[status]}
            </Text>
          </View>
          <Text allowFontScaling={false} style={styles.day} numberOfLines={1}>
            {day}
          </Text>
          <Text allowFontScaling={false} numberOfLines={1} style={styles.time}>
            {hours}
          </Text>
        </Animated.View>
      ))}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: confirmed }}
        accessibilityLabel={confirmed ? 'Sample reminder confirmed' : 'Sample reminder, tap to confirm'}
        onPress={() => setConfirmed((c) => !c)}>
        <Animated.View
          style={[
            styles.remind,
            { borderColor: confirmed ? OK : palette.line, transitionProperty: 'borderColor', transitionDuration: 200 },
          ]}>
          <Text allowFontScaling={false} style={styles.remindTime}>
            11:55 PM
          </Text>
          <Text allowFontScaling={false} style={styles.remindText}>
            {confirmed ? 'Tomorrow: Duty. Confirmed.' : 'Tomorrow: Duty. Tap to confirm.'}
          </Text>
          <Animated.View
            style={[
              styles.state,
              {
                backgroundColor: confirmed ? OK : 'transparent',
                borderColor: confirmed ? OK : palette.muted,
                transitionProperty: ['backgroundColor', 'borderColor'],
                transitionDuration: 200,
              },
            ]}>
            <Animated.View
              style={{
                opacity: confirmed ? 1 : 0,
                transform: [{ scale: confirmed ? 1 : 0.5 }],
                transitionProperty: ['opacity', 'transform'],
                transitionDuration: reducedMotion ? 0 : 200,
              }}>
              <CheckIcon color="#052E16" />
            </Animated.View>
          </Animated.View>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

// Straight segments between the PULSE points. A clipping box widens over them to trace the beat, then repeats.
function PulseLine({ styles, reducedMotion }: { styles: ReturnType<typeof makeStyles>; reducedMotion: boolean }) {
  const [width, setWidth] = useState(0);
  const trace = reducedMotion
    ? null
    : {
        animationName: TRACE,
        animationDuration: 3200,
        animationDelay: 200,
        animationIterationCount: 'infinite' as const,
        animationTimingFunction: 'ease-out' as const,
      };
  return (
    <View style={styles.pulse} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <Animated.View style={[styles.pulseClip, trace]}>
          <View style={{ width, height: PULSE_HEIGHT }}>
            {PULSE.slice(1).map(([endX, endY], i) => {
              const [startX, startY] = PULSE[i];
              const dx = (endX - startX) * width;
              const dy = endY - startY;
              const length = Math.hypot(dx, dy) + 2.5; // overlap rounds the joints
              return (
                <View
                  key={endX}
                  style={[
                    styles.pulseSegment,
                    {
                      left: ((startX + endX) * width - length) / 2,
                      top: (startY + endY) / 2 - 1.25,
                      width: length,
                      transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }],
                    },
                  ]}
                />
              );
            })}
          </View>
        </Animated.View>
      )}
    </View>
  );
}

// Medical cross: two bars.
function CrossIcon({ color, size = 14 }: { color: string; size?: number }) {
  const bar = size / 3;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: size, height: bar, backgroundColor: color }} />
      <View style={{ position: 'absolute', width: bar, height: size, backgroundColor: color }} />
    </View>
  );
}

// Check mark: a short and a long bar meeting at the bottom.
function CheckIcon({ color, size = 14 }: { color: string; size?: number }) {
  const stroke = 2.6;
  return (
    <View style={{ width: size, height: size }}>
      <View
        style={{
          position: 'absolute',
          left: size * 0.12,
          top: size * 0.55,
          width: size * 0.38,
          height: stroke,
          borderRadius: stroke,
          backgroundColor: color,
          transform: [{ rotate: '45deg' }],
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: size * 0.3,
          top: size * 0.42,
          width: size * 0.7,
          height: stroke,
          borderRadius: stroke,
          backgroundColor: color,
          transform: [{ rotate: '-50deg' }],
        }}
      />
    </View>
  );
}

// Padlock: rounded body and an open-bottom shackle.
function LockIcon({ color, size = 15 }: { color: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center' }}>
      <View
        style={{
          width: size * 0.54,
          height: size * 0.5,
          borderWidth: 1.6,
          borderBottomWidth: 0,
          borderColor: color,
          borderTopLeftRadius: size * 0.27,
          borderTopRightRadius: size * 0.27,
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: 0,
          width: size * 0.82,
          height: size * 0.55,
          borderRadius: 3,
          borderWidth: 1.6,
          borderColor: color,
        }}
      />
    </View>
  );
}

// Four-color ring with an open right side and a crossbar: the Google "G", drawn with Views.
// `mask` must match the button behind it so the ring's gap reads as open.
function GoogleGIcon({ size = 18, mask }: { size?: number; mask: string }) {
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
          backgroundColor: mask,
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

function makeStyles(p: Palette, wide: boolean, short: boolean, headlineSize: number) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: p.bg },
    // radial-gradient(60rem 28rem at 50% -8rem, glow, transparent 70%)
    glow: {
      ...StyleSheet.absoluteFill,
      experimental_backgroundImage: `radial-gradient(960px 448px at 50% -128px, ${p.glow}, transparent 70%)`,
    },
    safe: { flex: 1 },
    scroll: { flex: 1 },
    shell: wide
      ? {
          flexGrow: 1,
          width: '100%',
          maxWidth: 1080,
          alignSelf: 'center',
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 32,
          paddingVertical: 56,
          columnGap: 64,
        }
      : {
          flexGrow: 1,
          width: '100%',
          maxWidth: 520,
          alignSelf: 'center',
          paddingTop: 28,
          paddingHorizontal: 22,
          paddingBottom: 24,
          gap: short ? 18 : 26,
        },
    leftColumn: { flex: 1.05 },
    rightColumn: { flex: 0.95 },

    hero: wide ? { paddingBottom: 30 } : {},
    brand: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, marginBottom: 26 },
    logo: {
      width: 64,
      height: 64,
      borderRadius: 19,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      backgroundColor: '#FFFFFF',
      boxShadow: `0 10px 28px -8px ${p.brandDeep}`,
    },
    // The artwork has wide transparent margins, so it overfills the tile.
    logoImage: { width: 76, height: 76 },
    wordmark: { color: p.text, fontSize: 38, fontWeight: '800', letterSpacing: -1.15, lineHeight: 40 },
    wordmarkAccent: { color: p.brand },
    headline: {
      color: p.text,
      fontSize: headlineSize,
      lineHeight: Math.round(headlineSize * 1.06),
      fontWeight: '800',
      letterSpacing: -headlineSize * 0.03,
      marginBottom: 12,
    },
    lead: { color: p.muted, fontSize: short ? 15.5 : 17, lineHeight: short ? 24 : 26, maxWidth: 360 },

    // linear-gradient(180deg, card2, card 55%)
    card: {
      experimental_backgroundImage: `linear-gradient(180deg, ${p.card2}, ${p.card} 55%)`,
      backgroundColor: p.card,
      borderWidth: 1,
      borderColor: p.line,
      borderRadius: wide ? 30 : 26,
      paddingTop: wide ? 26 : 20,
      paddingHorizontal: wide ? 26 : 18,
      paddingBottom: wide ? 20 : 16,
    },
    cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
    cardTitle: { color: p.text, fontSize: 17.5, fontWeight: '700' },
    dept: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    deptText: { color: p.muted, fontSize: 14.5, fontWeight: '500' },

    pulse: { height: PULSE_HEIGHT, marginTop: 10, marginBottom: 6 },
    pulseClip: { height: PULSE_HEIGHT, overflow: 'hidden' },
    pulseSegment: {
      position: 'absolute',
      height: 2.5,
      borderRadius: 1.25,
      backgroundColor: p.brand,
      boxShadow: `0 0 6px ${p.brand}99`,
    },

    row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 },
    rowDivider: { borderTopWidth: 1, borderTopColor: p.line },
    tag: { width: wide ? 96 : 84, paddingVertical: 8, borderRadius: 12, alignItems: 'center' },
    tagText: { fontSize: 15, fontWeight: '800', letterSpacing: 0.15 },
    day: { flex: 1, color: p.text, fontSize: 18, fontWeight: '700' },
    time: { color: p.muted, fontSize: 15, textAlign: 'right' },

    remind: {
      marginTop: 8,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: p.card2,
      borderWidth: 1,
      borderRadius: 16,
      paddingVertical: 13,
      paddingHorizontal: 14,
    },
    remindTime: { color: p.brand, fontSize: 15, fontWeight: '700' },
    remindText: { flex: 1, color: p.text, fontSize: 15 },
    state: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 2,
      alignItems: 'center',
      justifyContent: 'center',
    },

    cta: wide ? { maxWidth: 420, paddingTop: 4 } : { paddingTop: 4 },
    google: {
      minHeight: 56,
      borderRadius: 999,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
      paddingVertical: 17,
      paddingHorizontal: 22,
      backgroundColor: p.btn,
      boxShadow: `0 12px 30px -12px ${p.brandDeep}`,
    },
    googleText: { color: p.btnFg, fontSize: 17, fontWeight: '700' },
    pressed: { opacity: 0.7 },

    messagePill: {
      marginTop: 12,
      borderRadius: 14,
      paddingHorizontal: 18,
      paddingVertical: 12,
      borderWidth: 1,
      backgroundColor: p.card2,
    },
    errorPill: { borderColor: p.error },
    infoPill: { borderColor: p.line },
    messageText: { fontSize: 14, textAlign: 'center' },
    errorText: { color: p.error },
    infoText: { color: p.text },

    webSection: { gap: 8, marginTop: 14 },
    webLabel: { color: p.muted, fontSize: 13, fontWeight: '600', textAlign: 'center' },
    input: {
      minHeight: 48,
      borderRadius: 14,
      paddingHorizontal: 16,
      fontSize: 16,
      color: p.text,
      backgroundColor: p.card,
      borderWidth: 1,
      borderColor: p.line,
    },
    secondaryButton: {
      minHeight: 44,
      borderRadius: 999,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: p.card2,
      borderWidth: 1,
      borderColor: p.line,
    },
    secondaryText: { color: p.text, fontSize: 14, fontWeight: '600' },

    privacy: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 14 },
    privacyText: { flexShrink: 1, color: p.muted, fontSize: 14, textAlign: 'center' },
  });
}
