/**
 * Build round-87 HazardInputs from the shared WorldState (integration round). Maps the capability
 * entries each vision/sensor hook writes into the concrete hazard fields the risk fuser expects,
 * dropping stale ones. Also the small overspeed helper used by the speedometer. Pure + testable.
 */
import { HazardInputs } from './risk';
import { WorldState } from './worldState';

/** Fraction over the posted limit: (speed − limit)/limit, ≥0 only when over. */
export function overspeedRatio(speedMps: number, limitKmh: number | null | undefined): number {
  if (limitKmh == null || limitKmh <= 0) return 0;
  const speedKmh = speedMps * 3.6;
  return Math.max(0, (speedKmh - limitKmh) / limitKmh);
}

/**
 * Assemble HazardInputs from fresh WorldState entries. Each capability stores a small payload:
 *  - depth_collision: { ttcSec, overshootM? }
 *  - lane: { departure }
 *  - driver_attention: { drowsiness, distracted }
 *  - scene_condition: { friction, visibility }
 *  - traffic_light: { redOvershootM }
 *  - speed/speed_limit handled via overspeedRatio by the caller.
 */
export function hazardsFromWorld(world: WorldState, now: number, maxAgeMs = 1500): HazardInputs {
  const out: HazardInputs = {};
  const collision = world.entry<{ ttcSec?: number | null }>('depth_collision', now, maxAgeMs);
  if (collision && !collision.stale) out.collisionTtcSec = (collision.value as { ttcSec?: number | null }).ttcSec ?? null;

  const tl = world.entry<{ redOvershootM?: number }>('traffic_light', now, maxAgeMs);
  if (tl && !tl.stale) out.redLightOvershootM = (tl.value as { redOvershootM?: number }).redOvershootM ?? 0;

  const lane = world.entry<{ departure?: number }>('lane', now, maxAgeMs);
  if (lane && !lane.stale) out.laneDeparture = (lane.value as { departure?: number }).departure ?? 0;

  const driver = world.entry<{ drowsiness?: number; distracted?: boolean }>('driver_attention', now, maxAgeMs);
  if (driver && !driver.stale) {
    const d = driver.value as { drowsiness?: number; distracted?: boolean };
    out.drowsiness = d.drowsiness ?? 0;
    out.distracted = !!d.distracted;
  }

  const scene = world.entry<{ friction?: number; visibility?: number }>('scene_condition', now, maxAgeMs);
  if (scene && !scene.stale) {
    const s = scene.value as { friction?: number; visibility?: number };
    out.friction = s.friction;
    out.visibility = s.visibility;
  }

  const over = world.entry<{ ratio?: number }>('overspeed', now, maxAgeMs);
  if (over && !over.stale) out.overspeedRatio = (over.value as { ratio?: number }).ratio ?? 0;

  return out;
}
