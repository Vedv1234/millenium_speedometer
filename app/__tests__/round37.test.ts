import { routeSignature, signatureMatch, tripMatchesRoute, findRouteAttempts } from '../src/routes/signature';
import { attemptLeaderboard, routePR, isRoutePR } from '../src/routes/leaderboard';
import type { TripSummary } from '../src/storage/trips';

const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 0, mode: 'run', smoothnessScore: 100,
  startLat: 0, startLon: 0, endLat: 0.05, endLon: 0, ...over,
});
const opts = { radiusM: 150, distTolFrac: 0.15 };

describe('route signature & matching', () => {
  it('builds a signature from endpoints', () => {
    expect(routeSignature(summary('a'))).toMatchObject({ startLat: 0, endLat: 0.05, distanceM: 10000 });
    expect(routeSignature(summary('x', { startLat: undefined }))).toBeNull();
  });
  it('matches same route within tolerance, rejects different endpoints/mode/distance', () => {
    const a = routeSignature(summary('a'))!;
    const near = routeSignature(summary('b', { distanceM: 10500 }))!; // ~5% longer
    expect(signatureMatch(a, near, opts)).toBe(true);
    const farEnd = routeSignature(summary('c', { endLat: 0.1 }))!; // end ~5km away
    expect(signatureMatch(a, farEnd, opts)).toBe(false);
    const diffMode = routeSignature(summary('d', { mode: 'bike' }))!;
    expect(signatureMatch(a, diffMode, opts)).toBe(false);
    const farDist = routeSignature(summary('e', { distanceM: 20000 }))!;
    expect(signatureMatch(a, farDist, opts)).toBe(false);
  });
  it('finds attempts of a route among trips', () => {
    const route = routeSignature(summary('route'))!;
    const trips = [summary('1'), summary('2', { distanceM: 10300 }), summary('3', { endLat: 0.2 })];
    const attempts = findRouteAttempts(trips, route, opts);
    expect(attempts.map((t) => t.id).sort()).toEqual(['1', '2']);
    expect(tripMatchesRoute(summary('3', { endLat: 0.2 }), route, opts)).toBe(false);
  });
});

describe('leaderboard', () => {
  const attempts = [
    summary('slow', { durationMs: 2000000 }),
    summary('fast', { durationMs: 1500000 }),
    summary('mid', { durationMs: 1800000 }),
  ];
  it('ranks fastest first with gaps', () => {
    const board = attemptLeaderboard(attempts);
    expect(board[0].id).toBe('fast');
    expect(board[0].gapMs).toBe(0);
    expect(board[2].id).toBe('slow');
    expect(board[2].gapMs).toBe(500000);
  });
  it('identifies the route PR', () => {
    expect(routePR(attempts)!.id).toBe('fast');
    expect(isRoutePR(summary('fast', { durationMs: 1500000 }), attempts)).toBe(true);
    expect(isRoutePR(summary('slow', { durationMs: 2000000 }), attempts)).toBe(false);
    expect(isRoutePR(summary('only', { durationMs: 100 }), [summary('only', { durationMs: 100 })])).toBe(false); // needs >1
  });
});
