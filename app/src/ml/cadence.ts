import { SAMPLE_RATE_HZ } from './normalize';
import { autocorrPeakLag } from './features';

/**
 * Step-cadence estimation from the accelerometer magnitude series (round 77). Real signal
 * processing — autocorrelation finds the dominant periodicity; for pedestrian motion that
 * period is the step interval, so cadence = stepFreq * 60 (steps/min). Strength is the
 * normalized autocorrelation peak and doubles as a confidence. Pure + testable.
 */
export interface CadenceEstimate {
  spm: number; // steps per minute (0 when no rhythm detected)
  freqHz: number;
  strength: number; // 0..1 confidence
}

export function estimateCadenceSpm(
  accelMag: number[],
  sampleRate = SAMPLE_RATE_HZ,
  minSpm = 40,
  maxSpm = 240
): CadenceEstimate {
  const minHz = minSpm / 60;
  const maxHz = maxSpm / 60;
  const minLag = Math.max(1, Math.floor(sampleRate / maxHz));
  const maxLag = Math.floor(sampleRate / minHz);
  const { lag, strength } = autocorrPeakLag(accelMag, minLag, maxLag, 0.25);
  if (lag <= 0) return { spm: 0, freqHz: 0, strength };
  const freqHz = sampleRate / lag;
  return { spm: freqHz * 60, freqHz, strength };
}
