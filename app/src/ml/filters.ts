/**
 * Reusable 1-D signal filters (round 78). Pure + testable. Used for gravity estimation,
 * IMU denoising, and smoothing derived signals before they reach the Kalman/ML stages.
 */

/** First-order exponential low-pass (IIR). alpha in (0,1]; smaller = smoother/laggier. */
export class LowPass {
  private y: number | null = null;
  constructor(private alpha: number) {
    this.alpha = Math.min(1, Math.max(1e-4, alpha));
  }
  next(x: number): number {
    this.y = this.y == null ? x : this.y + this.alpha * (x - this.y);
    return this.y;
  }
  get value(): number {
    return this.y ?? 0;
  }
  reset(): void {
    this.y = null;
  }
}

/** High-pass as input minus its low-pass component (removes slow drift / gravity). */
export class HighPass {
  private lp: LowPass;
  constructor(alpha: number) {
    this.lp = new LowPass(alpha);
  }
  next(x: number): number {
    return x - this.lp.next(x);
  }
  reset(): void {
    this.lp.reset();
  }
}

/** Centered/trailing simple moving average over the last `win` samples. */
export function movingAverage(x: number[], win: number): number[] {
  if (win <= 1) return x.slice();
  const out = new Array(x.length);
  let acc = 0;
  for (let i = 0; i < x.length; i++) {
    acc += x[i];
    if (i >= win) acc -= x[i - win];
    out[i] = acc / Math.min(i + 1, win);
  }
  return out;
}

/** Median filter — robust against spikes. `win` is forced odd. */
export function medianFilter(x: number[], win: number): number[] {
  const w = win % 2 === 0 ? win + 1 : win;
  const half = Math.floor(w / 2);
  const out = new Array(x.length);
  for (let i = 0; i < x.length; i++) {
    const lo = Math.max(0, i - half);
    const hi = Math.min(x.length - 1, i + half);
    const slice = x.slice(lo, hi + 1).sort((a, b) => a - b);
    out[i] = slice[Math.floor(slice.length / 2)];
  }
  return out;
}
