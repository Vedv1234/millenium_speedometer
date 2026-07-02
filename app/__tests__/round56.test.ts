import { selectionStats, selectionModes, mergeTag, applyTagToSummaries, setModeOnSummaries, setFavoriteOnSummaries } from '../src/bulk/ops';
import type { TripSummary } from '../src/storage/trips';

const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 600000, distanceM: 5000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 50, mode: 'run', smoothnessScore: 100, ...over,
});

const trips = [summary('a', { distanceM: 5000, mode: 'run' }), summary('b', { distanceM: 7000, mode: 'bike' }), summary('c', { distanceM: 9000, mode: 'run' })];

describe('selection analytics', () => {
  it('sums the selected subset', () => {
    const s = selectionStats(trips, ['a', 'b']);
    expect(s.count).toBe(2);
    expect(s.distanceM).toBe(12000);
    expect(s.durationMs).toBe(1200000);
  });
  it('lists distinct modes in the selection', () => {
    expect(selectionModes(trips, ['a', 'c']).sort()).toEqual(['run']);
    expect(selectionModes(trips, ['a', 'b']).sort()).toEqual(['bike', 'run']);
  });
});

describe('tag merging', () => {
  it('adds a tag once, trims, ignores empties', () => {
    expect(mergeTag(['x'], 'commute')).toEqual(['x', 'commute']);
    expect(mergeTag(['commute'], 'commute')).toEqual(['commute']);
    expect(mergeTag(undefined, '  hill ')).toEqual(['hill']);
    expect(mergeTag(['x'], '   ')).toEqual(['x']);
  });
});

describe('bulk transforms (pure, immutable)', () => {
  it('applies a tag only to selected trips', () => {
    const out = applyTagToSummaries(trips, ['a'], 'race');
    expect(out.find((t) => t.id === 'a')!.tags).toEqual(['race']);
    expect(out.find((t) => t.id === 'b')!.tags).toBeUndefined();
    expect(trips.find((t) => t.id === 'a')!.tags).toBeUndefined(); // original untouched
  });
  it('sets mode and favorite on selected trips', () => {
    const m = setModeOnSummaries(trips, ['a', 'c'], 'walk');
    expect(m.filter((t) => t.mode === 'walk').map((t) => t.id).sort()).toEqual(['a', 'c']);
    const f = setFavoriteOnSummaries(trips, ['b'], true);
    expect(f.find((t) => t.id === 'b')!.favorite).toBe(true);
    expect(f.find((t) => t.id === 'a')!.favorite).toBeUndefined();
  });
});
