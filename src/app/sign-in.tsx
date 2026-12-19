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
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { STATUS_SHORT_LABELS } from '@/constants/status';
import { completeEmailLinkIfPresent, sendEmailLink, signInWithGoogle } from '@/lib/sign-in';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Brand screen: same blush and crimson in Light and Dark mode.
const INK = '#2B0D17';
const BLUSH = '#FFF1F4';
const CRIMSON = '#E11D48';
const DEEP = '#BE123C';

const CARD_BREAKPOINT = 600; // from this width the screen floats as a rounded phone card
const SCREEN_MAX = 440;
const CURVE = 46; // vertical radius of the sheet's elliptical top

// Illustration box is 300 × 280. Pills float over it so they can bob; the rest is a static SVG.
const HERO_W = 300;
const HERO_H = 280;
const PILLS = [
  { status: 'PRE', x: 226, y: 52, w: 52, rotate: -8, bg: '#F9B4C6', fg: INK, delay: 0 },
  { status: 'DUTY', x: 236, y: 92, w: 58, rotate: 7, bg: '#F43F5E', fg: INK, delay: -1400 },
  { status: 'POST', x: 226, y: 132, w: 60, rotate: -5, bg: '#B8475F', fg: '#FFFFFF', delay: -2800 },
] as const;
const BOB = { '0%': { transform: [{ translateY: 0 }] }, '50%': { transform: [{ translateY: -6 }] }, '100%': { transform: [{ translateY: 0 }] } };

// The design's heartbeat across the sheet bottom, on a 440 × 72 box.
const PULSE_H = 72;
const PULSE: [number, number][] = [
  [0, 44], [90, 44], [100, 36], [110, 44], [160, 44], [170, 26], [180, 44], [230, 44], [244, 6],
  [262, 68], [274, 42], [310, 30], [350, 30], [440, 30],
].map(([x, y]) => [x / 440, y] as [number, number]);

type Message = { text: string; error: boolean };

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const floating = width >= CARD_BREAKPOINT;
  const screenWidth = Math.min(width, SCREEN_MAX);
  const heroHeight = Math.min(height * 0.42, 340);
  // h1: clamp(30px, 9vw, 38px)
  const headlineSize = Math.min(38, Math.max(30, width * 0.09));
  const styles = useMemo(
    () => makeStyles({ floating, height, headlineSize, top: insets.top, bottom: insets.bottom }),
    [floating, height, headlineSize, insets.top, insets.bottom],
  );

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
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} bounces={false}>
        <View style={styles.screen}>
          <View style={styles.top}>
            <Hero height={heroHeight} animate={!reducedMotion} />
          </View>

          <View style={styles.sheet}>
            {/* Elliptical top (CSS 50% / 46px radius): a circle squashed to the curve's height. */}
            <View
              pointerEvents="none"
              style={[
                styles.curve,
                {
                  width: screenWidth,
                  height: screenWidth,
                  borderRadius: screenWidth / 2,
                  top: CURVE - screenWidth / 2,
                  transform: [{ scaleY: (CURVE * 2) / screenWidth }],
                },
              ]}
            />
            <View pointerEvents="none" style={styles.sheetBody} />
            <PulseLine />

            <View style={styles.logo}>
              <Image style={styles.logoImage} source={require('@/assets/images/icon.png')} contentFit="contain" accessibilityLabel="Duté" />
            </View>

            <Text accessibilityRole="header" style={styles.headline}>
              Know your next duty
            </Text>
            <Text style={styles.sub}>
              Set your rotation once. Duté fills in every PRE, DUTY and FROM day and reminds you the night before.
            </Text>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Continue with Google"
              accessibilityState={{ disabled: busy, busy }}
              disabled={busy}
              onPress={() => run(signInWithGoogle)}
              style={styles.buttonWrap}>
              {({ pressed }) => (
                <Animated.View
                  style={[
                    styles.google,
                    busy && styles.busy,
                    {
                      transform: [{ scale: pressed && !reducedMotion ? 0.97 : 1 }],
                      transitionProperty: 'transform',
                      transitionDuration: 150,
                    },
                  ]}>
                  {busy ? <ActivityIndicator color={INK} /> : <GoogleGIcon size={22} mask="#FFFFFF" />}
                  <Text allowFontScaling={false} style={styles.googleText}>
                    {busy ? 'Connecting…' : 'Continue with Google'}
                  </Text>
                </Animated.View>
              )}
            </Pressable>

            {message && (
              <View style={[styles.messagePill, message.error && styles.errorPill]}>
                <Text style={[styles.messageText, message.error && styles.errorText]}>{message.text}</Text>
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
                  placeholderTextColor="#9C6B78"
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

            <Text style={styles.note}>Your schedule syncs privately with your Google account.</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

// Phone, stethoscope, cross and reminder card (static SVG) with the three status pills bobbing over it.
function Hero({ height, animate }: { height: number; animate: boolean }) {
  const s = height / HERO_H;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="A phone showing a duty calendar and a night-before reminder, with a stethoscope and medical cross"
      style={{ width: HERO_W * s, height }}>
      <Image source={require('@/assets/images/sign-in-hero.svg')} style={StyleSheet.absoluteFill} contentFit="contain" />
      {PILLS.map((p) => (
        <Animated.View
          key={p.status}
          style={[
            { position: 'absolute', left: p.x * s, top: p.y * s },
            animate && {
              animationName: BOB,
              animationDuration: 4200,
              animationDelay: p.delay,
              animationIterationCount: 'infinite' as const,
              animationTimingFunction: 'ease-in-out' as const,
            },
          ]}>
          <View
            style={{
              width: p.w * s,
              height: 26 * s,
              borderRadius: 13 * s,
              borderWidth: 3 * s,
              borderColor: INK,
              backgroundColor: p.bg,
              alignItems: 'center',
              justifyContent: 'center',
              transform: [{ rotate: `${p.rotate}deg` }],
            }}>
            <Text allowFontScaling={false} style={{ color: p.fg, fontSize: 12 * s, fontWeight: '700' }}>
              {STATUS_SHORT_LABELS[p.status]}
            </Text>
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

// Straight segments between the PULSE points, faint white across the bottom of the sheet.
function PulseLine() {
  const [width, setWidth] = useState(0);
  return (
    <View pointerEvents="none" style={pulseStyles.box} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 &&
        PULSE.slice(1).map(([endX, endY], i) => {
          const [startX, startY] = PULSE[i];
          const dx = (endX - startX) * width;
          const dy = endY - startY;
          const length = Math.hypot(dx, dy) + 3; // overlap rounds the joints
          return (
            <View
              key={endX}
              style={[
                pulseStyles.segment,
                {
                  left: ((startX + endX) * width - length) / 2,
                  top: (startY + endY) / 2 - 1.5,
                  width: length,
                  transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }],
                },
              ]}
            />
          );
        })}
    </View>
  );
}

const pulseStyles = StyleSheet.create({
  box: { position: 'absolute', left: 0, right: 0, bottom: 0, height: PULSE_H, opacity: 0.16 },
  segment: { position: 'absolute', height: 3, borderRadius: 1.5, backgroundColor: '#FFFFFF' },
});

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

function makeStyles(o: { floating: boolean; height: number; headlineSize: number; top: number; bottom: number }) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: o.floating ? INK : BLUSH },
    scroll: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
    screen: {
      width: '100%',
      maxWidth: SCREEN_MAX,
      minHeight: o.floating ? Math.min(860, o.height) : o.height,
      backgroundColor: BLUSH,
      overflow: 'hidden',
      ...(o.floating ? { borderRadius: 36, boxShadow: '0 30px 80px rgba(0,0,0,0.5)' } : {}),
    },
    top: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingTop: Math.max(28, o.top),
      paddingHorizontal: 20,
      paddingBottom: 64,
    },

    sheet: {
      alignItems: 'center',
      paddingTop: 68,
      paddingHorizontal: 24,
      paddingBottom: Math.max(28, o.bottom),
    },
    curve: { position: 'absolute', alignSelf: 'center', backgroundColor: CRIMSON },
    sheetBody: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      top: CURVE,
      backgroundColor: DEEP,
      backgroundImage: `linear-gradient(180deg, ${CRIMSON}, ${DEEP})`,
    },
    logo: {
      position: 'absolute',
      top: -46,
      alignSelf: 'center',
      width: 92,
      height: 92,
      borderRadius: 24,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#FFFFFF',
      boxShadow: `0 0 0 6px ${BLUSH}, 0 12px 28px rgba(43,13,23,0.35)`,
    },
    // The artwork has wide transparent margins, so it overfills the tile.
    logoImage: { width: 110, height: 110 },

    headline: {
      color: '#FFFFFF',
      fontSize: o.headlineSize,
      lineHeight: Math.round(o.headlineSize * 1.08),
      fontWeight: '700',
      letterSpacing: -o.headlineSize * 0.02,
      textAlign: 'center',
    },
    sub: {
      color: '#FFFFFF',
      opacity: 0.9,
      fontSize: 15,
      lineHeight: 22,
      maxWidth: 300,
      marginTop: 12,
      textAlign: 'center',
    },

    buttonWrap: { alignSelf: 'stretch', marginTop: 26 },
    google: {
      height: 56,
      borderRadius: 999,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
      backgroundColor: '#FFFFFF',
      boxShadow: '0 8px 24px rgba(43,13,23,0.3)',
    },
    busy: { opacity: 0.8 },
    googleText: { color: INK, fontSize: 17, fontWeight: '600' },
    pressed: { opacity: 0.7 },

    messagePill: {
      alignSelf: 'stretch',
      marginTop: 14,
      borderRadius: 14,
      paddingHorizontal: 16,
      paddingVertical: 10,
      backgroundColor: 'rgba(255,255,255,0.14)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.35)',
    },
    errorPill: { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' },
    messageText: { color: '#FFFFFF', fontSize: 13.5, textAlign: 'center' },
    errorText: { color: DEEP, fontWeight: '600' },

    webSection: { alignSelf: 'stretch', gap: 8, marginTop: 16 },
    webLabel: { color: '#FFFFFF', opacity: 0.85, fontSize: 13, fontWeight: '600', textAlign: 'center' },
    input: {
      minHeight: 48,
      borderRadius: 999,
      paddingHorizontal: 18,
      fontSize: 16,
      color: INK,
      backgroundColor: '#FFFFFF',
    },
    secondaryButton: {
      minHeight: 44,
      borderRadius: 999,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: 'rgba(255,255,255,0.7)',
    },
    secondaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },

    note: { color: '#FFFFFF', opacity: 0.78, fontSize: 12.5, marginTop: 14, textAlign: 'center' },
  });
}
