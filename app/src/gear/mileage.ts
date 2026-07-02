import type { TripSummary } from '../storage/trips';
import type { Gear } from '../storage/gear';

/**
 * Gear mileage, wear and service status (features 1–4). Pure + testable.
 */

/** Total distance (m) recorded on a piece of gear, and the trip count. */
export function gearDistanceM(gearId: string, trips: TripSummary[]): { distanceM: number; trips: number } {
  let distanceM = 0, count = 0;
  for (const t of trips) {
    if (t.gearId === gearId) { distanceM += t.distanceM; count += 1; }
  }
  return { distanceM: Math.round(distanceM), trips: count };
}

/** Wear toward retirement (0..1+). 0 if no lifetime configured. */
export function gearWearPct(distanceM: number, lifetimeM: number): number {
  if (lifetimeM <= 0) return 0;
  return +(distanceM / lifetimeM).toFixed(3);
}

export interface ServiceStatus {
  due: boolean;
  sinceServiceM: number;
  nextServiceM: number; // distance at which the next service falls
}

/** Service status from total distance and a recurring service interval. */
export function gearServiceDue(distanceM: number, serviceIntervalM: number): ServiceStatus {
  if (serviceIntervalM <= 0) return { due: false, sinceServiceM: 0, nextServiceM: 0 };
  const intervalsDone = Math.floor(distanceM / serviceIntervalM);
  const sinceServiceM = Math.round(distanceM - intervalsDone * serviceIntervalM);
  const nextServiceM = (intervalsDone + 1) * serviceIntervalM;
  // "due" when within the last 5% of the interval
  return { due: sinceServiceM >= serviceIntervalM * 0.95, sinceServiceM, nextServiceM };
}

export interface VehicleServiceStatus {
  due: boolean;
  sinceServiceM: number; // distance since the last service
  remainingM: number; // distance until the next service (0 if overdue)
  progress: number; // 0..1 through the current interval
}

/**
 * Whole-vehicle service status from the lifetime odometer, the odometer reading at the last
 * service, and the service interval (km). Drives the `serviceIntervalKm` / `serviceOdometerM`
 * settings. Interval 0 = disabled. Pure + testable.
 */
export function vehicleServiceStatus(odometerM: number, lastServiceM: number, intervalKm: number): VehicleServiceStatus {
  const intervalM = intervalKm * 1000;
  if (intervalM <= 0) return { due: false, sinceServiceM: 0, remainingM: 0, progress: 0 };
  const sinceServiceM = Math.max(0, odometerM - lastServiceM);
  const remainingM = Math.max(0, intervalM - sinceServiceM);
  return {
    due: sinceServiceM >= intervalM,
    sinceServiceM: Math.round(sinceServiceM),
    remainingM: Math.round(remainingM),
    progress: Math.min(1, sinceServiceM / intervalM),
  };
}

export interface GearStatus {
  id: string;
  name: string;
  type: Gear['type'];
  distanceM: number;
  trips: number;
  wearPct: number;
  retired: boolean;
  serviceDue: boolean;
}

export function gearStatus(gear: Gear, trips: TripSummary[]): GearStatus {
  const { distanceM, trips: n } = gearDistanceM(gear.id, trips);
  return {
    id: gear.id,
    name: gear.name,
    type: gear.type,
    distanceM,
    trips: n,
    wearPct: gearWearPct(distanceM, gear.lifetimeM),
    retired: gear.retired,
    serviceDue: gearServiceDue(distanceM, gear.serviceIntervalM).due,
  };
}
