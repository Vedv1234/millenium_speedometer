import type { TripSummary } from '../storage/trips';

/**
 * Pure iCalendar (.ics) builder (feature 1). No native deps so it's unit-testable;
 * the share wrapper lives in ics.ts.
 */
function icsDate(ms: number): string {
  // UTC basic format: 20260610T080000Z
  return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

function esc(s: string): string {
  return s.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
}

export function tripsToIcs(trips: TripSummary[], units: 'kmh' | 'mph' = 'kmh'): string {
  const unit = units === 'kmh' ? 'km' : 'mi';
  const toDist = (m: number) => (units === 'kmh' ? m / 1000 : m / 1609.344);
  const lines: string[] = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Millenium Speedometer//EN'];
  for (const t of trips) {
    const start = new Date(t.startedUtc).getTime();
    if (isNaN(start)) continue;
    const end = start + t.durationMs;
    const title = t.name || `${t.mode} trip`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${t.id}@millenium-speedometer`,
      `DTSTART:${icsDate(start)}`,
      `DTEND:${icsDate(end)}`,
      `SUMMARY:${esc(title)} — ${toDist(t.distanceM).toFixed(1)} ${unit}`,
      `DESCRIPTION:${esc(`${toDist(t.distanceM).toFixed(2)} ${unit}, ${Math.round(t.durationMs / 60000)} min, ${Math.round(t.elevationGainM)} m climb`)}`,
      'END:VEVENT'
    );
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
