/**
 * Compass / heading fusion (round 78). Pure + testable.
 *
 * A raw magnetometer heading is only correct when the phone is flat; tilt-compensation uses
 * the accelerometer (gravity) to project the magnetic field onto the true horizontal plane.
 * Gyro yaw-rate integration provides short-term heading between magnetometer updates. Both
 * feed dead-reckoning during GPS dropouts.
 */

/** Normalize degrees to [0, 360). */
export function normalizeDeg(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/** Smallest signed difference a-b in degrees, within [-180, 180]. */
export function headingDelta(a: number, b: number): number {
  let d = normalizeDeg(a) - normalizeDeg(b);
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

/**
 * Tilt-compensated heading (degrees, 0 = magnetic north, clockwise) from accelerometer
 * (gravity, m/s^2) and magnetometer (µT, any consistent unit) readings.
 */
export function tiltCompensatedHeading(
  ax: number, ay: number, az: number,
  mx: number, my: number, mz: number
): number {
  const norm = Math.hypot(ax, ay, az) || 1;
  const gx = ax / norm, gy = ay / norm, gz = az / norm;
  // Pitch and roll from gravity.
  const pitch = Math.asin(-gx);
  const roll = Math.atan2(gy, gz);
  // De-rotate the magnetic vector into the horizontal plane.
  const mxh = mx * Math.cos(pitch) + mz * Math.sin(pitch);
  const myh =
    mx * Math.sin(roll) * Math.sin(pitch) + my * Math.cos(roll) - mz * Math.sin(roll) * Math.cos(pitch);
  return normalizeDeg((Math.atan2(-myh, mxh) * 180) / Math.PI);
}

/**
 * Integrate gyro yaw-rate (rad/s) over dt to advance a heading estimate, optionally nudged
 * back toward a magnetometer reference with a complementary weight (0 = pure gyro,
 * 1 = pure mag).
 */
export function integrateYaw(
  currentDeg: number,
  yawRateRadS: number,
  dtSec: number,
  magRefDeg?: number,
  magWeight = 0.02
): number {
  const gyroDeg = normalizeDeg(currentDeg + (yawRateRadS * 180 / Math.PI) * dtSec);
  if (magRefDeg == null) return gyroDeg;
  return normalizeDeg(gyroDeg + magWeight * headingDelta(magRefDeg, gyroDeg));
}
