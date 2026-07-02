import { LowPass } from './filters';

const G = 9.80665;

/**
 * Gravity estimation and gravity/linear-acceleration separation (round 78). Without
 * orientation the IMU's accel signal mixes gravity with motion. A slow per-axis low-pass
 * tracks the gravity vector; subtracting it yields linear acceleration. Projecting linear
 * accel onto the gravity direction splits vertical (bounce) from horizontal (travel)
 * motion — the horizontal component is what genuinely relates to changing speed. Real DSP.
 */
export interface AccelSplit {
  gravity: [number, number, number];
  linear: [number, number, number];
  vertical: number; // signed component along gravity (down positive)
  horizontal: number; // magnitude in the horizontal plane
}

export class GravityFilter {
  private gx: LowPass;
  private gy: LowPass;
  private gz: LowPass;

  /** alpha ~0.02 at 50 Hz isolates gravity (cutoff well below motion frequencies). */
  constructor(alpha = 0.02) {
    this.gx = new LowPass(alpha);
    this.gy = new LowPass(alpha);
    this.gz = new LowPass(alpha);
  }

  update(ax: number, ay: number, az: number): AccelSplit {
    const gravity: [number, number, number] = [this.gx.next(ax), this.gy.next(ay), this.gz.next(az)];
    const linear: [number, number, number] = [ax - gravity[0], ay - gravity[1], az - gravity[2]];
    const gmag = Math.hypot(...gravity) || G;
    const gu: [number, number, number] = [gravity[0] / gmag, gravity[1] / gmag, gravity[2] / gmag];
    const vertical = linear[0] * gu[0] + linear[1] * gu[1] + linear[2] * gu[2];
    const horizVec: [number, number, number] = [
      linear[0] - vertical * gu[0],
      linear[1] - vertical * gu[1],
      linear[2] - vertical * gu[2],
    ];
    return { gravity, linear, vertical, horizontal: Math.hypot(...horizVec) };
  }

  reset(): void {
    this.gx.reset();
    this.gy.reset();
    this.gz.reset();
  }
}

/** Linear-acceleration magnitude of a single sample after subtracting a known gravity vector. */
export function linearAccelMagnitude(ax: number, ay: number, az: number, gravity: [number, number, number]): number {
  return Math.hypot(ax - gravity[0], ay - gravity[1], az - gravity[2]);
}
