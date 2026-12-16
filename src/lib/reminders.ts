// iOS/Android: local day-before reminders with a Confirm action (expo-notifications).
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { planReminders } from './reminder-plan.ts';
import { confirmDay, loadDays } from './schedule';

const CATEGORY = 'day-status';
const CHANNEL = 'reminders';
const CONFIRM_ACTION = 'confirm';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function setup(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Day-before reminders',
      // eslint-disable-next-line import/namespace -- exported at runtime via `export *` in build/index.js; the plugin misreads the commented enum
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  await Notifications.setNotificationCategoryAsync(CATEGORY, [
    { identifier: CONFIRM_ACTION, buttonTitle: 'Confirm', options: { opensAppToForeground: true } },
  ]);
  const current = await Notifications.getPermissionsAsync();
  return current.granted || (await Notifications.requestPermissionsAsync()).granted;
}

// Replaces all scheduled reminders with the next ones from Firestore. Returns how many were scheduled.
// shortcut: Android 'bestEffort' delivery can arrive a few minutes late in battery saver; use 'alarmClock' if users report it.
export async function rescheduleReminders(uid: string, reminderTime: string): Promise<number> {
  if (!(await setup())) return 0;
  const plan = planReminders(await loadDays(uid), reminderTime, new Date());
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const r of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: r.date,
      content: { title: r.title, body: r.body, data: { date: r.date }, categoryIdentifier: CATEGORY },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.fireAt, channelId: CHANNEL },
    });
  }
  return plan.length;
}

// Tapping the reminder or its Confirm button marks that day confirmed.
export function useReminderConfirm(uid: string | undefined, onConfirmed: () => void) {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!uid || !response) return;
    const { actionIdentifier, notification } = response;
    const date = notification.request.content.data?.date;
    const isOurs = notification.request.content.categoryIdentifier === CATEGORY;
    const tapped = actionIdentifier === CONFIRM_ACTION || actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER;
    if (!isOurs || !tapped || typeof date !== 'string') return;
    confirmDay(uid, date)
      .then(() => Notifications.clearLastNotificationResponseAsync())
      .then(onConfirmed)
      .catch((e) => console.warn('Confirm failed', e));
  }, [uid, response, onConfirmed]);
}
