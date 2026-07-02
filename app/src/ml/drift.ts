import meta from '../../assets/models/model_meta.json';
import { CHANNELS } from './normalize';
import { windowStats } from './features';

/**
 * Data-drift / train-serve-skew detection (round 78). The model expects inputs distributed
 * like its training set, captured in model_meta.json's per-channel mean/std. If the live
 * sensor stream drifts away from that distribution (different device, mounting, units), the
 * model silently degrades. We accumulate live per-channel statistics and measure how far
 * they sit from the training normalization, in units of the training std. Pure + testable.
 */
const META_MEAN = meta.normalization.mean as number[];
const META_STD = meta.normalization.std as number[];

export class DriftMonitor {
  private n = 0;
  private sum = new Array(CHANNELS).fill(0);
  private sumSq = new Array(CHANNELS).fill(0);

  /** Fold one window's per-channel means into the running estimate. */
  addWindow(rawWindow: Float32Array): void {
    const s = windowStats(rawWindow);
    for (let c = 0; c < CHANNELS; c++) {
      this.sum[c] += s.mean[c];
      this.sumSq[c] += s.mean[c] * s.mean[c];
    }
    this.n++;
  }

  /**
   * Per-channel standardized drift = |liveMean - trainMean| / trainStd. The overall score
   * is the mean across channels; >1 means the average live channel sits more than one
   * training-std away from where the model expects it.
   */
  report(): { perChannel: number[]; score: number; n: number; drifted: boolean } {
    if (this.n === 0) return { perChannel: META_MEAN.map(() => 0), score: 0, n: 0, drifted: false };
    const perChannel = META_MEAN.map((m, c) => {
      const liveMean = this.sum[c] / this.n;
      const std = META_STD[c] || 1;
      return Math.abs(liveMean - m) / std;
    });
    const score = perChannel.reduce((a, b) => a + b, 0) / perChannel.length;
    return { perChannel, score, n: this.n, drifted: score > 1 };
  }

  reset(): void {
    this.n = 0;
    this.sum = new Array(CHANNELS).fill(0);
    this.sumSq = new Array(CHANNELS).fill(0);
  }
}
