import * as Notifications from 'expo-notifications';

/**
 * Schedule/cancel a repeating weekly recap notification (round 74). The body is generic
 * (open the app to see the full recap); content lives in-app.
 */
const TAG = 'weekly-recap';

export async function scheduleWeeklyRecap(weekday: number, hour: number): Promise<void> {
  try {
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) {
      const req = await Notifications.requestPermissionsAsync();
      if (!req.granted) return;
    }
    await cancelWeeklyRecap();
    await Notifications.scheduleNotificationAsync({
      identifier: TAG,
      content: { title: '📊 Your week in review', body: 'Open Stats to see your weekly recap.' },
      // expo weekday is 1–7 (Sun–Sat); JS getDay() is 0–6 (Sun–Sat).
      trigger: { weekday: (weekday % 7) + 1, hour, minute: 0, repeats: true } as Notifications.NotificationTriggerInput,
    });
  } catch {
    // notifications unavailable / denied at the OS level — best-effort, no-op
  }
}

export async function cancelWeeklyRecap(): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(TAG);
  } catch {
    // not scheduled — ignore
  }
}
