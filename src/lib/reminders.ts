import * as Notifications from 'expo-notifications';

import { plannedReminders } from '@/domain/reminders';
import { getWorkspace } from '@/storage/store';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

let running: Promise<unknown> = Promise.resolve();

/** Replace all pending local notifications with the current plan. Serialized; safe to call often. */
export function syncReminders(): Promise<'ok' | 'off' | 'denied'> {
  const job = running.catch(() => undefined).then(async () => {
    const w = getWorkspace();
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!w.mobilePrefs.browserReminders) return 'off' as const;
    const perm = await Notifications.getPermissionsAsync();
    const granted = perm.granted || (perm.canAskAgain && (await Notifications.requestPermissionsAsync()).granted);
    if (!granted) return 'denied' as const;
    for (const r of plannedReminders(w)) {
      await Notifications.scheduleNotificationAsync({
        identifier: r.key,
        content: { title: r.title, body: r.body },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at },
      });
    }
    return 'ok' as const;
  });
  running = job;
  return job;
}
