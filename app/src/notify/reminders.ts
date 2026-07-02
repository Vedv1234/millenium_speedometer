import * as Notifications from 'expo-notifications';

/**
 * Schedule/cancel a repeating daily "get moving" reminder (feature 9). Thin wrapper
 * over expo-notifications; the timing logic is in schedule.ts.
 */
const TAG = 'daily-reminder';

export async function scheduleDailyReminder(hour: number, minute = 0): Promise<void> {
  try {
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) {
      const req = await Notifications.requestPermissionsAsync();
      if (!req.granted) return;
    }
    await cancelDailyReminder();
    await Notifications.scheduleNotificationAsync({
      identifier: TAG,
      content: { title: '🏃 Time to move', body: 'A short session keeps your streak and goals on track.' },
      trigger: { hour, minute, repeats: true } as Notifications.NotificationTriggerInput,
    });
  } catch {
    // notifications unavailable / denied at the OS level — best-effort, no-op
  }
}

export async function cancelDailyReminder(): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(TAG);
  } catch {
    // not scheduled — ignore
  }
}
