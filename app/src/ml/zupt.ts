import { windowStats } from './features';

/**
 * Zero-velocity update (ZUPT) detection (round 78). A classic inertial-navigation trick:
 * when the IMU shows the device is stationary, any accumulated dead-reckoning speed must
 * be zero, so we can hard-reset drift. Stationarity is declared when accel-magnitude
 * variance AND gyro energy are both below thresholds. Pure + testable.
 */
export interface StationarityOpts {
  accelStdMax: number; // m/s^2
  gyroEnergyMax: number; // (rad/s)^2
}

const DEFAULTS: StationarityOpts = { accelStdMax: 0.25, gyroEnergyMax: 0.04 };

export function isStationary(rawWindow: Float32Array, opts: Partial<StationarityOpts> = {}): boolean {
  const o = { ...DEFAULTS, ...opts };
  const s = windowStats(rawWindow);
  return s.accMagStd <= o.accelStdMax && s.gyroEnergy <= o.gyroEnergyMax;
}

/** Confidence (0..1) that the device is stationary — soft version for blending. */
export function stationarityScore(rawWindow: Float32Array, opts: Partial<StationarityOpts> = {}): number {
  const o = { ...DEFAULTS, ...opts };
  const s = windowStats(rawWindow);
  const a = Math.max(0, 1 - s.accMagStd / (o.accelStdMax * 2));
  const g = Math.max(0, 1 - s.gyroEnergy / (o.gyroEnergyMax * 2));
  return Math.min(a, g);
}
