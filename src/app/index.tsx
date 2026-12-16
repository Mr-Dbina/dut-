// Temporary home: upcoming days as a list. Replaced by the month calendar (video reference) in the next phase.
import { format, parseISO } from 'date-fns';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Choice } from '@/components/choice';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { dayHours, MODIFIER_LABELS, STATUS_COLORS, STATUS_LABELS } from '@/constants/status';
import { Spacing } from '@/constants/theme';
import { DEPARTMENTS } from '@/lib/departments';
import { auth, signOut } from '@/lib/firebase';
import { loadDays, type DayDoc } from '@/lib/schedule';
import { useSession } from '@/lib/session';

export default function HomeScreen() {
  const { user, profile, daysVersion } = useSession();
  const [days, setDays] = useState<{ date: string; day: DayDoc }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const today = format(new Date(), 'yyyy-MM-dd');

  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      loadDays(user.uid)
        .then((all) => setDays(all.filter((d) => d.date >= today)))
        .catch((e) => setError(e instanceof Error ? e.message : String(e)));
      // daysVersion is a refresh trigger: reload after a day is confirmed from a notification.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user, today, daysVersion]),
  );

  const dept = DEPARTMENTS.find((d) => d.code === profile?.departmentCode);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <ThemedText type="subtitle">Upcoming</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {profile?.position} · {dept?.name} · until {profile?.rotationEnd}
          </ThemedText>
          <View style={styles.actions}>
            <Choice label="Edit rotation" onPress={() => router.push('/onboarding')} />
            <Choice label="Sign out" onPress={() => signOut(auth)} />
          </View>
        </View>
        {error && <ThemedText type="small">{error}</ThemedText>}
        <FlatList
          data={days}
          keyExtractor={(d) => d.date}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<ThemedText themeColor="textSecondary">No scheduled days.</ThemedText>}
          renderItem={({ item }) => (
            <View style={styles.item}>
              <View style={[styles.dot, { backgroundColor: STATUS_COLORS[item.day.status] }]} />
              <ThemedText style={styles.date}>{format(parseISO(item.date), 'EEE, MMM d')}</ThemedText>
              <ThemedText type="smallBold">{STATUS_LABELS[item.day.status]}</ThemedText>
              {item.day.modifier && (
                <ThemedText type="small" themeColor="textSecondary">
                  {MODIFIER_LABELS[item.day.modifier]}
                </ThemedText>
              )}
              <ThemedText type="small" themeColor="textSecondary">
                {dayHours(item.day)}
              </ThemedText>
              {item.day.confirmed && <ThemedText type="small" accessibilityLabel="Confirmed">✓</ThemedText>}
            </View>
          )}
        />
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safe: { flex: 1, width: '100%', maxWidth: 640 },
  header: { padding: Spacing.four, gap: Spacing.two },
  actions: { flexDirection: 'row', gap: Spacing.two },
  list: { paddingHorizontal: Spacing.four, paddingBottom: Spacing.four, gap: Spacing.two },
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  dot: { width: 12, height: 12, borderRadius: 6 },
  date: { width: 120 },
});
