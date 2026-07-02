/**
 * DMS evaluation metrics (round 84) — the honest "how good are the landmarks / the state
 * classifier" layer (the project's standing rule). Normalized Mean Error is the standard facial-
 * landmark metric; a small confusion-based accuracy covers the attention-state classifier. Pure +
 * testable; mirrored in training/vision/dms_ops.py.
 */
import { Point, dist } from './landmarks';

/**
 * Normalized Mean Error: mean per-point landmark distance divided by a normalizing distance
 * (interocular). Lower is better; standard facial-landmark accuracy metric.
 */
export function normalizedMeanError(pred: Point[], gt: Point[], normDist: number): number {
  const n = Math.min(pred.length, gt.length);
  if (n === 0 || normDist <= 1e-9) return NaN;
  let s = 0;
  for (let i = 0; i < n; i++) s += dist(pred[i], gt[i]);
  return s / n / normDist;
}

/** Mean Euclidean landmark error in pixels (RMSE-style sibling of NME). */
export function meanLandmarkError(pred: Point[], gt: Point[]): number {
  const n = Math.min(pred.length, gt.length);
  if (n === 0) return NaN;
  let s = 0;
  for (let i = 0; i < n; i++) s += dist(pred[i], gt[i]);
  return s / n;
}

/** Plain classification accuracy for the attention-state labels. */
export function classificationAccuracy(pred: string[], gt: string[]): number {
  const n = Math.min(pred.length, gt.length);
  if (n === 0) return NaN;
  let correct = 0;
  for (let i = 0; i < n; i++) if (pred[i] === gt[i]) correct++;
  return correct / n;
}
