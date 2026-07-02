/**
 * Drowsiness scoring (round 84). Fuses the validated fatigue cues — PERCLOS (dominant), blink
 * rate deviation, and yawning — into a single 0..1 score and a coarse level. Weights follow the
 * literature (PERCLOS is the strongest single predictor). Pure + testable.
 */
export interface DrowsinessInput {
  perclos: number; // 0..1
  blinkRatePerMin: number;
  yawnRatePerMin: number;
}

export type DrowsinessLevel = 'alert' | 'mild' | 'drowsy';

/**
 * Weighted drowsiness score in [0,1]. PERCLOS contributes most; blink rate is scored by how far
 * it strays from a normal ~15–20/min band; yawns add a smaller bump.
 */
export function drowsinessScore(input: DrowsinessInput): number {
  const perclosTerm = Math.min(1, input.perclos / 0.3); // 0.3 PERCLOS ⇒ saturated
  const blinkDev = Math.min(1, Math.abs(input.blinkRatePerMin - 17) / 25);
  const yawnTerm = Math.min(1, input.yawnRatePerMin / 3);
  const score = 0.6 * perclosTerm + 0.25 * blinkDev + 0.15 * yawnTerm;
  return Math.min(1, Math.max(0, score));
}

export function drowsinessLevel(score: number): DrowsinessLevel {
  if (score >= 0.6) return 'drowsy';
  if (score >= 0.35) return 'mild';
  return 'alert';
}
