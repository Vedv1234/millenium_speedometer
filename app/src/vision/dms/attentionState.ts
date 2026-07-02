/**
 * Overall attention state machine (round 84) with hysteresis so the alert doesn't flicker. Folds
 * drowsiness level + distraction + face presence into one state, requiring a condition to persist
 * before switching and to clear before returning to attentive. Pure + testable.
 */
import { DrowsinessLevel } from './drowsiness';

export type Attention = 'no_face' | 'attentive' | 'distracted' | 'drowsy';

export interface AttentionInput {
  facePresent: boolean;
  drowsiness: DrowsinessLevel;
  distracted: boolean;
}

export class AttentionMonitor {
  private state: Attention = 'attentive';
  private pendingSince: number | null = null;
  private pending: Attention = 'attentive';

  constructor(private readonly holdMs = 800) {}

  private target(input: AttentionInput): Attention {
    if (!input.facePresent) return 'no_face';
    if (input.drowsiness === 'drowsy') return 'drowsy';
    if (input.distracted) return 'distracted';
    return 'attentive';
  }

  update(input: AttentionInput, t: number): Attention {
    const target = this.target(input);
    if (target === this.state) {
      this.pendingSince = null;
      return this.state;
    }
    // A change must persist for holdMs before it takes effect (hysteresis).
    if (target !== this.pending) {
      this.pending = target;
      this.pendingSince = t;
    } else if (this.pendingSince != null && t - this.pendingSince >= this.holdMs) {
      this.state = target;
      this.pendingSince = null;
    }
    return this.state;
  }

  get current(): Attention {
    return this.state;
  }

  reset(): void {
    this.state = 'attentive';
    this.pendingSince = null;
    this.pending = 'attentive';
  }
}
