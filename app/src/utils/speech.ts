import * as Speech from 'expo-speech';

/**
 * Spoken speed read-outs and over-limit warnings (feature 2, round 3). Eyes-on-road
 * audio feedback. All best-effort and rate-limited so it never becomes chatter.
 */
let lastAnnounceMs = 0;
let lastAlertMs = 0;

/** Announce the current speed, throttled to `intervalSec`. */
export function announceSpeed(now: number, displaySpeed: number, unit: 'kmh' | 'mph', intervalSec: number): void {
  if (intervalSec <= 0) return;
  if (now - lastAnnounceMs < intervalSec * 1000) return;
  lastAnnounceMs = now;
  const u = unit === 'kmh' ? 'kilometers per hour' : 'miles per hour';
  speak(`${Math.round(displaySpeed)} ${u}`);
}

/** Speak an over-limit warning, throttled so it repeats at most every 8s. */
export function announceOverLimit(now: number, displaySpeed: number, unit: 'kmh' | 'mph'): void {
  if (now - lastAlertMs < 8000) return;
  lastAlertMs = now;
  const u = unit === 'kmh' ? 'kilometers per hour' : 'miles per hour';
  speak(`Over the limit. ${Math.round(displaySpeed)} ${u}.`);
}

export function speak(text: string): void {
  try {
    Speech.stop();
    Speech.speak(text, { rate: 1.0, pitch: 1.0 });
  } catch {
    // TTS unavailable -> silently ignore
  }
}
