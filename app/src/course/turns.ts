import { RoutePoint } from '../types';
import { haversineM, bearingDeg } from '../trip/geo';

/**
 * Turn-by-turn detection from a course route (features 1–6). Pure + testable.
 */
export type TurnDirection = 'left' | 'right' | 'straight' | 'u-turn';
export interface Turn {
  distanceM: number; // cumulative distance along the course to the turn
  deltaDeg: number; // signed heading change (+ = right)
  direction: TurnDirection;
}

/** Normalize an angle difference to (−180, 180]. */
export function normalizeAngle(deg: number): number {
  return ((deg + 540) % 360) - 180;
}

export function turnDirection(deltaDeg: number): TurnDirection {
  const a = Math.abs(deltaDeg);
  if (a < 20) return 'straight';
  if (a > 150) return 'u-turn';
  return deltaDeg > 0 ? 'right' : 'left';
}

export function turnArrow(direction: TurnDirection): string {
  return direction === 'left' ? '↰' : direction === 'right' ? '↱' : direction === 'u-turn' ? '⤺' : '↑';
}

/** Decimate the route to nodes spaced ≥ spacingM, returning [point, cumulativeM]. */
function nodes(route: RoutePoint[], spacingM: number): { p: RoutePoint; cum: number }[] {
  if (route.length === 0) return [];
  const out = [{ p: route[0], cum: 0 }];
  let cum = 0;
  let lastCum = 0;
  for (let i = 1; i < route.length; i++) {
    cum += haversineM(route[i - 1].lat, route[i - 1].lon, route[i].lat, route[i].lon);
    if (cum - lastCum >= spacingM) { out.push({ p: route[i], cum }); lastCum = cum; }
  }
  const last = route[route.length - 1];
  if (out[out.length - 1].p !== last) out.push({ p: last, cum });
  return out;
}

/** Detect turns where heading changes by at least `minAngleDeg`. */
export function detectTurns(route: RoutePoint[], minAngleDeg = 30, spacingM = 15): Turn[] {
  const ns = nodes(route, spacingM);
  const turns: Turn[] = [];
  for (let i = 1; i < ns.length - 1; i++) {
    const bIn = bearingDeg(ns[i - 1].p.lat, ns[i - 1].p.lon, ns[i].p.lat, ns[i].p.lon);
    const bOut = bearingDeg(ns[i].p.lat, ns[i].p.lon, ns[i + 1].p.lat, ns[i + 1].p.lon);
    const delta = normalizeAngle(bOut - bIn);
    if (Math.abs(delta) >= minAngleDeg) {
      turns.push({ distanceM: Math.round(ns[i].cum), deltaDeg: Math.round(delta), direction: turnDirection(delta) });
    }
  }
  return turns;
}

/** The next turn at or ahead of `progressM`, within `lookaheadM`, or null. */
export function upcomingTurn(turns: Turn[], progressM: number, lookaheadM = 200): { turn: Turn; inM: number } | null {
  for (const t of turns) {
    const ahead = t.distanceM - progressM;
    if (ahead >= -5 && ahead <= lookaheadM) return { turn: t, inM: Math.max(0, Math.round(ahead)) };
  }
  return null;
}

/** Human instruction, e.g. "Turn left in 120 m". */
export function turnInstruction(turn: Turn, inM: number): string {
  if (turn.direction === 'straight') return `Continue (${inM} m)`;
  const verb = turn.direction === 'u-turn' ? 'U-turn' : `Turn ${turn.direction}`;
  return inM <= 10 ? `${verb} now` : `${verb} in ${inM} m`;
}
