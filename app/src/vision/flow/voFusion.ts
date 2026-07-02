/**
 * Visual-odometry ↔ GPS/IMU speed fusion (round 83). The camera speed is just another noisy
 * sensor; we blend it with the existing speed estimate by inverse-variance / confidence weighting,
 * exactly like the round-78 sensor fusion treats GPS vs IMU. The result is a speed that survives
 * GPS dropouts (camera carries it) and ignores the camera when it's unreliable (few features,
 * night, low texture). Pure + testable.
 */
export interface SpeedSource {
  speedMps: number;
  confidence: number; // 0..1
}

/**
 * Confidence-weighted fusion of any number of speed sources. Sources with zero confidence are
 * ignored; if none are confident, returns null.
 */
export function fuseSpeeds(sources: SpeedSource[]): number | null {
  let wSum = 0;
  let acc = 0;
  for (const s of sources) {
    const w = Math.min(1, Math.max(0, s.confidence));
    if (w <= 0 || !Number.isFinite(s.speedMps)) continue;
    acc += w * s.speedMps;
    wSum += w;
  }
  return wSum > 0 ? acc / wSum : null;
}

/** Two-source convenience: fuse visual-odometry speed with the reference (GPS/IMU) speed. */
export function fuseVoWithReference(voSpeed: number, voConf: number, refSpeed: number, refConf: number): number {
  return fuseSpeeds([
    { speedMps: voSpeed, confidence: voConf },
    { speedMps: refSpeed, confidence: refConf },
  ]) ?? refSpeed;
}
