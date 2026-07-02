/**
 * Optical-flow evaluation metrics (round 83) — the standard endpoint/angular errors and the KITTI
 * Fl-all outlier rate, so the flow model ships with honest numbers (the project's standing rule).
 * Pure + testable; mirrored in training/vision/flow_ops.py.
 */
import { Flow } from './lucasKanade';

/** Endpoint error: Euclidean distance between predicted and ground-truth flow. */
export function endpointError(pred: Flow, gt: Flow): number {
  return Math.hypot(pred.u - gt.u, pred.v - gt.v);
}

/** Mean endpoint error over a set of paired flows. */
export function meanEPE(preds: Flow[], gts: Flow[]): number {
  const n = Math.min(preds.length, gts.length);
  if (n === 0) return NaN;
  let s = 0;
  for (let i = 0; i < n; i++) s += endpointError(preds[i], gts[i]);
  return s / n;
}

/** Angular error (radians) between two flow vectors, using the standard 3-D embedding (u,v,1). */
export function angularError(pred: Flow, gt: Flow): number {
  const dot = pred.u * gt.u + pred.v * gt.v + 1;
  const np = Math.sqrt(pred.u * pred.u + pred.v * pred.v + 1);
  const ng = Math.sqrt(gt.u * gt.u + gt.v * gt.v + 1);
  return Math.acos(Math.min(1, Math.max(-1, dot / (np * ng))));
}

/**
 * KITTI Fl-all outlier rate: fraction of pixels whose endpoint error > pxThresh AND > relThresh of
 * the ground-truth magnitude. Lower is better.
 */
export function flAll(preds: Flow[], gts: Flow[], pxThresh = 3, relThresh = 0.05): number {
  const n = Math.min(preds.length, gts.length);
  if (n === 0) return NaN;
  let bad = 0;
  for (let i = 0; i < n; i++) {
    const epe = endpointError(preds[i], gts[i]);
    const mag = Math.hypot(gts[i].u, gts[i].v);
    if (epe > pxThresh && epe > relThresh * mag) bad++;
  }
  return bad / n;
}
