/**
 * Monocular metric-scale recovery (round 82). A single-camera depth map is scale-ambiguous: it
 * gives *relative* depth, not metres. We recover the scale factor from a known real-world
 * reference — e.g. a calibration object at a known distance, the camera mount height vs the
 * ground row, or the standard lane width — then smooth it over time. Pure + testable.
 */

/** Scale = knownMetres / relativeDepth, so metric = relative · scale. */
export function scaleByKnownObject(relativeDepth: number, knownMeters: number): number {
  if (relativeDepth <= 1e-9) return 0;
  return knownMeters / relativeDepth;
}

/**
 * Recover scale from the camera mount height. For a downward-looking forward camera, the
 * relative depth sampled at the road row directly below the horizon corresponds to a known
 * ground distance derived from camera height and pitch; we pass that ground distance in.
 */
export function scaleFromGroundSample(relativeDepthAtGround: number, groundDistanceM: number): number {
  return scaleByKnownObject(relativeDepthAtGround, groundDistanceM);
}

/** Apply a recovered scale to a single relative-depth value. */
export function metricFromRelative(relative: number, scale: number): number {
  return relative * scale;
}

/**
 * EMA estimator for the metric scale — calibration samples are noisy, so we smooth them and
 * ignore non-positive/garbage observations. `value` is the current best scale estimate.
 */
export class MetricScaleEstimator {
  private scale = 0;
  private initialized = false;
  constructor(private readonly alpha = 0.2) {}

  update(observedScale: number): number {
    if (!(observedScale > 0) || !Number.isFinite(observedScale)) return this.scale;
    if (!this.initialized) {
      this.scale = observedScale;
      this.initialized = true;
    } else {
      const a = Math.min(1, Math.max(0, this.alpha));
      this.scale += a * (observedScale - this.scale);
    }
    return this.scale;
  }

  get value(): number {
    return this.scale;
  }

  get ready(): boolean {
    return this.initialized;
  }

  reset(): void {
    this.scale = 0;
    this.initialized = false;
  }
}
