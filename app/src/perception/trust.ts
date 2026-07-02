/**
 * Online per-source trust (round 87). Each source's reliability is learned from how often it has
 * agreed with the fused/ground-truth outcome, via a Beta(α,β) success model. The posterior mean
 * becomes a multiplier on that source's confidence in fusion, so a chronically-wrong source (a
 * miscalibrated model, a flaky sensor) is automatically down-weighted. Pure + testable.
 */
export class OnlineTrust {
  private alpha = new Map<string, number>();
  private beta = new Map<string, number>();

  constructor(private readonly priorAlpha = 3, private readonly priorBeta = 1) {}

  /** Record whether a source's reading turned out correct/consistent. */
  observe(source: string, correct: boolean): void {
    const a = this.alpha.get(source) ?? this.priorAlpha;
    const b = this.beta.get(source) ?? this.priorBeta;
    if (correct) this.alpha.set(source, a + 1);
    else this.beta.set(source, b + 1);
    if (!this.alpha.has(source)) this.alpha.set(source, a);
    if (!this.beta.has(source)) this.beta.set(source, b);
  }

  /** Posterior mean reliability in (0,1) = α/(α+β). */
  trust(source: string): number {
    const a = this.alpha.get(source) ?? this.priorAlpha;
    const b = this.beta.get(source) ?? this.priorBeta;
    return a / (a + b);
  }

  /** Confidence scaled by learned trust (for fusion weighting). */
  weight(source: string, confidence: number): number {
    return Math.min(1, Math.max(0, confidence)) * this.trust(source);
  }

  reset(): void {
    this.alpha.clear();
    this.beta.clear();
  }
}
