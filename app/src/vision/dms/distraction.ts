/**
 * Distraction monitor (round 84). Sustained head-turn / off-road gaze beyond a threshold for
 * longer than `minDurationMs` is flagged as distraction (the "2-second glance" rule). Tracks how
 * long the driver has been looking away. Pure + testable.
 */
import { HeadPose } from './headPose';
import { Gaze, isLookingAway } from './gaze';

export interface DistractionState {
  distracted: boolean;
  awayMs: number; // continuous time looking away
}

export class DistractionMonitor {
  private awaySince: number | null = null;

  constructor(private readonly yawThreshold = 25, private readonly minDurationMs = 2000, private readonly gazeThreshold = 0.5) {}

  update(pose: HeadPose, gaze: Gaze, t: number): DistractionState {
    const away = Math.abs(pose.yaw) > this.yawThreshold || isLookingAway(gaze, this.gazeThreshold);
    if (away) {
      if (this.awaySince == null) this.awaySince = t;
    } else {
      this.awaySince = null;
    }
    const awayMs = this.awaySince == null ? 0 : Math.max(0, t - this.awaySince);
    return { distracted: awayMs >= this.minDurationMs, awayMs };
  }

  reset(): void {
    this.awaySince = null;
  }
}
