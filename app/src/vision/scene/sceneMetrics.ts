/**
 * Scene-classifier evaluation (round 85). Per-head accuracy and macro-F1 over the multi-class
 * heads — the standard classification report, paired with the calibration module's ECE/Brier.
 * Pure + testable; mirrored in training/vision/scene_ops.py.
 */
export function accuracy(pred: number[], gt: number[]): number {
  const n = Math.min(pred.length, gt.length);
  if (n === 0) return NaN;
  let c = 0;
  for (let i = 0; i < n; i++) if (pred[i] === gt[i]) c++;
  return c / n;
}

/** numClasses×numClasses confusion conf[gt][pred]. */
export function confusion(pred: number[], gt: number[], numClasses: number): number[][] {
  const m: number[][] = Array.from({ length: numClasses }, () => new Array(numClasses).fill(0));
  const n = Math.min(pred.length, gt.length);
  for (let i = 0; i < n; i++) if (gt[i] < numClasses && pred[i] < numClasses) m[gt[i]][pred[i]]++;
  return m;
}

/** Per-class F1 from a confusion matrix (NaN-free; 0 when a class is never present/predicted). */
export function perClassF1(conf: number[][]): number[] {
  const k = conf.length;
  const out: number[] = [];
  for (let c = 0; c < k; c++) {
    const tp = conf[c][c];
    let fp = 0;
    let fn = 0;
    for (let i = 0; i < k; i++) {
      if (i !== c) {
        fp += conf[i][c];
        fn += conf[c][i];
      }
    }
    const prec = tp + fp > 0 ? tp / (tp + fp) : 0;
    const rec = tp + fn > 0 ? tp / (tp + fn) : 0;
    out.push(prec + rec > 0 ? (2 * prec * rec) / (prec + rec) : 0);
  }
  return out;
}

/** Macro-averaged F1 across classes. */
export function macroF1(pred: number[], gt: number[], numClasses: number): number {
  const f1 = perClassF1(confusion(pred, gt, numClasses));
  return f1.length > 0 ? f1.reduce((a, b) => a + b, 0) / f1.length : 0;
}
