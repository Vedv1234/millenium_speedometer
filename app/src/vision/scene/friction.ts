/**
 * Road-friction model (round 85). Maps the classified surface (cross-checked by weather) to an
 * estimated tyre–road friction coefficient μ, which feeds the round-82 braking-distance / safe-
 * gap math so the collision warning tightens automatically in the wet/snow/ice. Pure + testable.
 */
export interface SceneClasses {
  weather: string;
  roadSurface: string;
}

const SURFACE_MU: Record<string, number> = {
  dry: 0.8,
  wet: 0.45,
  snow_ice: 0.18,
};

const WEATHER_CAP: Record<string, number> = {
  clear: 1.0,
  rain: 0.55,
  fog: 0.7, // fog itself doesn't cut grip much, but pavement is often damp
  snow: 0.25,
};

/**
 * Estimated friction μ from surface, capped by weather (e.g. a "dry" mislabel during snow is
 * pulled down). Clamped to a safe [0.12, 0.85] band.
 */
export function estimateFriction(scene: SceneClasses): number {
  const base = SURFACE_MU[scene.roadSurface] ?? 0.7;
  const capMu = (WEATHER_CAP[scene.weather] ?? 1.0) * 0.85; // weather scaled to the dry max
  return Math.max(0.12, Math.min(0.85, Math.min(base, capMu)));
}

/** Following-time multiplier for the 2-second rule (wet/snow ⇒ longer gap). */
export function followingMultiplier(scene: SceneClasses): number {
  const mu = estimateFriction(scene);
  // Stopping distance ∝ 1/μ; scale the gap relative to dry μ≈0.8.
  return Math.max(1, Math.min(3, 0.8 / mu));
}
