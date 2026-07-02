import { gearDistanceM, gearWearPct, gearServiceDue, gearStatus } from '../src/gear/mileage';
import { sessionRpeLoad, weeklyRpeLoad, averageRpe } from '../src/stats/rpe';
import type { TripSummary } from '../src/storage/trips';
import type { Gear } from '../src/storage/gear';

const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 0, mode: 'run', smoothnessScore: 100, ...over,
});
const gear = (over: Partial<Gear> = {}): Gear => ({ id: 'g', name: 'Shoes', type: 'shoes', lifetimeM: 800000, serviceIntervalM: 0, retired: false, ...over });

describe('gear mileage', () => {
  it('sums distance for trips with that gear', () => {
    const trips = [summary('1', { gearId: 'g', distanceM: 5000 }), summary('2', { gearId: 'g', distanceM: 7000 }), summary('3', { gearId: 'other', distanceM: 9000 })];
    const r = gearDistanceM('g', trips);
    expect(r.distanceM).toBe(12000);
    expect(r.trips).toBe(2);
  });
  it('wear is distance over lifetime', () => {
    expect(gearWearPct(400000, 800000)).toBe(0.5);
    expect(gearWearPct(100, 0)).toBe(0);
  });
  it('service due near the end of an interval', () => {
    const s = gearServiceDue(499000, 500000); // 99.8% through
    expect(s.due).toBe(true);
    expect(s.nextServiceM).toBe(500000);
    expect(gearServiceDue(250000, 500000).due).toBe(false);
    expect(gearServiceDue(1000, 0).due).toBe(false);
  });
  it('gearStatus rolls up mileage + flags', () => {
    const trips = [summary('1', { gearId: 'g', distanceM: 790000 })];
    const s = gearStatus(gear({ serviceIntervalM: 0 }), trips);
    expect(s.distanceM).toBe(790000);
    expect(s.wearPct).toBeGreaterThan(0.9);
  });
});

describe('session-RPE', () => {
  it('load is RPE x minutes', () => {
    expect(sessionRpeLoad(7, 3600000)).toBe(420); // 7 x 60min
    expect(sessionRpeLoad(0, 3600000)).toBe(0);
  });
  it('weekly load sums recent rated sessions', () => {
    const now = new Date('2026-06-15T12:00:00').getTime();
    const trips = [
      summary('a', { startedUtc: '2026-06-14T08:00:00', rpe: 5, durationMs: 3600000 }), // 300
      summary('b', { startedUtc: '2026-06-01T08:00:00', rpe: 8, durationMs: 3600000 }), // old, excluded
    ];
    expect(weeklyRpeLoad(trips, now)).toBe(300);
  });
  it('average RPE ignores unrated', () => {
    const trips = [summary('a', { rpe: 4 }), summary('b', { rpe: 8 }), summary('c')];
    expect(averageRpe(trips)).toBe(6);
    expect(averageRpe([summary('x')])).toBe(0);
  });
});
