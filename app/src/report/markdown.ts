import { Trip } from '../types';
import type { TripSummary } from '../storage/trips';
import { metresToDisplay, mpsToDisplay } from '../trip/geo';

/**
 * Pure markdown report builders (features 1–3, 7). No native deps so they're testable.
 */
type Units = 'kmh' | 'mph';
const spdUnit = (u: Units) => (u === 'kmh' ? 'km/h' : 'mph');
function dur(ms: number): string {
  const s = Math.round(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m ${s % 60}s`;
}

/** Comprehensive single-trip report. */
export function tripReportMarkdown(trip: Trip, units: Units): string {
  const d = metresToDisplay(trip.distanceM, units);
  const lines: string[] = [];
  lines.push(`# ${trip.name || `Trip ${new Date(trip.startedUtc).toLocaleDateString()}`}`);
  lines.push(`*${new Date(trip.startedUtc).toLocaleString()} · ${trip.mode}*`, '');
  lines.push('| Metric | Value |', '| --- | --- |');
  lines.push(`| Distance | ${d.value.toFixed(2)} ${d.unit} |`);
  lines.push(`| Duration | ${dur(trip.durationMs)} |`);
  lines.push(`| Avg speed | ${mpsToDisplay(trip.avgSpeedMps, units).toFixed(1)} ${spdUnit(units)} |`);
  lines.push(`| Max speed | ${mpsToDisplay(trip.maxSpeedMps, units).toFixed(1)} ${spdUnit(units)} |`);
  lines.push(`| Elevation gain | ${Math.round(trip.elevationGainM)} m |`);
  lines.push(`| Smoothness | ${trip.smoothnessScore}/100 |`);
  if (trip.weather) lines.push(`| Weather | ${trip.weather} |`);
  if (trip.surface) lines.push(`| Surface | ${trip.surface} |`);
  if (trip.feeling) lines.push(`| Feeling | ${'★'.repeat(trip.feeling)} |`);
  if (trip.rpe) lines.push(`| RPE | ${trip.rpe}/10 |`);
  if (trip.note) lines.push('', `> ${trip.note}`);
  if (trip.waypoints?.length) {
    lines.push('', '## Waypoints');
    for (const w of trip.waypoints) lines.push(`- ${w.kind}${w.note ? ` — ${w.note}` : ''}`);
  }
  return lines.join('\n');
}

interface Totals { trips: number; distanceM: number; durationMs: number; elevationGainM: number; topSpeedMps: number; }
function totalsOf(trips: TripSummary[]): Totals {
  return trips.reduce(
    (a, t) => ({
      trips: a.trips + 1,
      distanceM: a.distanceM + t.distanceM,
      durationMs: a.durationMs + t.durationMs,
      elevationGainM: a.elevationGainM + t.elevationGainM,
      topSpeedMps: Math.max(a.topSpeedMps, t.maxSpeedMps),
    }),
    { trips: 0, distanceM: 0, durationMs: 0, elevationGainM: 0, topSpeedMps: 0 }
  );
}

function totalsTable(t: Totals, units: Units): string[] {
  const d = metresToDisplay(t.distanceM, units);
  return [
    '| Metric | Value |', '| --- | --- |',
    `| Trips | ${t.trips} |`,
    `| Distance | ${d.value.toFixed(1)} ${d.unit} |`,
    `| Moving time | ${dur(t.durationMs)} |`,
    `| Elevation gain | ${Math.round(t.elevationGainM)} m |`,
    `| Top speed | ${mpsToDisplay(t.topSpeedMps, units).toFixed(0)} ${spdUnit(units)} |`,
  ];
}

/** Lifetime / career report with a per-mode breakdown. */
export function lifetimeReportMarkdown(trips: TripSummary[], units: Units): string {
  const lines = ['# Lifetime report', `*${trips.length} trips · generated ${new Date().toLocaleDateString()}*`, '', ...totalsTable(totalsOf(trips), units)];
  const modes = [...new Set(trips.map((t) => t.mode))];
  if (modes.length > 1) {
    lines.push('', '## By mode');
    for (const m of modes) {
      const t = totalsOf(trips.filter((x) => x.mode === m));
      const d = metresToDisplay(t.distanceM, units);
      lines.push(`- **${m}**: ${t.trips} trips, ${d.value.toFixed(1)} ${d.unit}, ${dur(t.durationMs)}`);
    }
  }
  return lines.join('\n');
}

/** Report for trips within [fromMs, toMs]. */
export function periodReportMarkdown(trips: TripSummary[], label: string, fromMs: number, toMs: number, units: Units): string {
  const inRange = trips.filter((t) => { const ms = new Date(t.startedUtc).getTime(); return !isNaN(ms) && ms >= fromMs && ms <= toMs; });
  return [`# ${label} report`, `*${new Date(fromMs).toLocaleDateString()} – ${new Date(toMs).toLocaleDateString()}*`, '', ...totalsTable(totalsOf(inRange), units)].join('\n');
}
