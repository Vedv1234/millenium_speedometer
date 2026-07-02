/**
 * Pure visual-odometry pipeline (round 83): grayscale frame pair → detect corners → Lucas–Kanade
 * track → reject outliers → dominant (median) ego-flow → rotation-compensate with gyro → ego
 * speed (if a metric scale is known) + a confidence. End-to-end testable; the native hook just
 * feeds it frames and IMU rates.
 */
import { Gray } from './gradients';
import { detectCorners } from './corners';
import { trackPoints, Flow } from './lucasKanade';
import { FlowVector, medianFlow, flowMagnitude } from './flowField';
import { filterInliers, inlierRatio } from './flowOutliers';
import { compensateRotation, egoSpeedFromFlow } from './egoSpeed';
import { flowConfidence } from './flowConfidence';

export interface VoOptions {
  scaleMetersPerPxFrame?: number; // calibrated camera scale; omit → no metric speed
  fps?: number;
  yawRatePerFrame?: number;
  pitchRatePerFrame?: number;
  focalPx?: number;
  maxFeatures?: number;
  window?: number;
}

export interface VoResult {
  flow: Flow; // dominant rotation-compensated ego flow
  features: number; // tracked inlier count
  inlierRatio: number;
  confidence: number;
  speedMps: number | null;
}

const ZERO: VoResult = { flow: { u: 0, v: 0 }, features: 0, inlierRatio: 0, confidence: 0, speedMps: null };

export function estimateEgoMotion(img1: Gray, img2: Gray, opts: VoOptions = {}): VoResult {
  const corners = detectCorners(img1, { maxCorners: opts.maxFeatures ?? 60, threshold: 0.05 });
  if (corners.length === 0) return ZERO;
  const tracked = trackPoints(img1, img2, corners, opts.window ?? 3);
  const vectors: FlowVector[] = [];
  for (const t of tracked) {
    if (t.flow) vectors.push({ x: t.x, y: t.y, u: t.flow.u, v: t.flow.v });
  }
  if (vectors.length === 0) return ZERO;

  const inliers = filterInliers(vectors);
  const ratio = inlierRatio(vectors);
  const dominant = medianFlow(inliers.length > 0 ? inliers : vectors);

  const focalPx = opts.focalPx ?? img1.width; // sensible default ≈ frame width
  const comp = compensateRotation(dominant, opts.yawRatePerFrame ?? 0, opts.pitchRatePerFrame ?? 0, focalPx);

  const confidence = flowConfidence(inliers.length, ratio);
  const speedMps =
    opts.scaleMetersPerPxFrame != null && opts.fps != null
      ? egoSpeedFromFlow(flowMagnitude(comp), opts.fps, opts.scaleMetersPerPxFrame)
      : null;

  return { flow: comp, features: inliers.length, inlierRatio: ratio, confidence, speedMps };
}
