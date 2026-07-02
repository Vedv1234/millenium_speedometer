/**
 * On-device latency benchmarking (round 87). Tracks per-model inference times with an EMA mean and
 * a bounded recent window for p50/p95, plus an overall FPS estimate. Feeds measured costs back to
 * the scheduler so it adapts to the actual device instead of the static `typicalCostMs`. Pure +
 * testable.
 */
export interface LatencyStats {
  mean: number;
  p50: number;
  p95: number;
  count: number;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.round(p * (sorted.length - 1))));
  return sorted[idx];
}

export class LatencyTracker {
  private samples = new Map<string, number[]>();
  private ema = new Map<string, number>();

  constructor(private readonly window = 60, private readonly alpha = 0.2) {}

  record(model: string, ms: number): void {
    const arr = this.samples.get(model) ?? [];
    arr.push(ms);
    if (arr.length > this.window) arr.shift();
    this.samples.set(model, arr);
    const prev = this.ema.get(model);
    this.ema.set(model, prev == null ? ms : prev + this.alpha * (ms - prev));
  }

  stats(model: string): LatencyStats {
    const arr = this.samples.get(model) ?? [];
    const sorted = [...arr].sort((a, b) => a - b);
    return { mean: this.ema.get(model) ?? 0, p50: percentile(sorted, 0.5), p95: percentile(sorted, 0.95), count: arr.length };
  }

  /** Map of model→EMA cost, for the scheduler's costOverride. */
  costMap(): Map<string, number> {
    const m = new Map<string, number>();
    for (const [model, v] of this.ema) m.set(model, v);
    return m;
  }

  /** Estimated achievable FPS if the listed models all ran each frame (by EMA cost). */
  estimatedFps(models: string[]): number {
    let total = 0;
    for (const m of models) total += this.ema.get(m) ?? 0;
    return total > 0 ? 1000 / total : 0;
  }

  reset(): void {
    this.samples.clear();
    this.ema.clear();
  }
}
