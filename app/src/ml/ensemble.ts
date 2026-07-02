import { MODES, TransportMode } from '../types';
import { argmax } from './calibrate';

/**
 * Classifier ensembling (round 78). When both the learned TFLite HAR model and the
 * physics-based heuristic produce class probabilities, fusing them — weighted by each
 * model's confidence — is more robust than trusting either alone, especially while the
 * learned model is still bootstrap-quality. Pure + testable.
 */

/** Confidence-weighted average of two aligned probability vectors. Either may be null. */
export function fuseProbs(
  a: number[] | null,
  wA: number,
  b: number[] | null,
  wB: number
): number[] {
  const len = (a ?? b)!.length;
  if (!a) return b!.slice();
  if (!b) return a.slice();
  const out = new Array(len).fill(0);
  const wa = Math.max(0, wA);
  const wb = Math.max(0, wB);
  const total = wa + wb || 1;
  for (let i = 0; i < len; i++) out[i] = (a[i] * wa + b[i] * wb) / total;
  return out;
}

export interface EnsembleResult {
  mode: TransportMode;
  confidence: number;
  probs: number[];
}

/**
 * Fuse a TFLite probability vector (optional) with the heuristic vector. The TFLite model
 * is weighted by its own top-probability and a trust factor; the heuristic fills in when
 * TFLite is absent or unsure.
 */
export function ensembleClassify(
  tfliteProbs: number[] | null,
  heuristicProbs: number[],
  tfliteTrust = 0.7
): EnsembleResult {
  const tfTop = tfliteProbs ? Math.max(...tfliteProbs) : 0;
  const hTop = Math.max(...heuristicProbs);
  const probs = fuseProbs(tfliteProbs, tfTop * tfliteTrust, heuristicProbs, hTop * (1 - tfliteTrust));
  const best = argmax(probs);
  return { mode: MODES[best], confidence: probs[best], probs };
}
