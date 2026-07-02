import { MODES, TransportMode } from '../types';

/**
 * Recursive Bayesian filtering of the transport-mode posterior (round 78). More principled
 * than majority-vote smoothing: maintain a probability distribution over modes, predict it
 * through a sticky transition matrix (modes persist; abrupt switches are unlikely), then
 * correct with each window's class likelihoods. This naturally damps flicker while still
 * tracking genuine transitions. Pure + testable.
 */
const K = MODES.length;

export class BayesianModeFilter {
  private posterior: number[];
  private stay: number;

  /** `stay` is the self-transition probability (0.5..0.99); higher = stickier. */
  constructor(stay = 0.9) {
    this.stay = Math.min(0.99, Math.max(0.5, stay));
    this.posterior = new Array(K).fill(1 / K);
  }

  /** Apply the sticky transition model, then multiply by likelihoods and renormalize. */
  update(likelihoods: number[]): number[] {
    const off = (1 - this.stay) / (K - 1);
    // Predict: prior' = T^T · posterior.
    const predicted = new Array(K).fill(0);
    for (let j = 0; j < K; j++) {
      for (let i = 0; i < K; i++) {
        predicted[j] += (i === j ? this.stay : off) * this.posterior[i];
      }
    }
    // Correct.
    let sum = 0;
    for (let i = 0; i < K; i++) {
      predicted[i] *= Math.max(1e-9, likelihoods[i] ?? 0);
      sum += predicted[i];
    }
    this.posterior = predicted.map((p) => p / (sum || 1));
    return this.posterior.slice();
  }

  get probs(): number[] {
    return this.posterior.slice();
  }

  get mode(): TransportMode {
    let best = 0;
    for (let i = 1; i < K; i++) if (this.posterior[i] > this.posterior[best]) best = i;
    return MODES[best];
  }

  reset(): void {
    this.posterior = new Array(K).fill(1 / K);
  }
}
