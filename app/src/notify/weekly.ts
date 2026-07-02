import type { TripSummary } from '../storage/trips';
import { weeklyRecap } from '../stats/recap';

/**
 * Weekly-recap scheduling helpers + body text (features 1–4). Pure + testable.
 */
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function weekdayName(idx: number): string {
  return WEEKDAYS[((idx % 7) + 7) % 7];
}

/** Days from now until the next given weekday (0 = today). */
export function daysUntilWeekday(weekday: number, now = Date.now()): number {
  return ((weekday - new Date(now).getDay()) % 7 + 7) % 7;
}

/** Timestamp of the next weekday+hour occurrence (today if still ahead). */
export function nextWeeklyTime(weekday: number, hour: number, now = Date.now()): number {
  const ref = new Date(now);
  let addDays = daysUntilWeekday(weekday, now);
  const candidate = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() + addDays, hour, 0, 0, 0);
  if (candidate.getTime() <= now) { addDays += 7; candidate.setDate(candidate.getDate() + 7); }
  return candidate.getTime();
}

/** A one-line recap body for the last 7 days. */
export function weeklyRecapText(trips: TripSummary[], units: 'kmh' | 'mph' = 'kmh', now = Date.now()): string {
  const r = weeklyRecap(trips, now);
  if (r.trips === 0) return 'No trips this week — a fresh start awaits!';
  const dist = units === 'kmh' ? r.distanceM / 1000 : r.distanceM / 1609.344;
  const unit = units === 'kmh' ? 'km' : 'mi';
  const trend = r.vsPriorWeekPct >= 0 ? `+${r.vsPriorWeekPct}%` : `${r.vsPriorWeekPct}%`;
  return `${r.trips} trips · ${dist.toFixed(0)} ${unit} · ${Math.round(r.movingMs / 60000)} min (${trend} vs last week).`;
}
