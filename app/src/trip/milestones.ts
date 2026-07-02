/**
 * Distance-milestone tracker (feature 1): fires once each time a whole km/mi is crossed,
 * for spoken cues during a trip. Pure + stateful but deterministic, so it's unit-tested.
 */
export class MilestoneTracker {
  private lastMilestone = 0;
  private readonly unitM: number;

  constructor(units: 'kmh' | 'mph') {
    this.unitM = units === 'kmh' ? 1000 : 1609.344;
  }

  /** Returns the milestone number just crossed (1,2,…) or null if none. */
  update(distanceM: number): number | null {
    const milestone = Math.floor(distanceM / this.unitM);
    if (milestone > this.lastMilestone) {
      this.lastMilestone = milestone;
      return milestone;
    }
    return null;
  }

  reset(): void {
    this.lastMilestone = 0;
  }
}
