import { fitRouteForFirestore } from '../src/trip/cloudFit';
import type { RoutePoint } from '../src/types';

// Build a wiggly route so Douglas–Peucker can't collapse it to a straight line trivially.
function longRoute(n: number): RoutePoint[] {
  const r: RoutePoint[] = [];
  for (let i = 0; i < n; i++) {
    r.push({
      t: i * 1000,
      lat: 37.0 + i * 1e-5 + (i % 2 ? 3e-5 : -3e-5),
      lon: -122.0 + i * 1e-5 + (i % 3 ? 2e-5 : -2e-5),
      speedMps: 10 + (i % 7),
      alt: 100 + (i % 11),
    });
  }
  return r;
}

describe('fitRouteForFirestore', () => {
  it('returns the route unchanged when already under budget', () => {
    const route = longRoute(50);
    const out = fitRouteForFirestore(route, 800_000);
    expect(out).toBe(route);
  });

  it('shrinks a large route to fit the byte budget', () => {
    const route = longRoute(30_000); // ~2 MB serialized, over Firestore's 1 MB limit
    expect(JSON.stringify(route).length).toBeGreaterThan(800_000);
    const out = fitRouteForFirestore(route, 800_000);
    expect(JSON.stringify(out).length).toBeLessThanOrEqual(800_000);
    // Endpoints are preserved so the track still starts/ends in the right place.
    expect(out[0]).toEqual(route[0]);
    expect(out[out.length - 1]).toEqual(route[route.length - 1]);
    expect(out.length).toBeLessThan(route.length);
  });
});
