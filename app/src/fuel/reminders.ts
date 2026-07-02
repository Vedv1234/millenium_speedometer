/**
 * Fueling / hydration timing for long sessions (features 1–6). Pure + testable.
 */

/** How many interval cues should have fired by `elapsedMin`. */
export function cuesElapsed(elapsedMin: number, intervalMin: number): number {
  return intervalMin > 0 ? Math.floor(elapsedMin / intervalMin) : 0;
}

/** True if a new cue is due given how many have already fired. */
export function cueDue(elapsedMin: number, intervalMin: number, firedCount: number): boolean {
  return cuesElapsed(elapsedMin, intervalMin) > firedCount;
}

/** Minutes until the next cue (0 if disabled). */
export function minutesToNextCue(elapsedMin: number, intervalMin: number): number {
  if (intervalMin <= 0) return 0;
  const rem = intervalMin - (elapsedMin % intervalMin);
  return +rem.toFixed(1);
}

/** Estimated drink count over a session. */
export function estimatedDrinks(durationMin: number, intervalMin: number): number {
  return intervalMin > 0 ? Math.floor(durationMin / intervalMin) : 0;
}

/** Rough fueling target in kcal (default 250 kcal/h for endurance). */
export function estimatedFuelKcal(durationMin: number, kcalPerHour = 250): number {
  return Math.round((durationMin / 60) * kcalPerHour);
}

export interface FuelPlan {
  drinks: number;
  eats: number;
  kcal: number;
}

export function fuelPlan(durationMin: number, drinkIntervalMin: number, eatIntervalMin: number): FuelPlan {
  return {
    drinks: estimatedDrinks(durationMin, drinkIntervalMin),
    eats: estimatedDrinks(durationMin, eatIntervalMin),
    kcal: estimatedFuelKcal(durationMin),
  };
}
