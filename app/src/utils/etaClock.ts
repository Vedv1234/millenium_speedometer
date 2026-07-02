/**
 * Arrival clock time from an ETA in seconds (feature 11): "arr 14:32". Pure + testable.
 */
export function etaClock(seconds: number | null, now = Date.now()): string {
  if (seconds == null) return '—';
  const arrival = new Date(now + seconds * 1000);
  const hh = arrival.getHours().toString().padStart(2, '0');
  const mm = arrival.getMinutes().toString().padStart(2, '0');
  return `${hh}:${mm}`;
}
