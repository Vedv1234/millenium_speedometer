/**
 * Monocular-depth evaluation metrics (round 82) — the standard KITTI/NYU depth-eval suite, so
 * the model ships with an honest "how good is the depth" number (the project's standing rule).
 * Predictions and ground truth are aligned arrays of positive depths. Pure + testable; mirrored
 * in training/vision/depth_ops.py so on-device and offline scores match.
 */

function pairs(pred: number[], gt: number[]): [number, number][] {
  const out: [number, number][] = [];
  const n = Math.min(pred.length, gt.length);
  for (let i = 0; i < n; i++) {
    if (gt[i] > 0 && pred[i] > 0 && Number.isFinite(gt[i]) && Number.isFinite(pred[i])) out.push([pred[i], gt[i]]);
  }
  return out;
}

/** Absolute relative error: mean(|pred − gt| / gt). */
export function absRel(pred: number[], gt: number[]): number {
  const p = pairs(pred, gt);
  if (p.length === 0) return NaN;
  return p.reduce((s, [pp, gg]) => s + Math.abs(pp - gg) / gg, 0) / p.length;
}

/** Squared relative error: mean((pred − gt)² / gt). */
export function sqRel(pred: number[], gt: number[]): number {
  const p = pairs(pred, gt);
  if (p.length === 0) return NaN;
  return p.reduce((s, [pp, gg]) => s + ((pp - gg) * (pp - gg)) / gg, 0) / p.length;
}

/** Root-mean-square error in depth units. */
export function rmse(pred: number[], gt: number[]): number {
  const p = pairs(pred, gt);
  if (p.length === 0) return NaN;
  return Math.sqrt(p.reduce((s, [pp, gg]) => s + (pp - gg) * (pp - gg), 0) / p.length);
}

/** RMSE in log space. */
export function rmseLog(pred: number[], gt: number[]): number {
  const p = pairs(pred, gt);
  if (p.length === 0) return NaN;
  return Math.sqrt(p.reduce((s, [pp, gg]) => s + (Math.log(pp) - Math.log(gg)) ** 2, 0) / p.length);
}

/**
 * Threshold accuracy δ: fraction of pixels where max(pred/gt, gt/pred) < thresh.
 * Standard reports use 1.25, 1.25², 1.25³.
 */
export function thresholdAccuracy(pred: number[], gt: number[], thresh = 1.25): number {
  const p = pairs(pred, gt);
  if (p.length === 0) return NaN;
  let n = 0;
  for (const [pp, gg] of p) if (Math.max(pp / gg, gg / pp) < thresh) n++;
  return n / p.length;
}

/** Scale-invariant log error (Eigen et al.) — fair for scale-ambiguous monocular depth. */
export function scaleInvariantLog(pred: number[], gt: number[]): number {
  const p = pairs(pred, gt);
  if (p.length === 0) return NaN;
  const diffs = p.map(([pp, gg]) => Math.log(pp) - Math.log(gg));
  const n = diffs.length;
  const sum = diffs.reduce((a, b) => a + b, 0);
  const sumSq = diffs.reduce((a, b) => a + b * b, 0);
  return Math.sqrt(sumSq / n - (sum * sum) / (n * n));
}
