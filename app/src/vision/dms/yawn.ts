/**
 * Mouth Aspect Ratio & yawn detection (round 84). MAR mirrors EAR for the mouth: vertical lip
 * opening over horizontal width. A sustained high MAR is a yawn — a strong fatigue cue. Pure +
 * testable. Mouth is the 8-point outer lip [left, top-l, top, top-r, right, bot-r, bot, bot-l].
 */
import { Point, dist } from './landmarks';

export function mouthAspectRatio(mouth: Point[]): number {
  if (mouth.length < 8) return 0;
  const left = mouth[0];
  const right = mouth[4];
  const width = dist(left, right);
  if (width < 1e-9) return 0;
  // average of three vertical openings
  const v = (dist(mouth[1], mouth[7]) + dist(mouth[2], mouth[6]) + dist(mouth[3], mouth[5])) / 3;
  return v / width;
}

export class YawnDetector {
  private aboveCount = 0;
  private count = 0;

  constructor(private readonly marThreshold = 0.6, private readonly consecFrames = 8) {}

  /** Returns whether a yawn is currently in progress and increments the count on completion. */
  update(mar: number): { yawning: boolean; completed: boolean } {
    const yawning = mar >= this.marThreshold;
    let completed = false;
    if (yawning) {
      this.aboveCount++;
    } else {
      if (this.aboveCount >= this.consecFrames) {
        this.count++;
        completed = true;
      }
      this.aboveCount = 0;
    }
    return { yawning: this.aboveCount >= this.consecFrames, completed };
  }

  get yawnCount(): number {
    return this.count;
  }

  reset(): void {
    this.aboveCount = 0;
    this.count = 0;
  }
}
