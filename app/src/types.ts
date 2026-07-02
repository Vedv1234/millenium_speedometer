/** Shared domain types for the speedometer + ML pipeline. */

export type TransportMode = 'still' | 'walk' | 'run' | 'bike' | 'vehicle';

export const MODES: TransportMode[] = ['still', 'walk', 'run', 'bike', 'vehicle'];

/** A single 6-axis IMU sample (SI units: m/s^2 and rad/s). */
export interface ImuSample {
  t: number; // ms since epoch
  ax: number;
  ay: number;
  az: number;
  gx: number;
  gy: number;
  gz: number;
}

/** A GPS fix as delivered by expo-location. speed is m/s, may be -1/null when unknown. */
export interface GpsFix {
  t: number; // ms since epoch
  lat: number;
  lon: number;
  speedMps: number | null; // device-reported Doppler speed
  accuracyM: number | null; // horizontal accuracy, lower = better
  hasSpeed: boolean;
  headingDeg: number | null; // course over ground, 0=N, clockwise; null if unknown
  altitudeM: number | null; // metres above sea level
}

/** Output of the fused speed estimator that drives the gauge. */
export interface SpeedEstimate {
  speedMps: number;
  source: 'gps' | 'fusion' | 'kalman' | 'idle';
  mode: TransportMode;
  modeConfidence: number;
  gpsAgeMs: number; // how stale the last GPS fix is
  // Per-source breakdown for the ML evaluation overlay (feature 6).
  rawGpsMps: number | null; // unfiltered device GPS speed
  kalmanMps: number; // classical baseline
  mlMps: number | null; // ML fusion model output (null when model absent/no window)
  modeSource?: 'tflite' | 'heuristic'; // round 77: which classifier produced the mode
}

/** A point along a recorded route. */
export interface RoutePoint {
  t: number;
  lat: number;
  lon: number;
  speedMps: number;
  alt: number | null; // altitude (m) for GPX export / elevation profile
}

/** A harsh driving event detected from the IMU during a trip (feature 5). */
export interface HarshEvent {
  t: number;
  kind: 'accel' | 'brake' | 'corner' | 'impact';
  magnitude: number; // m/s^2 peak
}

/** A completed trip with summary stats (features 1 & 2). */
export interface Trip {
  id: string;
  startedUtc: string;
  endedUtc: string;
  durationMs: number;
  distanceM: number;
  maxSpeedMps: number;
  avgSpeedMps: number; // moving average (excludes stationary time)
  elevationGainM: number; // cumulative positive altitude change
  mode: TransportMode; // dominant transport mode
  route: RoutePoint[];
  harshEvents: HarshEvent[];
  smoothnessScore: number; // 0..100, higher = smoother driving
  // user-editable metadata (features 1)
  name?: string;
  note?: string;
  favorite?: boolean;
  // round 5
  splits?: TripSplit[]; // lap markers (feature 4)
  overspeedEvents?: OverspeedEvent[]; // where the limit was exceeded (feature 12)
  tags?: string[]; // user-defined category tags (round 7, feature 11)
  photoUri?: string; // attached photo (round 8, feature 16)
  rating?: number; // 1–5 stars (round 12, feature 13)
  gearId?: string; // assigned gear (round 38)
  rpe?: number; // rate of perceived exertion 1–10 (round 38)
  weather?: WeatherKind; // logged weather (round 39)
  surface?: SurfaceKind; // logged surface (round 39)
  feeling?: number; // how the session felt, 1–5 (round 39)
  waypoints?: Waypoint[]; // marked points of interest along the route (round 43)
}

export type WaypointKind = 'photo' | 'water' | 'view' | 'hazard' | 'rest' | 'note';
export const WAYPOINT_KINDS: WaypointKind[] = ['photo', 'water', 'view', 'hazard', 'rest', 'note'];
export interface Waypoint {
  t: number; // ms epoch when marked
  lat: number;
  lon: number;
  kind: WaypointKind;
  note?: string;
}

export type WeatherKind = 'clear' | 'cloud' | 'rain' | 'snow' | 'wind' | 'hot';
export type SurfaceKind = 'road' | 'trail' | 'track' | 'treadmill';
export const WEATHERS: WeatherKind[] = ['clear', 'cloud', 'rain', 'snow', 'wind', 'hot'];
export const SURFACES: SurfaceKind[] = ['road', 'trail', 'track', 'treadmill'];

export interface TripSplit {
  t: number; // ms epoch when the lap was marked
  distanceM: number; // cumulative trip distance at the mark
  elapsedMs: number; // elapsed trip time at the mark
}

export interface OverspeedEvent {
  t: number;
  speedMps: number;
  limitMps: number;
}

/** A windowed training/inference example: [window_size, 6] raw IMU. */
export type ImuWindow = Float32Array; // length = window_size * 6, row-major [t][channel]

/** One recorded session uploaded for retraining. */
export interface SessionRecord {
  sessionId: string;
  startedUtc: string;
  modeLabel: TransportMode | null; // optional user-provided ground truth for HAR
  windows: RecordedWindow[];
}

export interface RecordedWindow {
  tStart: number;
  imu: number[]; // flattened [window_size*6], plain array for JSON
  gpsSpeedMps: number | null;
  gpsAccuracyM: number | null;
  gpsIsGood: boolean; // accuracy <= threshold -> usable as speed label
}
