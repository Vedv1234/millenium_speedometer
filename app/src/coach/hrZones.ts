/**
 * Reference heart-rate training zones from age (feature 7). Pure + testable.
 * Uses HRmax = 220 − age. If a resting HR is given, zones use the Karvonen
 * (heart-rate reserve) method; otherwise straight %HRmax.
 */
export interface HrZone {
  zone: number;
  label: string;
  lowBpm: number;
  highBpm: number;
}

const BANDS: { label: string; lo: number; hi: number }[] = [
  { label: 'Recovery', lo: 0.5, hi: 0.6 },
  { label: 'Endurance', lo: 0.6, hi: 0.7 },
  { label: 'Tempo', lo: 0.7, hi: 0.8 },
  { label: 'Threshold', lo: 0.8, hi: 0.9 },
  { label: 'VO₂max', lo: 0.9, hi: 1.0 },
];

export function heartRateZones(age: number, restingBpm = 0): HrZone[] {
  const hrMax = Math.max(120, 220 - age);
  const reserve = restingBpm > 0 ? hrMax - restingBpm : hrMax;
  const at = (frac: number) => (restingBpm > 0 ? Math.round(restingBpm + reserve * frac) : Math.round(hrMax * frac));
  return BANDS.map((b, i) => ({ zone: i + 1, label: b.label, lowBpm: at(b.lo), highBpm: at(b.hi) }));
}
