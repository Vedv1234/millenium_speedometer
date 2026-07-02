/**
 * Driver-monitoring pipeline (round 84). Holds the stateful sub-monitors and, given the current
 * face landmarks + timestamp, produces a full assessment: EAR/MAR, blink rate, PERCLOS, yawns,
 * head pose, gaze, drowsiness score/level, distraction, and the hysteresis-smoothed attention
 * state. Per-driver baseline auto-calibrates the closed-eye threshold. Pure (no native deps) →
 * fully testable; the hook just feeds it landmarks.
 */
import { FaceLandmarks } from './landmarks';
import { avgEAR } from './eyeAspectRatio';
import { mouthAspectRatio, YawnDetector } from './yawn';
import { BlinkDetector } from './blink';
import { Perclos } from './perclos';
import { headPose, HeadPose } from './headPose';
import { estimateGaze, Gaze } from './gaze';
import { DistractionMonitor } from './distraction';
import { drowsinessScore, drowsinessLevel, DrowsinessLevel } from './drowsiness';
import { AttentionMonitor, Attention } from './attentionState';
import { faceQuality } from './faceQuality';
import { DriverBaseline } from './calibration';

export interface DriverAssessment {
  ear: number;
  mar: number;
  perclos: number;
  blinkRatePerMin: number;
  yawnCount: number;
  pose: HeadPose;
  gaze: Gaze;
  drowsiness: number;
  drowsinessLevel: DrowsinessLevel;
  distracted: boolean;
  attention: Attention;
  faceQuality: number;
}

export class DriverMonitor {
  readonly baseline = new DriverBaseline();
  private blink: BlinkDetector;
  private perclos = new Perclos();
  private yawn = new YawnDetector();
  private distraction = new DistractionMonitor();
  private attention = new AttentionMonitor();
  private yawnTimestamps: number[] = [];
  private startT: number | null = null;

  constructor(private readonly calibrateMs = 4000) {
    this.blink = new BlinkDetector();
  }

  update(f: FaceLandmarks | null, frameW: number, frameH: number, t: number): DriverAssessment {
    if (this.startT == null) this.startT = t;
    const quality = faceQuality(f, frameW, frameH);

    if (!f || !quality.present || !quality.sizeOk) {
      const attention = this.attention.update({ facePresent: false, drowsiness: 'alert', distracted: false }, t);
      return blank(attention, quality.score);
    }

    const ear = avgEAR(f);
    const mar = mouthAspectRatio(f.mouth);
    const pose = headPose(f);
    const gaze = estimateGaze(f, pose);

    // Calibrate the per-driver baseline during the opening calm window.
    if (t - (this.startT ?? t) < this.calibrateMs) {
      this.baseline.addSample(ear, mar, pose.yaw, pose.pitch);
    }

    const perclos = this.perclos.update(ear, t);
    const blinkEvt = this.blink.update(ear, t);
    void blinkEvt;
    const blinkRate = this.blink.blinkRatePerMin(t);
    const yawnEvt = this.yawn.update(mar);
    if (yawnEvt.completed) this.yawnTimestamps.push(t);
    const yawnRate = this.yawnRatePerMin(t);

    const score = drowsinessScore({ perclos, blinkRatePerMin: blinkRate, yawnRatePerMin: yawnRate });
    const level = drowsinessLevel(score);
    const dist = this.distraction.update(pose, gaze, t);
    const attention = this.attention.update({ facePresent: true, drowsiness: level, distracted: dist.distracted }, t);

    return {
      ear,
      mar,
      perclos,
      blinkRatePerMin: blinkRate,
      yawnCount: this.yawn.yawnCount,
      pose,
      gaze,
      drowsiness: score,
      drowsinessLevel: level,
      distracted: dist.distracted,
      attention,
      faceQuality: quality.score,
    };
  }

  private yawnRatePerMin(now: number): number {
    const windowMs = 120000;
    this.yawnTimestamps = this.yawnTimestamps.filter((ts) => ts >= now - windowMs);
    return (this.yawnTimestamps.length / windowMs) * 60000;
  }

  reset(): void {
    this.baseline.reset();
    this.blink.reset();
    this.perclos.reset();
    this.yawn.reset();
    this.distraction.reset();
    this.attention.reset();
    this.yawnTimestamps = [];
    this.startT = null;
  }
}

function blank(attention: Attention, quality: number): DriverAssessment {
  return {
    ear: 0,
    mar: 0,
    perclos: 0,
    blinkRatePerMin: 0,
    yawnCount: 0,
    pose: { yaw: 0, pitch: 0, roll: 0 },
    gaze: { x: 0, y: 0, fromIris: false },
    drowsiness: 0,
    drowsinessLevel: 'alert',
    distracted: false,
    attention,
    faceQuality: quality,
  };
}
