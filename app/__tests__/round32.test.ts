import { instantGradePct, gradeLabel, climbRateMPerHour } from '../src/live/grade';
import { relativeBearingDeg, compass16, turnHint } from '../src/live/bearing';
import { lastDistanceOfMode, vsLastOfMode } from '../src/stats/sessionCompare';
import { tileVisible, toggleTile } from '../src/stats/tilePrefs';
import type { TripSummary } from '../src/storage/trips';

const fp = (t: number, lat: number, lon: number, alt: number | null) => ({ t, lat, lon, alt });
const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 0, mode: 'run', smoothnessScore: 100, ...over,
});

describe('live grade', () => {
  it('computes positive grade on a climb and labels it', () => {
    // ~111m east, +11m up → ~10%
    const g = instantGradePct([fp(0, 0, 0, 100), fp(10000, 0, 0.001, 111)]);
    expect(g).toBeGreaterThan(5);
    expect(gradeLabel(g)).toMatch(/climb/);
    expect(gradeLabel(0)).toBe('flat');
  });
  it('VAM is metres ascended per hour', () => {
    const vam = climbRateMPerHour([fp(0, 0, 0, 0), fp(360000, 0, 0.001, 100)]); // +100m in 6min → 1000 m/h
    expect(vam).toBe(1000);
  });
});

describe('bearing helpers', () => {
  it('relative bearing is signed and wraps', () => {
    expect(relativeBearingDeg(0, 90)).toBe(90);
    expect(relativeBearingDeg(90, 0)).toBe(-90);
    expect(relativeBearingDeg(350, 10)).toBe(20);
  });
  it('compass16 and turn hints', () => {
    expect(compass16(0)).toBe('N');
    expect(compass16(90)).toBe('E');
    expect(turnHint(0)).toMatch(/straight/);
    expect(turnHint(45)).toMatch(/right/);
    expect(turnHint(-45)).toMatch(/left/);
  });
});

describe('session compare', () => {
  it('finds last trip distance of a mode and compares', () => {
    const trips = [
      summary('a', { mode: 'run', startedUtc: '2026-06-10T08:00:00', distanceM: 5000 }),
      summary('b', { mode: 'run', startedUtc: '2026-06-12T08:00:00', distanceM: 8000 }),
      summary('c', { mode: 'bike', startedUtc: '2026-06-13T08:00:00', distanceM: 20000 }),
    ];
    expect(lastDistanceOfMode(trips, 'run')).toBe(8000);
    expect(vsLastOfMode(4000, 8000).pct).toBe(50);
    expect(vsLastOfMode(9000, 8000).message).toMatch(/past your last/);
    expect(vsLastOfMode(1000, 0).message).toMatch(/first/);
  });
});

describe('tile prefs', () => {
  it('toggles tile visibility', () => {
    expect(tileVisible('grade', [])).toBe(true);
    const hidden = toggleTile([], 'grade');
    expect(hidden).toEqual(['grade']);
    expect(tileVisible('grade', hidden)).toBe(false);
    expect(toggleTile(hidden, 'grade')).toEqual([]);
  });
});
