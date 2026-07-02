/**
 * Blink detection & rate (round 84). A small state machine: EAR below threshold for at least
 * `consecFrames` consecutive frames counts as one blink (on re-opening). Blink rate over a sliding
 * window is itself a drowsiness cue (rate rises then falls as micro-sleeps begin). Pure + testable.
 */
export interface BlinkEvent {
  blinked: boolean; // true on the frame a blink completes
  isClosed: boolean;
}

export class BlinkDetector {
  private belowCount = 0;
  private timestamps: number[] = [];

  constructor(private readonly earThreshold = 0.21, private readonly consecFrames = 2, private readonly windowMs = 60000) {}

  update(ear: number, t: number): BlinkEvent {
    const closed = ear < this.earThreshold;
    let blinked = false;
    if (closed) {
      this.belowCount++;
    } else {
      if (this.belowCount >= this.consecFrames) {
        blinked = true;
        this.timestamps.push(t);
      }
      this.belowCount = 0;
    }
    // Drop old blink timestamps outside the window.
    const cutoff = t - this.windowMs;
    while (this.timestamps.length && this.timestamps[0] < cutoff) this.timestamps.shift();
    return { blinked, isClosed: closed };
  }

  /** Blinks per minute over the sliding window. */
  blinkRatePerMin(now: number): number {
    const cutoff = now - this.windowMs;
    const recent = this.timestamps.filter((ts) => ts >= cutoff);
    return (recent.length / this.windowMs) * 60000;
  }

  reset(): void {
    this.belowCount = 0;
    this.timestamps = [];
  }
}
