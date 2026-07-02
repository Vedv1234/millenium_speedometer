import { solarElevationDeg, isDaytime } from '../utils/solar';

/**
 * Sunrise/sunset and daylight planning (features 1–7). Pure + testable.
 * Finds the day's horizon crossings by sampling the elevation from the existing solar
 * model minute-by-minute over the local day (accuracy ~1 min — fine for planning).
 */
const HORIZON = -0.833;

export interface SunTimes {
  sunriseMs: number | null;
  sunsetMs: number | null;
}

export function sunTimes(lat: number, lon: number, now = Date.now()): SunTimes {
  const ref = new Date(now);
  const start = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate(), 0, 0, 0, 0).getTime();
  let sunriseMs: number | null = null;
  let sunsetMs: number | null = null;
  let prev = solarElevationDeg(lat, lon, new Date(start));
  for (let i = 1; i <= 1440; i++) {
    const t = start + i * 60000;
    const e = solarElevationDeg(lat, lon, new Date(t));
    if (sunriseMs === null && prev <= HORIZON && e > HORIZON) sunriseMs = t;
    if (prev > HORIZON && e <= HORIZON) sunsetMs = t;
    prev = e;
  }
  return { sunriseMs, sunsetMs };
}

export function isDaylight(lat: number, lon: number, now = Date.now()): boolean {
  return isDaytime(lat, lon, new Date(now));
}

/** Minutes of daylight remaining until sunset (0 if already dark / no sunset today). */
export function daylightRemainingMin(lat: number, lon: number, now = Date.now()): number {
  const { sunsetMs } = sunTimes(lat, lon, now);
  if (sunsetMs == null || !isDaylight(lat, lon, now)) return 0;
  return Math.max(0, Math.round((sunsetMs - now) / 60000));
}

/** Total daylight length in minutes (0 if no crossings, e.g. polar). */
export function daylightLengthMin(t: SunTimes): number {
  if (t.sunriseMs == null || t.sunsetMs == null) return 0;
  return Math.round((t.sunsetMs - t.sunriseMs) / 60000);
}

export interface GoldenHours {
  morning: { startMs: number; endMs: number } | null;
  evening: { startMs: number; endMs: number } | null;
}

/** Golden-hour windows: ~1h after sunrise and ~1h before sunset. */
export function goldenHourWindows(t: SunTimes): GoldenHours {
  return {
    morning: t.sunriseMs != null ? { startMs: t.sunriseMs, endMs: t.sunriseMs + 3600000 } : null,
    evening: t.sunsetMs != null ? { startMs: t.sunsetMs - 3600000, endMs: t.sunsetMs } : null,
  };
}

/** Can a session of `durationMin` finish before sunset? */
export function enoughDaylightFor(lat: number, lon: number, durationMin: number, now = Date.now()): boolean {
  return daylightRemainingMin(lat, lon, now) >= durationMin;
}

export function formatHm(min: number): string {
  const h = Math.floor(min / 60), m = min % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
