/**
 * Probability-calibration metrics (round 85) — Expected Calibration Error, reliability bins, and
 * the multi-class Brier score. A classifier that says "90% rain" should be right ~90% of the time;
 * these quantify that, the honest companion to plain accuracy. Pure + testable; mirrored in
 * training/vision/scene_ops.py.
 */
export interface ReliabilityBin {
  count: number;
  confidence: number; // mean predicted confidence in the bin
  accuracy: number; // empirical accuracy in the bin
}

/** Bin predictions by top-class confidence; each bin reports mean confidence vs accuracy. */
export function reliabilityBins(confidences: number[], correct: boolean[], nBins = 10): ReliabilityBin[] {
  const bins: { sumConf: number; correct: number; count: number }[] = Array.from({ length: nBins }, () => ({ sumConf: 0, correct: 0, count: 0 }));
  const n = Math.min(confidences.length, correct.length);
  for (let i = 0; i < n; i++) {
    const c = Math.min(0.999999, Math.max(0, confidences[i]));
    const b = Math.min(nBins - 1, Math.floor(c * nBins));
    bins[b].sumConf += c;
    bins[b].count++;
    if (correct[i]) bins[b].correct++;
  }
  return bins.map((b) => ({
    count: b.count,
    confidence: b.count > 0 ? b.sumConf / b.count : 0,
    accuracy: b.count > 0 ? b.correct / b.count : 0,
  }));
}

/** Expected Calibration Error: weighted mean |confidence − accuracy| over bins. */
export function expectedCalibrationError(confidences: number[], correct: boolean[], nBins = 10): number {
  const bins = reliabilityBins(confidences, correct, nBins);
  const n = Math.min(confidences.length, correct.length);
  if (n === 0) return NaN;
  let ece = 0;
  for (const b of bins) if (b.count > 0) ece += (b.count / n) * Math.abs(b.confidence - b.accuracy);
  return ece;
}

/**
 * Multi-class Brier score: mean squared error between the predicted probability vector and the
 * one-hot truth. `probs[i]` is a full class-probability vector; `labels[i]` the true class index.
 */
export function brierScore(probs: number[][], labels: number[]): number {
  const n = Math.min(probs.length, labels.length);
  if (n === 0) return NaN;
  let s = 0;
  for (let i = 0; i < n; i++) {
    const p = probs[i];
    for (let k = 0; k < p.length; k++) {
      const target = k === labels[i] ? 1 : 0;
      s += (p[k] - target) * (p[k] - target);
    }
  }
  return s / n;
}
