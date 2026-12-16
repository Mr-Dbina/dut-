import { useEffect, useState } from 'react';
import { Platform, StyleSheet, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Choice } from '@/components/choice';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { completeEmailLinkIfPresent, sendEmailLink, signInWithGoogle } from '@/lib/sign-in';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignInScreen() {
  const theme = useTheme();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const run = async (fn: () => Promise<unknown>, success?: string) => {
    setBusy(true);
    setMessage(null);
    try {
      await fn();
      if (success) setMessage(success);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  // Finish sign-in when this page was opened from the emailed link.
  useEffect(() => {
    completeEmailLinkIfPresent().catch((e) => setMessage(e instanceof Error ? e.message : String(e)));
  }, []);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.inner}>
        <ThemedText type="subtitle">Dute</ThemedText>
        <ThemedText themeColor="textSecondary">Your PRE, DUTY and POST days in one calendar.</ThemedText>

        <Choice label="Continue with Google" onPress={() => run(signInWithGoogle)} disabled={busy} />

        {Platform.OS === 'web' && (
          <>
            <ThemedText type="smallBold" style={styles.section}>
              Or get a sign-in link by email
            </ThemedText>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor={theme.textSecondary}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              accessibilityLabel="Email address"
              style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
            />
            <Choice
              label="Email me a link"
              disabled={busy || !EMAIL_RE.test(email.trim())}
              onPress={() => run(() => sendEmailLink(email.trim()), 'Check your inbox and open the link on this device.')}
            />
          </>
        )}

        {message && <ThemedText type="small">{message}</ThemedText>}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  inner: { flex: 1, width: '100%', maxWidth: 480, justifyContent: 'center', padding: Spacing.four, gap: Spacing.three },
  section: { marginTop: Spacing.three },
  input: { borderRadius: Spacing.two, padding: Spacing.three, fontSize: 16, maxWidth: MaxContentWidth },
});
