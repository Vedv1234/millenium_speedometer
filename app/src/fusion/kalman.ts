/**
 * A small 1-D Kalman filter on speed. This is the ALWAYS-AVAILABLE baseline that makes
 * the speedometer work even with no ML model loaded, and the honest comparison point
 * that lets us show the ML fusion actually adds value (rather than "learning random").
 *
 * State: speed (m/s). Prediction uses measured longitudinal acceleration (from the IMU,
 * projected onto the motion direction) as the control input; correction uses GPS speed
 * with a measurement variance derived from reported GPS accuracy.
 */
export class SpeedKalman {
  private x = 0; // speed estimate (m/s)
  private p = 1; // estimate variance
  private readonly qBase = 0.2; // process noise baseline
  private scale = 1; // process-noise multiplier, tuned per transport mode (feature 5)

  /** Adaptive smoothing: smaller scale = smoother (e.g. still/walk), larger = responsive. */
  setProcessScale(scale: number): void {
    this.scale = Math.max(0.1, scale);
  }

  /** Predict forward by dt seconds using longitudinal accel (m/s^2). */
  predict(accelLong: number, dtSec: number): number {
    if (dtSec <= 0) return this.x;
    this.x = Math.max(0, this.x + accelLong * dtSec);
    // process noise grows with dt and with acceleration magnitude (more uncertainty)
    this.p += (this.qBase * this.scale + Math.abs(accelLong) * 0.1) * dtSec;
    return this.x;
  }

  /** Correct with a GPS speed measurement (m/s) given its accuracy (m). */
  update(gpsSpeed: number, accuracyM: number | null): number {
    // Map horizontal accuracy to a speed measurement variance heuristically.
    const acc = accuracyM ?? 15;
    const r = Math.max(0.25, (acc / 5) ** 2);
    const k = this.p / (this.p + r);
    this.x = this.x + k * (gpsSpeed - this.x);
    this.p = (1 - k) * this.p;
    return Math.max(0, this.x);
  }

  get speed(): number {
    return Math.max(0, this.x);
  }

  reset(speed = 0): void {
    this.x = speed;
    this.p = 1;
  }
}

/**
 * Estimate longitudinal (forward) acceleration magnitude from a raw accel sample by
 * removing gravity. Without orientation we can't isolate the true forward axis, so we
 * use the deviation of total acceleration from 1g as a proxy for motion intensity.
 * Signed direction is unknowable from accel alone, so the Kalman uses it as magnitude
 * and leans on GPS for the actual trend.
 */
export function motionIntensity(ax: number, ay: number, az: number): number {
  const mag = Math.sqrt(ax * ax + ay * ay + az * az);
  return Math.abs(mag - 9.80665);
}
