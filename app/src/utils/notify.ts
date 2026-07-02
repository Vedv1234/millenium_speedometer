import * as Notifications from 'expo-notifications';

/**
 * Local notifications for goal completion (feature 15). Best-effort: requests permission
 * lazily and fires a one-shot local notification. Spark-plan friendly (no push server).
 */
let permissionAsked = false;
let firedToday = '';

async function ensurePermission(): Promise<boolean> {
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (permissionAsked) return false;
    permissionAsked = true;
    const req = await Notifications.requestPermissionsAsync();
    return req.granted;
  } catch {
    return false;
  }
}

/** Fire the "daily goal reached" notification at most once per local day. */
export async function notifyGoalReached(distanceLabel: string): Promise<void> {
  const dayKey = new Date().toDateString();
  if (firedToday === dayKey) return;
  try {
    if (!(await ensurePermission())) return;
    firedToday = dayKey;
    await Notifications.scheduleNotificationAsync({
      content: { title: '🎯 Daily goal reached!', body: `You've covered ${distanceLabel} today. Nice work.` },
      trigger: null, // immediate
    });
  } catch {
    // notifications unavailable — best-effort, no-op
  }
}
