import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';

import { SkeletonLoader } from '@/components/skeleton-loader';
import { rescheduleReminders, useReminderConfirm } from '@/lib/reminders';
import { SessionProvider, useSession } from '@/lib/session';

// Keep the pure-black native splash up until the in-app skeleton paints its first frame.
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <SessionProvider>
        <Shell />
      </SessionProvider>
    </ThemeProvider>
  );
}

// Shows the black skeleton while auth / Firestore hydrate, then fades into the app.
function Shell() {
  const { loading } = useSession();
  const [skeletonDone, setSkeletonDone] = useState(false);
  return (
    <>
      {!loading && <Routes />}
      {!skeletonDone && (
        <SkeletonLoader loading={loading} onDone={() => setSkeletonDone(true)} />
      )}
    </>
  );
}

// Signed out → sign-in. Signed in without profile → onboarding. Otherwise → home.
// Order matters: the first allowed screen is where a blocked route lands.
function Routes() {
  const { user, profile, loading, refreshDays } = useSession();

  // Reschedule the 23:55 reminders on app open and after every rotation save (profile changes).
  useEffect(() => {
    if (!user || !profile) return;
    rescheduleReminders(user.uid, profile.reminderTime).catch((e) => console.warn('Reminders not scheduled', e));
  }, [user, profile]);
  useReminderConfirm(user?.uid, refreshDays);

  if (loading) return null;
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!user}>
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
      <Stack.Protected guard={!!user && !!profile}>
        <Stack.Screen name="index" />
      </Stack.Protected>
      <Stack.Protected guard={!!user}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
    </Stack>
  );
}
