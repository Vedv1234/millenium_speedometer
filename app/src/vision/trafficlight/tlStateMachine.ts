/**
 * Traffic-light temporal state machine (round 86). Debounces flicker and enforces legal signal
 * transitions (green→amber→red→green) so a single bad frame can't flip the state; an illegal jump
 * (e.g. green→red) is held until the new state persists past the debounce. Pure + testable.
 */
import { TLState } from './tlConfig';

const LEGAL_NEXT: Record<TLState, TLState[]> = {
  green: ['green', 'amber', 'off'],
  amber: ['amber', 'red', 'off'],
  red: ['red', 'green', 'amber', 'off'], // some lights flash amber, or red→red+amber→green
  off: ['off', 'red', 'amber', 'green'],
};

export interface TLUpdate {
  state: TLState;
  stableMs: number;
  justChanged: boolean;
}

export class TrafficLightTracker {
  private state: TLState = 'off';
  private since = 0;
  private candidate: TLState | null = null;
  private candidateSince = 0;

  constructor(private readonly debounceMs = 300) {}

  update(observed: TLState, t: number): TLUpdate {
    if (observed === this.state) {
      this.candidate = null;
      return { state: this.state, stableMs: t - this.since, justChanged: false };
    }
    // Track a pending change; only commit once it persists and (ideally) is a legal transition.
    if (observed !== this.candidate) {
      this.candidate = observed;
      this.candidateSince = t;
    }
    const legal = LEGAL_NEXT[this.state].includes(observed);
    const hold = legal ? this.debounceMs : this.debounceMs * 2; // illegal jumps need more evidence
    if (t - this.candidateSince >= hold) {
      this.state = observed;
      this.since = t;
      this.candidate = null;
      return { state: this.state, stableMs: 0, justChanged: true };
    }
    return { state: this.state, stableMs: t - this.since, justChanged: false };
  }

  get current(): TLState {
    return this.state;
  }

  reset(): void {
    this.state = 'off';
    this.since = 0;
    this.candidate = null;
  }
}
