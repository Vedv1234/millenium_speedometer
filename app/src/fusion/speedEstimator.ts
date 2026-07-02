import { GpsFix, ImuSample, SpeedEstimate, TransportMode } from '../types';
import { SpeedKalman, motionIntensity } from './kalman';
import { Models, buildSpeedContext } from '../ml/tflite';
import { buildWindow } from '../ml/windowing';
import { ModeSmoother } from '../ml/modeSmoother';
import { ResidualMonitor } from '../ml/residual';
import { OnlineBiasCorrector } from '../ml/biasCorrect';
import { isStationary } from '../ml/zupt';
import { isGpsOutlier } from '../ml/gpsQuality';
import { DriftMonitor } from '../ml/drift';
import meta from '../../assets/models/model_meta.json';

const GOOD_GPS_M = meta.speed.good_gps_accuracy_m;
const GPS_FRESH_MS = 2000; // GPS considered authoritative within this window
const GPS_DROPOUT_MS = 6000; // beyond this, lean fully on IMU/ML dead-reckoning

// Adaptive smoothing tables, keyed by HAR transport mode (feature 5).
// Process scale: lower = smoother. Max speed (m/s): plausible ceiling for the mode,
// used to clamp IMU/ML-derived speed (never fresh GPS, which is ground truth).
const MODE_PROCESS_SCALE: Record<TransportMode, number> = {
  still: 0.3,
  walk: 0.6,
  run: 0.9,
  bike: 1.2,
  vehicle: 1.6,
};
const MODE_MAX_MPS: Record<TransportMode, number> = {
  still: 1.5,
  walk: 3.5,
  run: 8,
  bike: 18,
  vehicle: Infinity,
};

/**
 * Central estimator that turns raw sensors into the number on the gauge.
 *
 * Logic (honest, not simulated):
 *  - Fresh, accurate GPS  -> Kalman-corrected GPS speed (GPS is ground truth).
 *  - GPS stale/dropped     -> ML fusion model propagates speed from IMU motion,
 *                             gated by the predicted transport mode; Kalman runs in
 *                             parallel and is used if the ML model isn't loaded.
 *  - HAR model always provides the transport-mode badge.
 */
export class SpeedEstimator {
  private kalman = new SpeedKalman();
  private lastTick = 0;
  private lastGoodGpsSpeed = 0;
  private lastGpsTime = 0;
  private mode: TransportMode = 'still';
  private modeConfidence = 0;
  private lastRawGps: number | null = null; // unfiltered device speed (overlay)
  private lastMl: number | null = null; // last (bias-corrected) ML estimate (overlay)
  private rawMl: number | null = null; // raw ML estimate before online correction
  private modeSource: 'tflite' | 'heuristic' = 'heuristic';
  private smoother = new ModeSmoother(); // round 77: stabilizes the mode badge
  private residual = new ResidualMonitor(); // round 77: ML-vs-GPS quality monitor
  private corrector = new OnlineBiasCorrector(); // round 77: online ML bias/gain correction
  private drift = new DriftMonitor(); // round 78: train/serve-skew monitor
  private gpsLastFix: GpsFix | null = null; // round 78: for outlier rejection
  private rejectedFixes = 0;
  private adaptive = true;
  private modeOverride: TransportMode | null = null;
  private manualScale: number | null = null; // null = use adaptive per-mode scale

  constructor(private models: Models) {}

  /** Toggle HAR-mode-gated smoothing + speed clamps (feature 5). */
  setAdaptive(on: boolean): void {
    this.adaptive = on;
  }

  /** Manual smoothing strength (feature 16). 'auto' defers to the per-mode adaptive scale. */
  setSmoothing(level: 'auto' | 'low' | 'med' | 'high'): void {
    this.manualScale = level === 'auto' ? null : level === 'low' ? 0.3 : level === 'med' ? 0.8 : 1.6;
  }

  /** Force the transport mode, overriding the HAR classifier (feature 11). null = auto. */
  setModeOverride(mode: TransportMode | null): void {
    this.modeOverride = mode;
  }

  /** Call on every GPS fix. */
  onGps(fix: GpsFix): void {
    // Round 78: reject "teleport" fixes (multipath glitches) before they corrupt the
    // Kalman state and the ML residual/bias learning. The last accepted fix stays the
    // reference so a single glitch can't strand us.
    if (this.gpsLastFix && isGpsOutlier(this.gpsLastFix, fix)) {
      this.rejectedFixes++;
      return;
    }
    this.gpsLastFix = fix;
    if (fix.hasSpeed && fix.speedMps != null) this.lastRawGps = fix.speedMps;
    if (fix.hasSpeed && fix.speedMps != null && (fix.accuracyM ?? 999) <= GOOD_GPS_M) {
      this.kalman.update(fix.speedMps, fix.accuracyM);
      this.lastGoodGpsSpeed = fix.speedMps;
      this.lastGpsTime = fix.t;
    } else if (fix.hasSpeed && fix.speedMps != null) {
      // usable but noisy fix: still correct, but with larger measurement variance
      this.kalman.update(fix.speedMps, fix.accuracyM);
      this.lastGpsTime = fix.t;
    }
  }

  /**
   * Call on the render/estimation tick (e.g. 4-10 Hz) with the latest IMU buffer.
   * Returns the speed to display plus mode + provenance.
   */
  tick(now: number, imuBuffer: ImuSample[]): SpeedEstimate {
    const dt = this.lastTick ? (now - this.lastTick) / 1000 : 0;
    this.lastTick = now;

    // Kalman prediction step from latest IMU motion intensity (always runs).
    const last = imuBuffer[imuBuffer.length - 1];
    if (last && dt > 0) {
      this.kalman.predict(motionIntensity(last.ax, last.ay, last.az) * directionHint(imuBuffer), dt);
    }

    const window = buildWindow(imuBuffer, now);

    // Round 78: zero-velocity update + data-drift monitoring while a full window exists.
    if (window) {
      this.drift.addWindow(window);
      if (isStationary(window)) {
        // Device is demonstrably still — clear any accumulated dead-reckoning drift.
        this.kalman.reset(0);
      }
    }

    // Mode classification (HAR) — updates the badge whenever a full window exists.
    // Raw predictions are run through the temporal smoother (round 77) so the badge
    // doesn't flicker between adjacent classes.
    if (window) {
      const cls = this.models.classifyMode(window);
      if (cls) {
        this.modeSource = cls.source;
        this.mode = this.smoother.push(cls.mode, cls.confidence);
        this.modeConfidence = cls.confidence;
      }
    }
    // Manual override wins over the classifier when set (feature 11).
    if (this.modeOverride) {
      this.mode = this.modeOverride;
      this.modeConfidence = 1;
    }
    // Smoothing: manual override (feature 16) wins; else adaptive per-mode scale (feature 5).
    if (this.manualScale != null) this.kalman.setProcessScale(this.manualScale);
    else if (this.adaptive) this.kalman.setProcessScale(MODE_PROCESS_SCALE[this.mode]);

    const gpsAge = now - this.lastGpsTime;

    // Always run the ML fusion model when a full window exists, so the overlay can
    // compare it against GPS/Kalman even while GPS is healthy.
    if (window) {
      const ctx = buildSpeedContext(this.lastGoodGpsSpeed, gpsAge / 1000, this.mode);
      this.rawMl = this.models.estimateSpeed(window, ctx);
      // Apply the online bias/gain correction learned from past GPS-vs-ML residuals.
      this.lastMl = this.rawMl != null ? this.corrector.apply(this.rawMl) : null;
    } else {
      this.rawMl = null;
      this.lastMl = null;
    }

    if (gpsAge <= GPS_FRESH_MS && this.lastGpsTime > 0) {
      // GPS is ground truth: train the residual monitor + bias corrector (round 77).
      if (this.rawMl != null) {
        this.residual.add(this.lastGoodGpsSpeed, this.rawMl, this.kalman.speed);
        this.corrector.observe(this.rawMl, this.lastGoodGpsSpeed);
      }
      return this.emit(this.kalman.speed, 'gps', gpsAge);
    }

    // GPS is stale: use the ML fusion model for dead-reckoning if available.
    if (this.lastMl != null) {
      // Beyond full dropout horizon trust ML fully; before that, blend with Kalman.
      const w = Math.min(1, gpsAge / GPS_DROPOUT_MS);
      const blended = this.clampForMode(w * this.lastMl + (1 - w) * this.kalman.speed);
      // Keep Kalman anchored to the fused value so it doesn't drift.
      this.kalman.reset(blended);
      return this.emit(blended, 'fusion', gpsAge);
    }

    // No ML available -> Kalman baseline.
    return this.emit(this.clampForMode(this.kalman.speed), this.lastGpsTime > 0 ? 'kalman' : 'idle', gpsAge);
  }

  /**
   * Clamp an IMU/ML-derived speed to a plausible ceiling for the detected mode. Only
   * applied when adaptive smoothing is on and the classifier is reasonably confident, so
   * a misclassification can't wrongly cap a genuine speed. Never applied to fresh GPS.
   */
  private clampForMode(speed: number): number {
    if (!this.adaptive || this.modeConfidence < 0.5) return speed;
    return Math.min(speed, MODE_MAX_MPS[this.mode]);
  }

  /**
   * Live ML diagnostics for the Speedometer overlay (round 77): which classifier ran, the
   * online bias-correction parameters, and the ML-vs-Kalman residual verdict that proves
   * whether the learned model is actually beating the baseline.
   */
  diagnostics() {
    return {
      modeSource: this.modeSource,
      rawMlMps: this.rawMl,
      corrector: this.corrector.parameters,
      mlResidual: this.residual.mlStats,
      baselineResidual: this.residual.baselineStats,
      verdict: this.residual.verdict(),
      drift: this.drift.report(),
      rejectedFixes: this.rejectedFixes,
    };
  }

  private emit(speedMps: number, source: SpeedEstimate['source'], gpsAge: number): SpeedEstimate {
    return {
      speedMps: Math.max(0, speedMps),
      source,
      mode: this.mode,
      modeConfidence: this.modeConfidence,
      gpsAgeMs: gpsAge,
      rawGpsMps: this.lastRawGps,
      kalmanMps: this.kalman.speed,
      mlMps: this.lastMl,
      modeSource: this.modeSource,
    };
  }
}

/**
 * Accel alone can't tell accelerate-vs-brake. We bias the sign toward deceleration when
 * motion intensity is low (likely coasting/stopping) and acceleration otherwise. GPS
 * corrections dominate whenever available, so this only shapes short dropout behavior.
 */
function directionHint(buf: ImuSample[]): number {
  if (buf.length < 4) return 0;
  const recent = buf.slice(-4);
  const avg =
    recent.reduce((s, p) => s + motionIntensity(p.ax, p.ay, p.az), 0) / recent.length;
  return avg < 0.3 ? -1 : 1;
}
