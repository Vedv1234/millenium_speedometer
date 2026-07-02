/**
 * Online ML-vs-GPS residual monitor (round 77). Whenever GPS is healthy we have ground
 * truth, so we can measure how well the ML fusion model AND the classical Kalman baseline
 * track it. This is the honest evidence that the model adds value (or doesn't) — not a
 * claim, a running RMSE/MAE/bias. Pure + testable.
 */
export interface ResidualStats {
  n: number;
  mae: number; // mean absolute error (m/s)
  rmse: number; // root-mean-square error (m/s)
  bias: number; // mean signed error (estimate - truth)
}

class Accumulator {
  private n = 0;
  private sumAbs = 0;
  private sumSq = 0;
  private sumSigned = 0;

  add(estimate: number, truth: number): void {
    const e = estimate - truth;
    this.n++;
    this.sumAbs += Math.abs(e);
    this.sumSq += e * e;
    this.sumSigned += e;
  }
  get stats(): ResidualStats {
    if (this.n === 0) return { n: 0, mae: 0, rmse: 0, bias: 0 };
    return {
      n: this.n,
      mae: this.sumAbs / this.n,
      rmse: Math.sqrt(this.sumSq / this.n),
      bias: this.sumSigned / this.n,
    };
  }
  reset(): void {
    this.n = this.sumAbs = this.sumSq = this.sumSigned = 0;
  }
}

export class ResidualMonitor {
  private ml = new Accumulator();
  private baseline = new Accumulator();

  /** Record one sample where GPS speed is trustworthy ground truth. */
  add(gpsTruth: number, mlEstimate: number | null, kalmanEstimate: number): void {
    if (mlEstimate != null) this.ml.add(mlEstimate, gpsTruth);
    this.baseline.add(kalmanEstimate, gpsTruth);
  }

  get mlStats(): ResidualStats {
    return this.ml.stats;
  }
  get baselineStats(): ResidualStats {
    return this.baseline.stats;
  }

  /**
   * Does the ML model beat the Kalman baseline on RMSE? Returns null until enough paired
   * samples exist to judge. `improvementFrac` is the fractional RMSE reduction.
   */
  verdict(minSamples = 30): { mlBetter: boolean; improvementFrac: number } | null {
    const m = this.ml.stats;
    const b = this.baseline.stats;
    if (m.n < minSamples || b.rmse <= 0) return null;
    const improvementFrac = (b.rmse - m.rmse) / b.rmse;
    return { mlBetter: m.rmse < b.rmse, improvementFrac };
  }

  reset(): void {
    this.ml.reset();
    this.baseline.reset();
  }
}
