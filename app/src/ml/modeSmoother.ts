import { TransportMode } from '../types';

/**
 * Temporal smoothing of HAR predictions (round 77). Raw per-window classification flickers
 * between adjacent classes; users want a stable badge. This applies (a) a minimum
 * confidence gate, (b) a majority vote over a sliding history, and (c) dwell hysteresis so
 * the displayed mode only switches after the new mode persistently wins. Pure + testable.
 */
export interface SmootherOpts {
  historyLen: number; // window of recent predictions to vote over
  minConfidence: number; // ignore predictions below this confidence
  switchVotes: number; // votes the challenger needs before we switch
}

const DEFAULTS: SmootherOpts = { historyLen: 7, minConfidence: 0.4, switchVotes: 4 };

export class ModeSmoother {
  private history: TransportMode[] = [];
  private current: TransportMode = 'still';
  private opts: SmootherOpts;

  constructor(opts: Partial<SmootherOpts> = {}) {
    this.opts = { ...DEFAULTS, ...opts };
  }

  get mode(): TransportMode {
    return this.current;
  }

  /** Feed one raw prediction; returns the smoothed (displayed) mode. */
  push(mode: TransportMode, confidence: number): TransportMode {
    if (confidence < this.opts.minConfidence) return this.current; // too unsure to count
    this.history.push(mode);
    if (this.history.length > this.opts.historyLen) this.history.shift();

    // Tally votes in the recent window.
    const counts = new Map<TransportMode, number>();
    for (const m of this.history) counts.set(m, (counts.get(m) ?? 0) + 1);

    let challenger = this.current;
    let challengerVotes = counts.get(this.current) ?? 0;
    for (const [m, c] of counts) {
      if (m !== this.current && c > challengerVotes) {
        challenger = m;
        challengerVotes = c;
      }
    }
    if (challenger !== this.current && challengerVotes >= this.opts.switchVotes) {
      this.current = challenger;
    }
    return this.current;
  }

  reset(mode: TransportMode = 'still'): void {
    this.current = mode;
    this.history = [];
  }
}
