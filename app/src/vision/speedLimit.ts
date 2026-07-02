import { limitForIndex, isEndOfLimitSign, isSpeedLimitSign } from './signLabels';
import { mpsToDisplay } from '../trip/geo';

/**
 * Active speed-limit tracking + overspeed evaluation (round 79). Consumes stabilized sign
 * detections to maintain the current posted limit (end-of-limit signs clear it; limits go
 * stale after a timeout with no new sign) and compares it to the live speed. Pure +
 * testable. Sign numbers are in the region's own unit, which matches the user's display
 * unit, so the limit value is compared directly against the displayed speed.
 */
export type Severity = 'ok' | 'warn' | 'danger';

export interface OverspeedResult {
  over: boolean;
  speedDisplay: number; // current speed in display units
  limit: number; // posted limit (display units)
  overBy: number; // display units above the limit (0 when under)
  ratio: number; // speed / limit
  severity: Severity;
}

export function evaluateOverspeed(
  currentSpeedMps: number,
  limit: number,
  units: 'kmh' | 'mph',
  warnTol = 0.0,
  dangerTol = 0.1
): OverspeedResult {
  const speedDisplay = mpsToDisplay(currentSpeedMps, units);
  const ratio = limit > 0 ? speedDisplay / limit : 0;
  const over = ratio > 1 + warnTol;
  let severity: Severity = 'ok';
  if (ratio > 1 + dangerTol) severity = 'danger';
  else if (over) severity = 'warn';
  return {
    over,
    speedDisplay,
    limit,
    overBy: Math.max(0, speedDisplay - limit),
    ratio,
    severity,
  };
}

export class SpeedLimitTracker {
  private limit: number | null = null;
  private since = 0;

  /** `staleMs`: drop the limit if no confirming sign is seen for this long. */
  constructor(private staleMs = 300000) {}

  /**
   * Feed a stabilized class index (from TemporalVoter) at time `nowMs`. Returns the active
   * limit afterward. Pass null when there's no confident detection (leaves state unchanged
   * apart from staleness).
   */
  update(classIndex: number | null, nowMs: number): number | null {
    if (classIndex != null) {
      if (isEndOfLimitSign(classIndex)) {
        this.limit = null;
      } else if (isSpeedLimitSign(classIndex)) {
        this.limit = limitForIndex(classIndex);
        this.since = nowMs;
      }
      // stop / no_entry / other: don't change the active limit.
    }
    return this.currentLimit(nowMs);
  }

  /** Active limit, or null if none / gone stale. */
  currentLimit(nowMs: number): number | null {
    if (this.limit == null) return null;
    if (nowMs - this.since > this.staleMs) return null;
    return this.limit;
  }

  reset(): void {
    this.limit = null;
    this.since = 0;
  }
}
