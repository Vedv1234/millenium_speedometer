import { semanticColors } from '../src/a11y/semantic';
import { safeZoneColors } from '../src/a11y/palettes';
import { selectTripsToPrune } from '../src/storage/retention';
import { vehicleServiceStatus } from '../src/gear/mileage';
import { prHistoryCsv } from '../src/records/export';

describe('colour-blind semantic colours', () => {
  it('uses the standard palette for none and a safe one otherwise', () => {
    const none = semanticColors('none');
    expect(none.success).toBe(safeZoneColors('none').ok);
    expect(none.danger).toBe(safeZoneColors('none').red);
    const deut = semanticColors('deuteranopia');
    // green→red axis replaced by blue→magenta etc., so success/danger differ from the default greens/reds
    expect(deut.success).not.toBe(none.success);
    expect(deut.danger).not.toBe(none.danger);
    expect(deut.success).toBe(safeZoneColors('deuteranopia').ok);
  });
});

describe('trip retention policy', () => {
  const mk = (id: string, daysAgo: number, favorite = false) => ({
    id,
    startedUtc: new Date(Date.now() - daysAgo * 86400000).toISOString(),
    favorite,
  });
  it('prunes by age, keeping favourites', () => {
    const items = [mk('new', 1), mk('old', 100), mk('oldfav', 200, true)];
    const ids = selectTripsToPrune(items, 30, 0);
    expect(ids).toContain('old');
    expect(ids).not.toContain('new');
    expect(ids).not.toContain('oldfav'); // favourite kept
  });
  it('prunes by count, keeping the newest', () => {
    const items = [mk('a', 1), mk('b', 2), mk('c', 3), mk('d', 4)];
    const ids = selectTripsToPrune(items, 0, 2); // keep 2 newest (a,b)
    expect(ids.sort()).toEqual(['c', 'd']);
  });
  it('disabled rules prune nothing', () => {
    expect(selectTripsToPrune([mk('a', 999)], 0, 0)).toEqual([]);
  });
});

describe('PR-history CSV export (now surfaced in Stats)', () => {
  it('emits a header + one chronological row per PR event', () => {
    const history = [
      { key: 'topSpeed', value: 30, date: '2026-02-01T00:00:00.000Z', tripId: 'b' },
      { key: 'topSpeed', value: 25, date: '2026-01-01T00:00:00.000Z', tripId: 'a' },
    ];
    const csv = prHistoryCsv(history, 'kmh');
    const lines = csv.split('\n');
    expect(lines[0]).toBe('record,value,date,tripId');
    expect(lines).toHaveLength(3);
    // sorted ascending by date → trip 'a' (Jan) before 'b' (Feb)
    expect(lines[1]).toContain('a');
    expect(lines[2]).toContain('b');
  });
});

describe('vehicle service status', () => {
  it('tracks distance since service and flags due', () => {
    // odometer 12000 km, last service at 2000 km, interval 10000 km → 10000 since → due
    const due = vehicleServiceStatus(12_000_000, 2_000_000, 10000);
    expect(due.due).toBe(true);
    expect(due.sinceServiceM).toBe(10_000_000);
    expect(due.remainingM).toBe(0);
    // 5000 km since on a 10000 km interval → halfway, not due
    const mid = vehicleServiceStatus(7_000_000, 2_000_000, 10000);
    expect(mid.due).toBe(false);
    expect(mid.progress).toBeCloseTo(0.5, 6);
    expect(mid.remainingM).toBe(5_000_000);
    // interval 0 disables
    expect(vehicleServiceStatus(9_999_999, 0, 0).due).toBe(false);
  });
});
