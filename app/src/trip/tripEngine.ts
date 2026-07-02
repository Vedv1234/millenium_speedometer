import { GpsFix, ImuSample, RoutePoint, HarshEvent, Trip, TransportMode, MODES, TripSplit, OverspeedEvent, Waypoint, WaypointKind } from '../types';
import { haversineM } from './geo';
import { HarshEventDetector, smoothnessScore } from './harshEvents';

/**
 * Accumulates a live trip (feature 1): distance via GPS integration, duration, max/avg
 * speed, route polyline, harsh events and dominant transport mode. Designed to be fed
 * GPS fixes and IMU samples, and to auto start/stop based on sustained movement.
 */
export interface TripSnapshot {
  startMs: number;
  route: RoutePoint[];
  harsh: HarshEvent[];
  splits: TripSplit[];
  overspeed: OverspeedEvent[];
  modeCounts: [TransportMode, number][];
  waypoints: Waypoint[];
  distanceM: number;
  maxSpeed: number;
  speedSum: number;
  movingSamples: number;
  elevationGainM: number;
  lastT: number;
}

const MOVING_MPS = 0.8; // above this we count time toward the moving average
const AUTO_START_MPS = 1.5; // sustained speed to auto-begin a trip
const AUTO_STOP_MS = 90_000; // stationary this long -> auto-end

export class TripEngine {
  private route: RoutePoint[] = [];
  private harsh: HarshEvent[] = [];
  private splits: TripSplit[] = [];
  private overspeed: OverspeedEvent[] = [];
  private waypoints: Waypoint[] = [];
  private lastOverspeedT = 0;
  private detector = new HarshEventDetector();
  private modeCounts = new Map<TransportMode, number>();
  private last: GpsFix | null = null;
  private startMs = 0;
  private movingMs = 0;
  private distanceM = 0;
  private maxSpeed = 0;
  private speedSum = 0;
  private movingSamples = 0;
  private lastMovingMs = 0;
  private elevationGainM = 0;
  private lastAlt: number | null = null;
  private lastFixT = 0; // newest fix timestamp seen (for background dedup)
  private autoStopMs = AUTO_STOP_MS;
  active = false;
  paused = false;

  /** Configure the idle timeout before auto-stop (feature 12). */
  setAutoStopMs(ms: number): void {
    this.autoStopMs = Math.max(10_000, ms);
  }

  start(now: number): void {
    this.route = [];
    this.harsh = [];
    this.splits = [];
    this.overspeed = [];
    this.waypoints = [];
    this.lastOverspeedT = 0;
    this.detector = new HarshEventDetector();
    this.modeCounts.clear();
    this.last = null;
    this.startMs = now;
    this.movingMs = 0;
    this.distanceM = 0;
    this.maxSpeed = 0;
    this.speedSum = 0;
    this.movingSamples = 0;
    this.lastMovingMs = now;
    this.elevationGainM = 0;
    this.lastAlt = null;
    this.lastFixT = 0;
    this.active = true;
    this.paused = false;
  }

  /** Mark a lap/split at the current distance + elapsed time (feature 4). */
  markLap(now: number): TripSplit | null {
    if (!this.active) return null;
    const split = { t: now, distanceM: this.distanceM, elapsedMs: now - this.startMs };
    this.splits.push(split);
    return split;
  }

  /** Mark a point of interest at the current position (round 43). */
  markWaypoint(kind: WaypointKind, fix: GpsFix, note?: string): Waypoint | null {
    if (!this.active) return null;
    const wp: Waypoint = { t: fix.t, lat: fix.lat, lon: fix.lon, kind, note };
    this.waypoints.push(wp);
    return wp;
  }

  /** Record an over-limit episode (feature 12), throttled to one per 3s. */
  noteOverspeed(now: number, speedMps: number, limitMps: number): void {
    if (!this.active || this.paused) return;
    if (now - this.lastOverspeedT < 3000) return;
    this.lastOverspeedT = now;
    this.overspeed.push({ t: now, speedMps, limitMps });
  }

  /** Manual pause/resume (feature 10): freezes accumulation without ending the trip. */
  pause(): void {
    this.paused = true;
  }
  resume(now: number): void {
    this.paused = false;
    this.lastMovingMs = now; // don't auto-stop immediately on resume
  }

  onGps(fix: GpsFix, speedMps: number, mode: TransportMode): void {
    if (!this.active || this.paused) return;
    if (fix.t <= this.lastFixT) return; // already counted (e.g. background dedup)
    this.lastFixT = fix.t;
    if (this.last) {
      const d = haversineM(this.last.lat, this.last.lon, fix.lat, fix.lon);
      // ignore sub-accuracy jitter so a parked phone doesn't accrue phantom distance
      if (d > Math.max(2, (fix.accuracyM ?? 5) * 0.5)) this.distanceM += d;
    }
    // Elevation gain: only count rises beyond GPS vertical noise (~3m).
    if (fix.altitudeM != null) {
      if (this.lastAlt != null && fix.altitudeM - this.lastAlt > 3) {
        this.elevationGainM += fix.altitudeM - this.lastAlt;
      }
      this.lastAlt = fix.altitudeM;
    }
    this.last = fix;
    this.route.push({ t: fix.t, lat: fix.lat, lon: fix.lon, speedMps, alt: fix.altitudeM });
    this.maxSpeed = Math.max(this.maxSpeed, speedMps);
    if (speedMps > MOVING_MPS) {
      this.speedSum += speedMps;
      this.movingSamples++;
      this.lastMovingMs = fix.t;
    }
    this.modeCounts.set(mode, (this.modeCounts.get(mode) ?? 0) + 1);
  }

  /**
   * Merge fixes collected by the background location task (feature 1) into the trip.
   * Idempotent by timestamp, so points already seen in the foreground are skipped.
   */
  ingestBackground(fixes: GpsFix[]): void {
    for (const f of fixes) {
      this.onGps(f, f.speedMps ?? 0, this.dominantMode());
    }
  }

  onImu(s: ImuSample): HarshEvent | null {
    if (!this.active || this.paused) return null;
    const ev = this.detector.push(s);
    if (ev) this.harsh.push(ev);
    return ev;
  }

  /** Returns true if the trip should auto-end (stationary too long). */
  shouldAutoStop(now: number): boolean {
    return this.active && !this.paused && now - this.lastMovingMs > this.autoStopMs;
  }

  /** True if a paused trip should auto-resume because movement resumed (feature 11). */
  shouldAutoResume(speedMps: number): boolean {
    return this.active && this.paused && speedMps > AUTO_START_MPS;
  }

  /** True if an active trip should auto-pause due to a short stationary period (feature 11). */
  shouldAutoPause(now: number): boolean {
    return this.active && !this.paused && now - this.lastMovingMs > 20_000;
  }

  get live() {
    return {
      distanceM: this.distanceM,
      maxSpeedMps: this.maxSpeed,
      avgSpeedMps: this.movingSamples ? this.speedSum / this.movingSamples : 0,
      durationMs: this.last ? this.last.t - this.startMs : 0,
      harshCount: this.harsh.length,
      elevationGainM: this.elevationGainM,
      altitudeM: this.lastAlt,
    };
  }

  finish(now: number): Trip | null {
    this.active = false;
    this.paused = false;
    if (this.route.length < 2) return null;
    // Use the last fix time so trailing idle/paused time isn't counted as trip duration.
    const durationMs = (this.last ? this.last.t : now) - this.startMs;
    return {
      id: `t_${this.startMs}`,
      startedUtc: new Date(this.startMs).toISOString(),
      endedUtc: new Date(now).toISOString(),
      durationMs,
      distanceM: this.distanceM,
      maxSpeedMps: this.maxSpeed,
      avgSpeedMps: this.movingSamples ? this.speedSum / this.movingSamples : 0,
      elevationGainM: this.elevationGainM,
      mode: this.dominantMode(),
      route: this.route,
      harshEvents: this.harsh,
      smoothnessScore: smoothnessScore(this.harsh, durationMs),
      splits: this.splits,
      overspeedEvents: this.overspeed,
      waypoints: this.waypoints.length ? this.waypoints : undefined,
    };
  }

  static shouldAutoStart(speedMps: number): boolean {
    return speedMps > AUTO_START_MPS;
  }

  /**
   * Serialize the in-progress trip so it survives an app kill (feature 13). Persisted
   * periodically; on next launch a snapshot is rebuilt and finalized into a saved trip.
   */
  snapshot(): TripSnapshot | null {
    if (!this.active || this.route.length < 2) return null;
    return {
      startMs: this.startMs,
      route: this.route,
      harsh: this.harsh,
      splits: this.splits,
      overspeed: this.overspeed,
      modeCounts: Array.from(this.modeCounts.entries()),
      waypoints: this.waypoints,
      distanceM: this.distanceM,
      maxSpeed: this.maxSpeed,
      speedSum: this.speedSum,
      movingSamples: this.movingSamples,
      elevationGainM: this.elevationGainM,
      lastT: this.last?.t ?? this.startMs,
    };
  }

  static restore(s: TripSnapshot): TripEngine {
    const e = new TripEngine();
    e.startMs = s.startMs;
    e.route = s.route;
    e.harsh = s.harsh;
    e.splits = s.splits;
    e.overspeed = s.overspeed;
    e.waypoints = s.waypoints ?? [];
    e.modeCounts = new Map(s.modeCounts);
    e.distanceM = s.distanceM;
    e.maxSpeed = s.maxSpeed;
    e.speedSum = s.speedSum;
    e.movingSamples = s.movingSamples;
    e.elevationGainM = s.elevationGainM;
    const lp = s.route[s.route.length - 1];
    e.last = lp
      ? { t: lp.t, lat: lp.lat, lon: lp.lon, speedMps: lp.speedMps, accuracyM: null, hasSpeed: lp.speedMps > 0, headingDeg: null, altitudeM: lp.alt }
      : null;
    e.active = true;
    return e;
  }

  private dominantMode(): TransportMode {
    let best: TransportMode = 'still';
    let max = -1;
    for (const m of MODES) {
      const c = this.modeCounts.get(m) ?? 0;
      if (c > max) {
        max = c;
        best = m;
      }
    }
    return best;
  }
}
