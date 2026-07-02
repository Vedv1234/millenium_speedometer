/**
 * Ego-speed from optical flow (round 83). For a forward camera at a known mount height/pitch, the
 * apparent flow of the ground plane is proportional to vehicle speed; we lump the camera geometry
 * into a single metres-per-(px/frame) scale (recovered by calibration against GPS when it's good)
 * and report a speed. Yaw rotation also produces horizontal flow, so we subtract the gyro-induced
 * component first. This is the camera's independent speed source for the fusion layer. Pure + testable.
 */
import { Flow } from './lucasKanade';

/**
 * Remove the flow induced by camera yaw rotation: a yaw rate ω (rad/frame) shifts the image by
 * ≈ ω·focal pixels horizontally (and pitch by vertical), independent of depth. Subtract it so the
 * residual flow reflects translation only.
 */
export function compensateRotation(f: Flow, yawRatePerFrame: number, pitchRatePerFrame: number, focalPx: number): Flow {
  return { u: f.u - yawRatePerFrame * focalPx, v: f.v - pitchRatePerFrame * focalPx };
}

/**
 * Ego forward speed (m/s) from the ground-plane flow magnitude. `metersPerPxFrame` folds focal
 * length, camera height and pitch into one calibrated scale; speed = magnitude · scale · fps.
 */
export function egoSpeedFromFlow(groundFlowPxPerFrame: number, fps: number, metersPerPxFrame: number): number {
  return Math.max(0, groundFlowPxPerFrame) * metersPerPxFrame * fps;
}

/**
 * Recover the metres-per-px/frame scale from a trusted reference speed (e.g. good GPS): observing
 * `flowPxPerFrame` while truly travelling `refSpeedMps` gives scale = refSpeed / (flow · fps).
 */
export function calibrateFlowScale(flowPxPerFrame: number, fps: number, refSpeedMps: number): number {
  const denom = flowPxPerFrame * fps;
  return denom > 1e-6 ? refSpeedMps / denom : 0;
}
