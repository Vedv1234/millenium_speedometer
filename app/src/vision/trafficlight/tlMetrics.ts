/**
 * Traffic-light evaluation (round 86). State-classification confusion/accuracy plus a transition-
 * validity rate that scores how often a predicted state *sequence* obeys the legal signal order
 * (a temporal-consistency metric specific to this task). Pure + testable; mirrored in tl_ops.py.
 */
import { TLState } from './tlConfig';

export function stateConfusion(pred: TLState[], gt: TLState[], states: TLState[]): number[][] {
  const idx = new Map(states.map((s, i) => [s, i]));
  const m: number[][] = states.map(() => states.map(() => 0));
  const n = Math.min(pred.length, gt.length);
  for (let i = 0; i < n; i++) {
    const g = idx.get(gt[i]);
    const p = idx.get(pred[i]);
    if (g != null && p != null) m[g][p]++;
  }
  return m;
}

export function stateAccuracy(pred: TLState[], gt: TLState[]): number {
  const n = Math.min(pred.length, gt.length);
  if (n === 0) return NaN;
  let c = 0;
  for (let i = 0; i < n; i++) if (pred[i] === gt[i]) c++;
  return c / n;
}

const LEGAL: Record<TLState, TLState[]> = {
  green: ['green', 'amber', 'off'],
  amber: ['amber', 'red', 'off'],
  red: ['red', 'green', 'amber', 'off'],
  off: ['off', 'red', 'amber', 'green'],
};

/** Fraction of consecutive transitions in the sequence that are legal (temporal consistency). */
export function transitionValidity(sequence: TLState[]): number {
  if (sequence.length < 2) return 1;
  let legal = 0;
  for (let i = 1; i < sequence.length; i++) {
    if (LEGAL[sequence[i - 1]].includes(sequence[i])) legal++;
  }
  return legal / (sequence.length - 1);
}
