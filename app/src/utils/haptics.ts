import * as Haptics from 'expo-haptics';

/**
 * Thin wrapper so over-speed alerts (feature 4) can buzz without sprinkling try/catch
 * everywhere — haptics are best-effort and must never crash the speedometer.
 */
let lastBuzz = 0;
const MIN_GAP_MS = 4000; // don't buzz continuously while speeding

export function overspeedBuzz(now: number): void {
  if (now - lastBuzz < MIN_GAP_MS) return;
  lastBuzz = now;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
}

export function tap(): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}
