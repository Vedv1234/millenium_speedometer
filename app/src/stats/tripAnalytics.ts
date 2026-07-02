import { Trip, TransportMode } from '../types';
import { haversineM } from '../trip/geo';

/**
 * Pure, side-effect-free trip analytics (features 5–9). All derive from the recorded
 * route, so they're unit-tested directly and contain no UI/native imports.
 */

const MOVING_MPS = 0.8;

/** Metabolic-equivalent (MET) by mode; for walk/run/bike we scale with speed. */
function metFor(mode: TransportMode, speedMps: number): number {
  const kmh = speedMps * 3.6;
  switch (mode) {
    case 'walk':
      return kmh < 5 ? 3.0 : kmh < 6.5 ? 4.3 : 5.0;
    case 'run':
      return Math.min(16, 6 + (kmh - 8) * 0.9);
    case 'bike':
      return kmh < 16 ? 6.0 : kmh < 22 ? 8.0 : 10.0;
    default:
      return 1.5; // still / vehicle: sedentary-ish
  }
}

/** Estimated calories (kcal) burned, MET-based, using body weight (kg). */
export function caloriesFor(trip: Trip, weightKg = 70): number {
  // Sum per-segment kcal = MET * weight(kg) * hours.
  let kcal = 0;
  for (let i = 1; i < trip.route.length; i++) {
    const dtH = (trip.route[i].t - trip.route[i - 1].t) / 3_600_000;
    if (dtH <= 0) continue;
    const v = trip.route[i].speedMps;
    kcal += metFor(trip.mode, v) * weightKg * dtH;
  }
  return Math.round(kcal);
}

/** Rough CO₂ estimate (grams) for vehicle trips only (~120 g/km petrol-car average). */
export function co2GramsFor(trip: Trip): number {
  if (trip.mode !== 'vehicle') return 0;
  return Math.round((trip.distanceM / 1000) * 120);
}

/**
 * Fastest time (seconds) to accelerate from rest to `targetMps`, scanning the route for
 * the best near-0 → target interval. Returns null if never reached from a standstill.
 */
export function accelTime(trip: Trip, targetMps: number): number | null {
  let best: number | null = null;
  const r = trip.route;
  for (let i = 0; i < r.length; i++) {
    if (r[i].speedMps > 1) continue; // must start near rest
    for (let j = i + 1; j < r.length; j++) {
      if (r[j].speedMps < r[j - 1].speedMps - 0.5) break; // decel -> abandon this run
      if (r[j].speedMps >= targetMps) {
        const sec = (r[j].t - r[i].t) / 1000;
        if (best == null || sec < best) best = sec;
        break;
      }
    }
  }
  return best;
}

export interface TimeSplit {
  movingMs: number;
  stoppedMs: number;
}

/** Moving vs stopped time, by per-segment average speed (feature 9). */
export function movingStoppedSplit(trip: Trip): TimeSplit {
  let movingMs = 0;
  let stoppedMs = 0;
  for (let i = 1; i < trip.route.length; i++) {
    const dt = trip.route[i].t - trip.route[i - 1].t;
    if (dt <= 0) continue;
    const v = (trip.route[i].speedMps + trip.route[i - 1].speedMps) / 2;
    if (v > MOVING_MPS) movingMs += dt;
    else stoppedMs += dt;
  }
  return { movingMs, stoppedMs };
}

export interface ElevationStats {
  gainM: number;
  lossM: number;
  maxGradePct: number; // steepest sustained grade over a segment, %
}

/** Elevation gain/loss and steepest grade from the route's altitude (feature 8). */
export function elevationStats(trip: Trip): ElevationStats {
  let gainM = 0;
  let lossM = 0;
  let maxGradePct = 0;
  const r = trip.route;
  for (let i = 1; i < r.length; i++) {
    const a = r[i - 1];
    const b = r[i];
    if (a.alt == null || b.alt == null) continue;
    const dAlt = b.alt - a.alt;
    if (dAlt > 3) gainM += dAlt;
    else if (dAlt < -3) lossM += -dAlt;
    const horiz = haversineM(a.lat, a.lon, b.lat, b.lon);
    if (horiz > 5) {
      const grade = Math.abs(dAlt / horiz) * 100;
      if (grade < 60) maxGradePct = Math.max(maxGradePct, grade); // ignore GPS spikes
    }
  }
  return { gainM, lossM, maxGradePct };
}

export interface HistogramBand {
  label: string;
  seconds: number;
}

/**
 * Time spent in each speed band (feature 5). `bandKmh` is the band width in km/h;
 * speeds are bucketed and labelled in the band unit.
 */
export function speedHistogram(trip: Trip, bandKmh = 20, units: 'kmh' | 'mph' = 'kmh', bands = 6): HistogramBand[] {
  const out: HistogramBand[] = Array.from({ length: bands }, (_, i) => ({
    label: `${i * bandKmh}`,
    seconds: 0,
  }));
  for (let i = 1; i < trip.route.length; i++) {
    const dt = (trip.route[i].t - trip.route[i - 1].t) / 1000;
    if (dt <= 0) continue;
    const kmh = ((trip.route[i].speedMps + trip.route[i - 1].speedMps) / 2) * 3.6;
    const idx = Math.min(bands - 1, Math.floor(kmh / bandKmh));
    out[idx].seconds += dt;
  }
  // Relabel band edges in the chosen display unit.
  const factor = units === 'kmh' ? 1 : 0.621371;
  return out.map((b, i) => ({ ...b, label: `${Math.round(i * bandKmh * factor)}` }));
}
