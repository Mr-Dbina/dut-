import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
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
import { SafeAreaView } from 'react-native-safe-area-context';

import { DEFAULT_STATUS_COLORS } from '@/lib/status-colors';
import { completeEmailLinkIfPresent, sendEmailLink, signInWithGoogle } from '@/lib/sign-in';
import type { DayStatus } from '@/lib/schedule';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Liquid Glass on pure OLED black (handoff §3).
const ACCENT = '#FF453A';
const GLASS = 'rgba(28, 28, 30, 0.78)';
const HAIRLINE = 'rgba(255, 255, 255, 0.14)';
const SECONDARY = '#98989F';
const MUTED = '#6C6C70';

const PREVIEW_WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const PREVIEW_DATES = [14, 15, 16, 17, 18, 19, 20];
const TODAY_PREVIEW = 17;
const PREVIEW_STATUSES: { status: DayStatus; label: string }[] = [
  { status: 'PRE', label: 'PRE' },
  { status: 'DUTY', label: 'DUTY' },
  { status: 'POST', label: 'POST' },
  { status: 'OFF', label: 'OFF' },
  { status: 'LEAVE', label: 'LEAVE' },
];

type Message = { text: string; error: boolean };

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);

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
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          bounces={false}>
          <View style={styles.logoWrap}>
            <View style={styles.logoGlow} />
            <View style={styles.logo}>
              <Image style={styles.logoImage} source={require('@/assets/images/icon.png')} contentFit="contain" />
            </View>
          </View>

          <View style={styles.middle}>
            <View style={styles.previewCard}>
              <View style={styles.previewHeader}>
                <Text allowFontScaling={false} style={styles.previewMonth}>
                  December 2026
                </Text>
                <View style={styles.chip}>
                  <View style={styles.chipDot} />
                  <Text allowFontScaling={false} style={styles.chipText}>
                    Surgery
                  </Text>
                </View>
              </View>

              <View style={styles.weekRow}>
                {PREVIEW_WEEKDAYS.map((day, i) => (
                  <Text key={`${day}-${i}`} allowFontScaling={false} style={styles.weekday}>
                    {day}
                  </Text>
                ))}
              </View>

              <View style={styles.weekRow}>
                {PREVIEW_DATES.map((date) => {
                  const today = date === TODAY_PREVIEW;
                  return (
                    <View key={date} style={styles.dateCell}>
                      <View style={[styles.dateCircle, today && styles.dateCircleToday]}>
                        <Text
                          allowFontScaling={false}
                          style={[styles.dateText, today && styles.dateTextToday]}>
                          {date}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>

              <View style={styles.dotsRow}>
                {PREVIEW_STATUSES.map(({ status }) => (
                  <View
                    key={status}
                    style={[styles.statusDot, { backgroundColor: DEFAULT_STATUS_COLORS[status] }]}
                  />
                ))}
              </View>
            </View>

            <Text allowFontScaling={false} style={styles.wordmark}>
              Duté<Text style={styles.wordmarkAccent}>.</Text>
            </Text>
            <Text style={styles.subtitle}>Your rotations, shifts, and leave in one calendar.</Text>

            <View style={styles.pillsRow}>
              {PREVIEW_STATUSES.map(({ status, label }) => (
                <View key={status} style={styles.pill}>
                  <View style={[styles.pillDot, { backgroundColor: DEFAULT_STATUS_COLORS[status] }]} />
                  <Text allowFontScaling={false} style={styles.pillText}>
                    {label}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.dock}>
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
                  placeholderTextColor={MUTED}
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
          </View>
        </ScrollView>
      </SafeAreaView>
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000000' },
  safe: { flex: 1 },
  scroll: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 12,
    gap: 28,
  },

  logoWrap: { alignItems: 'center', paddingTop: 8 },
  logoGlow: {
    position: 'absolute',
    top: 0,
    width: 128,
    height: 128,
    borderRadius: 36,
    backgroundColor: 'rgba(255, 69, 58, 0.18)',
  },
  logo: {
    width: 104,
    height: 104,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: GLASS,
    borderWidth: 1,
    borderColor: HAIRLINE,
    shadowColor: ACCENT,
    shadowOpacity: 0.35,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  logoImage: { width: 78, height: 78 },

  middle: { alignItems: 'center', gap: 16 },

  previewCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 24,
    padding: 16,
    gap: 12,
    backgroundColor: GLASS,
    borderWidth: 1,
    borderColor: HAIRLINE,
  },
  previewHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  previewMonth: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: HAIRLINE,
  },
  chipDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: ACCENT },
  chipText: { color: '#FFFFFF', fontSize: 11, fontWeight: '600' },

  weekRow: { flexDirection: 'row', alignItems: 'center' },
  weekday: { flex: 1, textAlign: 'center', color: MUTED, fontSize: 11, fontWeight: '600' },
  dateCell: { flex: 1, alignItems: 'center' },
  dateCircle: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  dateCircleToday: { backgroundColor: ACCENT },
  dateText: { color: '#FFFFFF', fontSize: 13, fontWeight: '500' },
  dateTextToday: { fontWeight: '700' },

  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },

  wordmark: { color: '#FFFFFF', fontSize: 40, fontWeight: '800', letterSpacing: -1 },
  wordmarkAccent: { color: ACCENT },
  subtitle: { color: SECONDARY, fontSize: 14, textAlign: 'center', maxWidth: 300, lineHeight: 20 },

  pillsRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: GLASS,
    borderWidth: 1,
    borderColor: HAIRLINE,
  },
  pillDot: { width: 6, height: 6, borderRadius: 3 },
  pillText: { color: SECONDARY, fontSize: 10, fontWeight: '700', letterSpacing: 0.4 },

  dock: { gap: 12 },
  googleButton: {
    minHeight: 54,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
  },
  googleText: { color: '#000000', fontSize: 16, fontWeight: '600' },
  pressed: { opacity: 0.7 },

  messagePill: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1 },
  errorPill: { backgroundColor: 'rgba(255, 69, 58, 0.12)', borderColor: 'rgba(255, 69, 58, 0.35)' },
  infoPill: { backgroundColor: GLASS, borderColor: HAIRLINE },
  messageText: { fontSize: 13, textAlign: 'center' },
  errorText: { color: '#FF6B61' },
  infoText: { color: SECONDARY },

  webSection: { gap: 8 },
  webLabel: { color: SECONDARY, fontSize: 13, fontWeight: '600', textAlign: 'center' },
  input: {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    color: '#FFFFFF',
    backgroundColor: GLASS,
    borderWidth: 1,
    borderColor: HAIRLINE,
  },
  secondaryButton: {
    minHeight: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: GLASS,
    borderWidth: 1,
    borderColor: HAIRLINE,
  },
  secondaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },

  footer: { color: MUTED, fontSize: 12, textAlign: 'center', paddingTop: 2 },
});
