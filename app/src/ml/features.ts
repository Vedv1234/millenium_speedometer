import { CHANNELS, WINDOW_SIZE, SAMPLE_RATE_HZ } from './normalize';

/**
 * Time-domain + frequency features over a raw [WINDOW_SIZE*CHANNELS] IMU window
 * (round 77). These are the same physically-meaningful quantities a HAR model learns,
 * computed in pure TS so they can drive a model-free fallback classifier, cadence
 * estimation, and training-window quality scoring. Channel order: [ax,ay,az,gx,gy,gz].
 */
export interface WindowStats {
  mean: number[]; // per-channel mean (length CHANNELS)
  std: number[]; // per-channel standard deviation
  accMagMean: number; // mean accelerometer magnitude (m/s^2)
  accMagStd: number; // std of accel magnitude — "movement vigor"
  sma: number; // signal-magnitude area of accel (mean of |ax|+|ay|+|az|)
  jerkRms: number; // RMS of accel-magnitude first difference (per second)
  gyroEnergy: number; // mean squared gyro magnitude (rad^2/s^2)
}

/** Accelerometer magnitude series, one value per window sample. */
export function accelMagnitudeSeries(raw: Float32Array): number[] {
  const n = Math.floor(raw.length / CHANNELS);
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    const b = i * CHANNELS;
    out[i] = Math.sqrt(raw[b] * raw[b] + raw[b + 1] * raw[b + 1] + raw[b + 2] * raw[b + 2]);
  }
  return out;
}

export function windowStats(raw: Float32Array): WindowStats {
  const n = Math.floor(raw.length / CHANNELS);
  const sum = new Array(CHANNELS).fill(0);
  const sumSq = new Array(CHANNELS).fill(0);
  let sma = 0;
  let gyroEnergy = 0;
  for (let i = 0; i < n; i++) {
    const b = i * CHANNELS;
    for (let c = 0; c < CHANNELS; c++) {
      const v = raw[b + c];
      sum[c] += v;
      sumSq[c] += v * v;
    }
    sma += Math.abs(raw[b]) + Math.abs(raw[b + 1]) + Math.abs(raw[b + 2]);
    gyroEnergy += raw[b + 3] * raw[b + 3] + raw[b + 4] * raw[b + 4] + raw[b + 5] * raw[b + 5];
  }
  const mean = sum.map((s) => s / n);
  const std = sumSq.map((sq, c) => Math.sqrt(Math.max(0, sq / n - mean[c] * mean[c])));

  const mag = accelMagnitudeSeries(raw);
  const magMean = mag.reduce((a, b) => a + b, 0) / n;
  const magVar = mag.reduce((a, b) => a + (b - magMean) ** 2, 0) / n;

  // Jerk: rate of change of accel magnitude.
  let jerkSq = 0;
  const dt = 1 / SAMPLE_RATE_HZ;
  for (let i = 1; i < n; i++) {
    const d = (mag[i] - mag[i - 1]) / dt;
    jerkSq += d * d;
  }
  return {
    mean,
    std,
    accMagMean: magMean,
    accMagStd: Math.sqrt(Math.max(0, magVar)),
    sma: sma / n,
    jerkRms: Math.sqrt(jerkSq / Math.max(1, n - 1)),
    gyroEnergy: gyroEnergy / n,
  };
}

/**
 * Find the lag (in samples) of the first strong autocorrelation peak of a mean-centred
 * signal, searched within [minLag, maxLag]. Returns 0 if no peak clears `minStrength`
 * (normalized 0..1 against zero-lag energy). Used for cadence / step-frequency.
 */
export function autocorrPeakLag(
  x: number[],
  minLag: number,
  maxLag: number,
  minStrength = 0.3
): { lag: number; strength: number } {
  const n = x.length;
  const mean = x.reduce((a, b) => a + b, 0) / n;
  const c = x.map((v) => v - mean);
  let zero = 0;
  for (let i = 0; i < n; i++) zero += c[i] * c[i];
  if (zero <= 1e-9) return { lag: 0, strength: 0 };

  let bestLag = 0;
  let bestVal = 0;
  const hi = Math.min(maxLag, n - 1);
  for (let lag = minLag; lag <= hi; lag++) {
    let s = 0;
    for (let i = lag; i < n; i++) s += c[i] * c[i - lag];
    const norm = s / zero;
    // local-maximum test against immediate neighbors keeps us off the slope.
    if (norm > bestVal) {
      bestVal = norm;
      bestLag = lag;
    }
  }
  return bestVal >= minStrength ? { lag: bestLag, strength: bestVal } : { lag: 0, strength: bestVal };
}

/**
 * Dominant oscillation frequency (Hz) of a signal within [minHz, maxHz], via
 * autocorrelation. Returns 0 when no periodicity is detected.
 */
export function dominantFrequencyHz(
  x: number[],
  sampleRate = SAMPLE_RATE_HZ,
  minHz = 0.5,
  maxHz = 4.5,
  minStrength = 0.3
): { hz: number; strength: number } {
  const minLag = Math.max(1, Math.floor(sampleRate / maxHz));
  const maxLag = Math.floor(sampleRate / minHz);
  const { lag, strength } = autocorrPeakLag(x, minLag, maxLag, minStrength);
  return { hz: lag > 0 ? sampleRate / lag : 0, strength };
}

export { WINDOW_SIZE, SAMPLE_RATE_HZ, CHANNELS };
