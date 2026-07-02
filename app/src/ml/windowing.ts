import { ImuSample } from '../types';
import { WINDOW_SIZE, SAMPLE_RATE_HZ, CHANNELS } from './normalize';

/**
 * Resample an irregularly-timed buffer of IMU samples onto a fixed 50 Hz grid and
 * return the most recent WINDOW_SIZE samples as a flattened [WINDOW_SIZE*6] array
 * in channel order [ax, ay, az, gx, gy, gz].
 *
 * This logic is mirrored exactly in training/dataset.py (`resample_window`). The
 * shared fixture test (training/tests + app __tests__) guards against divergence.
 *
 * Returns null if there isn't enough time span to fill a window.
 */
const DT_MS = 1000 / SAMPLE_RATE_HZ; // 20ms at 50Hz

export function buildWindow(samples: ImuSample[], endTime?: number): Float32Array | null {
  if (samples.length < 2) return null;
  const sorted = samples; // assumed already time-ordered (ring buffer preserves order)
  const tEnd = endTime ?? sorted[sorted.length - 1].t;
  const tStart = tEnd - (WINDOW_SIZE - 1) * DT_MS;
  if (tStart < sorted[0].t) return null; // not enough history yet

  const out = new Float32Array(WINDOW_SIZE * CHANNELS);
  let lo = 0;
  for (let i = 0; i < WINDOW_SIZE; i++) {
    const t = tStart + i * DT_MS;
    // advance lo so that sorted[lo].t <= t <= sorted[lo+1].t
    while (lo < sorted.length - 2 && sorted[lo + 1].t < t) lo++;
    const a = sorted[lo];
    const b = sorted[Math.min(lo + 1, sorted.length - 1)];
    const span = b.t - a.t;
    const f = span > 0 ? Math.min(1, Math.max(0, (t - a.t) / span)) : 0;
    const base = i * CHANNELS;
    out[base + 0] = lerp(a.ax, b.ax, f);
    out[base + 1] = lerp(a.ay, b.ay, f);
    out[base + 2] = lerp(a.az, b.az, f);
    out[base + 3] = lerp(a.gx, b.gx, f);
    out[base + 4] = lerp(a.gy, b.gy, f);
    out[base + 5] = lerp(a.gz, b.gz, f);
  }
  return out;
}

function lerp(a: number, b: number, f: number): number {
  return a + (b - a) * f;
}
