/**
 * Per-driver baseline calibration (round 84). Eye/mouth geometry varies a lot between people, so
 * during a short calm "look ahead" window we learn each driver's neutral EAR / MAR / head pose,
 * then score closure/yaw relative to that baseline instead of fixed thresholds. Pure + testable.
 */
export class DriverBaseline {
  private earSum = 0;
  private marSum = 0;
  private yawSum = 0;
  private pitchSum = 0;
  private n = 0;

  addSample(ear: number, mar: number, yaw: number, pitch: number): void {
    this.earSum += ear;
    this.marSum += mar;
    this.yawSum += yaw;
    this.pitchSum += pitch;
    this.n++;
  }

  get ready(): boolean {
    return this.n >= 10;
  }

  get neutralEAR(): number {
    return this.n > 0 ? this.earSum / this.n : 0.3;
  }

  get neutralMAR(): number {
    return this.n > 0 ? this.marSum / this.n : 0.2;
  }

  get neutralYaw(): number {
    return this.n > 0 ? this.yawSum / this.n : 0;
  }

  get neutralPitch(): number {
    return this.n > 0 ? this.pitchSum / this.n : 0;
  }

  /** Adaptive closed-eye threshold = a fraction of the driver's own open-eye EAR. */
  closedThreshold(fraction = 0.6): number {
    return this.neutralEAR * fraction;
  }

  reset(): void {
    this.earSum = this.marSum = this.yawSum = this.pitchSum = 0;
    this.n = 0;
  }
}

/** Relative eye closure in [0,1]: 0 = fully open (at baseline), 1 = fully closed. */
export function relativeEyeClosure(ear: number, baselineEAR: number): number {
  if (baselineEAR <= 1e-6) return 0;
  return Math.min(1, Math.max(0, 1 - ear / baselineEAR));
}
