/**
 * Estimate fitness age from VO₂max relative to age-norms (feature 13). Pure + testable.
 *
 * Uses a simplified population reference: an average adult VO₂max of ~45 ml/kg/min at
 * age 25, declining ~0.4 per year. We invert that to map an estimated VO₂max to the
 * age whose norm matches it — so a fitter person reads "younger".
 */
const REF_VO2_AT_25 = 45;
const DECLINE_PER_YEAR = 0.4;

export function fitnessAge(vo2max: number, actualAge = 30): number {
  if (vo2max <= 0) return actualAge;
  // age where norm == vo2max:  vo2 = REF - (age-25)*decline  →  age = 25 + (REF - vo2)/decline
  const age = 25 + (REF_VO2_AT_25 - vo2max) / DECLINE_PER_YEAR;
  return Math.round(Math.max(18, Math.min(80, age)));
}
