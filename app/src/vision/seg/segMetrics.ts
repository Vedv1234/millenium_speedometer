/**
 * Segmentation quality metrics (round 81) — the honest "is the mask any good" layer, mirroring
 * the project's standing rule that every model ships with a real evaluation. Confusion matrix
 * over pixels → per-class IoU, mean IoU, pixel accuracy, and Dice for a binary class. Pure +
 * testable; mirrored in training/vision/seg_ops.py so on-device and offline scores agree.
 */
import { LabelMask } from './mask';

/** numClasses×numClasses confusion matrix conf[gt][pred] over all pixels. */
export function confusionFromMasks(pred: LabelMask, gt: LabelMask, numClasses: number): number[][] {
  const conf: number[][] = Array.from({ length: numClasses }, () => new Array(numClasses).fill(0));
  const n = Math.min(pred.data.length, gt.data.length);
  for (let i = 0; i < n; i++) {
    const g = gt.data[i];
    const p = pred.data[i];
    if (g < numClasses && p < numClasses) conf[g][p]++;
  }
  return conf;
}

/** IoU per class = TP / (TP + FP + FN). NaN for classes absent from both pred and gt. */
export function perClassIoU(conf: number[][]): number[] {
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
    const denom = tp + fp + fn;
    out.push(denom === 0 ? NaN : tp / denom);
  }
  return out;
}

/** Mean IoU over classes present (ignores NaN/absent classes). */
export function meanIoU(conf: number[][]): number {
  const ious = perClassIoU(conf).filter((v) => !Number.isNaN(v));
  if (ious.length === 0) return 0;
  return ious.reduce((a, b) => a + b, 0) / ious.length;
}

/** Overall pixel accuracy = trace / total. */
export function pixelAccuracy(conf: number[][]): number {
  let tp = 0;
  let total = 0;
  for (let i = 0; i < conf.length; i++) {
    tp += conf[i][i];
    for (let j = 0; j < conf.length; j++) total += conf[i][j];
  }
  return total > 0 ? tp / total : 0;
}

/** Dice (F1) coefficient between two 0/1 masks = 2|A∩B| / (|A|+|B|). */
export function diceCoeff(a: Uint8Array, b: Uint8Array): number {
  let inter = 0;
  let sa = 0;
  let sb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    if (a[i]) sa++;
    if (b[i]) sb++;
    if (a[i] && b[i]) inter++;
  }
  const denom = sa + sb;
  return denom > 0 ? (2 * inter) / denom : 1; // two empty masks agree perfectly
}
