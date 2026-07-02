import { predictRaceTime } from '../stats/training';

/**
 * Training-pace zones + race equivalencies from one recent performance (features 1–7).
 * Pure + testable. Anchored on lactate-threshold pace (~1-hour race effort), derived
 * from the input race via the Riegel model, then scaled into the usual zones.
 */

/** Distance (m) coverable in ~60 minutes at the input race's fitness (Riegel). */
export function oneHourDistanceM(raceKm: number, raceSec: number): number {
  const raceM = raceKm * 1000;
  if (raceM <= 0 || raceSec <= 0) return 0;
  // Riegel: t2 = t1·(d2/d1)^1.06 ; set t2 = 3600 → d2 = d1·(3600/t1)^(1/1.06)
  return raceM * Math.pow(3600 / raceSec, 1 / 1.06);
}

/** Lactate-threshold pace (sec per km). */
export function thresholdPaceSecPerKm(raceKm: number, raceSec: number): number {
  const d = oneHourDistanceM(raceKm, raceSec);
  return d > 0 ? Math.round((3600 * 1000) / d) : 0;
}

export interface TrainingPaces {
  recovery: number; // sec/km, slowest
  easy: number;
  marathon: number;
  threshold: number;
  interval: number; // fastest
}

const ZONE_FACTORS: Record<keyof TrainingPaces, number> = {
  recovery: 1.4,
  easy: 1.25,
  marathon: 1.06,
  threshold: 1.0,
  interval: 0.92,
};

export function trainingPaces(raceKm: number, raceSec: number): TrainingPaces {
  const thr = thresholdPaceSecPerKm(raceKm, raceSec);
  return {
    recovery: Math.round(thr * ZONE_FACTORS.recovery),
    easy: Math.round(thr * ZONE_FACTORS.easy),
    marathon: Math.round(thr * ZONE_FACTORS.marathon),
    threshold: thr,
    interval: Math.round(thr * ZONE_FACTORS.interval),
  };
}

export const ZONE_LABELS: { key: keyof TrainingPaces; label: string }[] = [
  { key: 'recovery', label: 'Recovery' },
  { key: 'easy', label: 'Easy' },
  { key: 'marathon', label: 'Marathon' },
  { key: 'threshold', label: 'Threshold' },
  { key: 'interval', label: 'Interval' },
];

export interface EquivRace { label: string; distanceM: number; sec: number; }

/** Equivalent race times at the standard distances, via Riegel from the input. */
export function equivalentRaceTimes(raceKm: number, raceSec: number): EquivRace[] {
  const raceM = raceKm * 1000;
  if (raceM <= 0 || raceSec <= 0) return [];
  const dists: { label: string; m: number }[] = [
    { label: '5K', m: 5000 },
    { label: '10K', m: 10000 },
    { label: 'Half', m: 21097.5 },
    { label: 'Marathon', m: 42195 },
  ];
  return dists.map((d) => ({
    label: d.label,
    distanceM: d.m,
    sec: d.m === raceM ? Math.round(raceSec) : Math.round(predictRaceTime(raceM, raceSec, d.m)),
  }));
}
