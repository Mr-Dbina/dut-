// iOS/Android: local day-before reminders with a Confirm action (expo-notifications).
import * as Notifications from 'expo-notifications';
import { format } from 'date-fns';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { eventAlertFireAt, type DayEvent } from './event-plan.ts';
import { planReminders } from './reminder-plan.ts';
import { confirmDay, loadDays, type DayDoc } from './schedule';

const CATEGORY = 'day-status';
const EVENT_CATEGORY = 'event-alert';
const CHANNEL = 'reminders';
const CONFIRM_ACTION = 'confirm';
const EVENT_PREFIX = 'event-';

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

// Cancels only notifications from one category, so day reminders and event alerts coexist.
async function cancelCategory(category: string): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled.filter((n) => n.content.categoryIdentifier === category).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
}

// Replaces all scheduled reminders with the next ones from `days` (or Firestore). Returns how many were scheduled.
// shortcut: Android 'bestEffort' delivery can arrive a few minutes late in battery saver; use 'alarmClock' if users report it.
export async function rescheduleReminders(uid: string, reminderTime: string, days?: { date: string; day: DayDoc }[]): Promise<number> {
  if (!(await setup())) return 0;
  const plan = planReminders(days ?? (await loadDays(uid)), reminderTime, new Date());
  await cancelCategory(CATEGORY);
  for (const r of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: r.date,
      content: { title: r.title, body: r.body, data: { date: r.date }, categoryIdentifier: CATEGORY },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.fireAt, channelId: CHANNEL },
    });
  }
  return plan.length;
}

// Keeps one event/reminder alert in sync with its saved timing. Runs on save and delete only;
// shortcut: alerts already scheduled survive restarts via the OS, re-sync all events if users report missing ones.
export async function syncEventAlert(event: DayEvent): Promise<void> {
  if (!(await setup())) return;
  const identifier = `${EVENT_PREFIX}${event.id}`;
  await Notifications.cancelScheduledNotificationAsync(identifier).catch(() => {});
  const fireAt = eventAlertFireAt(event);
  if (!fireAt || fireAt <= new Date()) return;
  const when = event.allDay ? 'All day' : format(event.startsAt, 'h:mm a');
  await Notifications.scheduleNotificationAsync({
    identifier,
    content: {
      title: event.title,
      body: `${format(event.startsAt, 'EEE, MMM d')} · ${when}`,
      data: { eventId: event.id },
      categoryIdentifier: EVENT_CATEGORY,
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fireAt, channelId: CHANNEL },
  });
}

export async function cancelEventAlert(eventId: string): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(`${EVENT_PREFIX}${eventId}`).catch(() => {});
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
