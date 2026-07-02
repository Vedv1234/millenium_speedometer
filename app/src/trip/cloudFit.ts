import { RoutePoint } from '../types';
import { simplifyRoute } from './simplify';

/**
 * Firestore caps a document at 1 MB. Cloud trip backup stores the whole trip (route
 * included) in one document, so the route must be trimmed to fit. This pure helper
 * progressively simplifies the polyline (Douglas–Peucker) until the serialized route
 * is under `budgetBytes`, always preserving the first and last points. Kept free of any
 * Firebase import so it is unit-testable under jest.
 */

// Well under Firestore's 1 MB (1,048,576 byte) limit; the rest of the doc is tiny.
export const ROUTE_BYTE_BUDGET = 800_000;

export function fitRouteForFirestore(route: RoutePoint[], budgetBytes = ROUTE_BYTE_BUDGET): RoutePoint[] {
  if (JSON.stringify(route).length <= budgetBytes) return route;
  for (const tol of [5, 10, 20, 40, 80, 160, 320, 640]) {
    const r = simplifyRoute(route, tol);
    if (JSON.stringify(r).length <= budgetBytes) return r;
  }
  // Last resort: uniform downsample of the coarsest simplification (keeps first & last).
  const coarse = simplifyRoute(route, 640);
  const step = Math.max(2, Math.ceil(JSON.stringify(coarse).length / budgetBytes));
  return coarse.filter((_, i) => i % step === 0 || i === coarse.length - 1);
}
