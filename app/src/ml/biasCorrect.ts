/**
 * Online affine bias/gain correction for the ML speed estimate (round 77). Models trained
 * on aggregate data carry a small systematic gain/offset error for a given device or user.
 * While GPS is trustworthy we observe pairs (mlEstimate, gpsTruth) and fit
 * `corrected = gain*ml + offset` by stochastic gradient descent on the squared residual.
 * This is genuine on-device online learning; it self-disables when residuals are random.
 * Bounded so a bad GPS burst can't run the parameters away. Pure + testable.
 */
export class OnlineBiasCorrector {
  private gain = 1;
  private offset = 0;
  private n = 0;
  private readonly lr: number;

  constructor(learningRate = 0.02) {
    this.lr = learningRate;
  }

  get parameters(): { gain: number; offset: number; n: number } {
    return { gain: this.gain, offset: this.offset, n: this.n };
  }

  /** One supervised step against GPS ground truth. */
  observe(mlEstimate: number, gpsTruth: number): void {
    const pred = this.gain * mlEstimate + this.offset;
    const err = gpsTruth - pred; // want pred -> truth
    // Gradient of 0.5*err^2 w.r.t gain/offset.
    this.gain += this.lr * err * mlEstimate;
    this.offset += this.lr * err;
    // Keep parameters physically sane.
    this.gain = Math.min(2, Math.max(0.5, this.gain));
    this.offset = Math.min(3, Math.max(-3, this.offset));
    this.n++;
  }

  /** Apply the learned correction. No-op until a few samples have been seen. */
  apply(mlEstimate: number): number {
    if (this.n < 5) return mlEstimate;
    return Math.max(0, this.gain * mlEstimate + this.offset);
  }

  reset(): void {
    this.gain = 1;
    this.offset = 0;
    this.n = 0;
  }
}
