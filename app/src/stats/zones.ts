import { Trip } from '../types';
import { haversineM } from '../trip/geo';
import { cyclingPowerW } from './cycling';
import { normalizedPowerW, averagePowerW } from './power';

/**
 * Training-zone distributions and cycling stress metrics (features 1–5). Pure + testable.
 */
export interface Zone {
  label: string;
  seconds: number;
}

/** Time in 5 speed-intensity zones, as a fraction of the trip's max speed. */
export function intensityZones(trip: Trip): Zone[] {
  const ref = Math.max(0.1, ...trip.route.map((p) => p.speedMps));
  const labels = ['Z1', 'Z2', 'Z3', 'Z4', 'Z5'];
  const out = labels.map((label) => ({ label, seconds: 0 }));
  const edges = [0.6, 0.7, 0.8, 0.9]; // fractions of ref
  for (let i = 1; i < trip.route.length; i++) {
    const dt = (trip.route[i].t - trip.route[i - 1].t) / 1000;
    if (dt <= 0) continue;
    const frac = ((trip.route[i].speedMps + trip.route[i - 1].speedMps) / 2) / ref;
    let z = edges.length;
    for (let e = 0; e < edges.length; e++) if (frac < edges[e]) { z = e; break; }
    out[z].seconds += dt;
  }
  return out;
}

function segPowers(trip: Trip, massKg: number): { w: number; dt: number }[] {
  const out: { w: number; dt: number }[] = [];
  for (let i = 1; i < trip.route.length; i++) {
    const a = trip.route[i - 1];
    const b = trip.route[i];
    const dt = (b.t - a.t) / 1000;
    if (dt <= 0) continue;
    const horiz = haversineM(a.lat, a.lon, b.lat, b.lon);
    const grade = a.alt != null && b.alt != null && horiz > 1 ? ((b.alt - a.alt) / horiz) * 100 : 0;
    out.push({ w: cyclingPowerW(b.speedMps, grade, massKg), dt });
  }
  return out;
}

/** Time in 6 power zones as % of FTP (Coggan zones). */
export function powerZones(trip: Trip, ftpW: number, massKg = 80): Zone[] {
  const labels = ['Z1', 'Z2', 'Z3', 'Z4', 'Z5', 'Z6'];
  const out = labels.map((label) => ({ label, seconds: 0 }));
  if (ftpW <= 0) return out;
  const edges = [0.55, 0.75, 0.9, 1.05, 1.2];
  for (const s of segPowers(trip, massKg)) {
    const frac = s.w / ftpW;
    let z = edges.length;
    for (let e = 0; e < edges.length; e++) if (frac < edges[e]) { z = e; break; }
    out[z].seconds += s.dt;
  }
  return out;
}

/** Variability index = normalized power / average power (1.0 = perfectly steady). */
export function variabilityIndex(trip: Trip, massKg = 80): number {
  const avg = averagePowerW(trip, massKg);
  return avg > 0 ? +(normalizedPowerW(trip, massKg) / avg).toFixed(2) : 0;
}

/** Intensity factor = normalized power / FTP. */
export function intensityFactor(trip: Trip, ftpW: number, massKg = 80): number {
  return ftpW > 0 ? +(normalizedPowerW(trip, massKg) / ftpW).toFixed(2) : 0;
}

/** Training Stress Score: (sec × NP × IF) / (FTP × 3600) × 100. */
export function trainingStressScore(trip: Trip, ftpW: number, massKg = 80): number {
  if (ftpW <= 0) return 0;
  const np = normalizedPowerW(trip, massKg);
  const intf = np / ftpW;
  const sec = trip.durationMs / 1000;
  return Math.round((sec * np * intf) / (ftpW * 3600) * 100);
}
