import { Box, iou, blendBox, toCenter } from './boxes';
import { Detection } from './detect';

/**
 * IoU-based multi-object tracker (round 80). Per-frame detections flicker; tracking gives
 * each sign a stable identity across frames, smooths its box, votes on its class, and ages
 * out stale tracks. A track is only "confirmed" after a few hits, which rejects spurious
 * single-frame detections. Pure + testable.
 */
export interface Track {
  id: number;
  box: Box; // EMA-smoothed
  classIndex: number; // majority-voted
  score: number;
  hits: number; // total matched detections
  age: number; // frames since created
  timeSinceUpdate: number; // frames since last matched
  confirmed: boolean;
}

export interface TrackerOpts {
  iouThresh: number; // min IoU to associate a detection to a track
  maxAge: number; // drop a track after this many missed frames
  minHits: number; // hits needed before a track is "confirmed"
  smoothing: number; // EMA alpha for the box
}

const DEFAULTS: TrackerOpts = { iouThresh: 0.3, maxAge: 8, minHits: 3, smoothing: 0.5 };

export class IoUTracker {
  private tracks: Track[] = [];
  private nextId = 1;
  private classVotes = new Map<number, Map<number, number>>(); // trackId -> class -> count
  private opts: TrackerOpts;

  constructor(opts: Partial<TrackerOpts> = {}) {
    this.opts = { ...DEFAULTS, ...opts };
  }

  /** Advance one frame with the current detections; returns confirmed, live tracks. */
  update(detections: Detection[]): Track[] {
    // Greedy association: highest-IoU pairs first.
    const pairs: { d: number; t: number; iou: number }[] = [];
    detections.forEach((det, di) => {
      this.tracks.forEach((trk, ti) => {
        const ov = iou(det.box, trk.box);
        if (ov >= this.opts.iouThresh) pairs.push({ d: di, t: ti, iou: ov });
      });
    });
    pairs.sort((a, b) => b.iou - a.iou);

    const usedDet = new Set<number>();
    const usedTrk = new Set<number>();
    for (const p of pairs) {
      if (usedDet.has(p.d) || usedTrk.has(p.t)) continue;
      usedDet.add(p.d);
      usedTrk.add(p.t);
      this.applyMatch(this.tracks[p.t], detections[p.d]);
    }

    // Unmatched detections -> new tracks.
    detections.forEach((det, di) => {
      if (!usedDet.has(di)) this.createTrack(det);
    });

    // Age unmatched tracks; drop the stale ones.
    this.tracks.forEach((trk, ti) => {
      trk.age++;
      if (!usedTrk.has(ti)) trk.timeSinceUpdate++;
    });
    this.tracks = this.tracks.filter((t) => {
      const keep = t.timeSinceUpdate <= this.opts.maxAge;
      if (!keep) this.classVotes.delete(t.id);
      return keep;
    });

    return this.tracks.filter((t) => t.confirmed);
  }

  private applyMatch(trk: Track, det: Detection): void {
    trk.box = blendBox(trk.box, det.box, this.opts.smoothing);
    trk.score = trk.score + this.opts.smoothing * (det.score - trk.score);
    trk.hits++;
    trk.timeSinceUpdate = 0;
    if (trk.hits >= this.opts.minHits) trk.confirmed = true;
    trk.classIndex = this.vote(trk.id, det.classIndex);
  }

  private createTrack(det: Detection): void {
    const id = this.nextId++;
    this.classVotes.set(id, new Map([[det.classIndex, 1]]));
    this.tracks.push({
      id,
      box: det.box,
      classIndex: det.classIndex,
      score: det.score,
      hits: 1,
      age: 0,
      timeSinceUpdate: 0,
      confirmed: this.opts.minHits <= 1,
    });
  }

  private vote(trackId: number, classIndex: number): number {
    const votes = this.classVotes.get(trackId) ?? new Map<number, number>();
    votes.set(classIndex, (votes.get(classIndex) ?? 0) + 1);
    this.classVotes.set(trackId, votes);
    let best = classIndex;
    let max = 0;
    for (const [c, n] of votes) if (n > max) { max = n; best = c; }
    return best;
  }

  get all(): Track[] {
    return this.tracks.slice();
  }

  reset(): void {
    this.tracks = [];
    this.classVotes.clear();
    this.nextId = 1;
  }
}

/** Pick the most prominent (largest, closest) confirmed track — the sign to act on. */
export function primaryTrack(tracks: Track[]): Track | null {
  if (tracks.length === 0) return null;
  return tracks.reduce((best, t) => {
    const ta = toCenter(t.box).w * toCenter(t.box).h;
    const ba = toCenter(best.box).w * toCenter(best.box).h;
    return ta > ba ? t : best;
  });
}
