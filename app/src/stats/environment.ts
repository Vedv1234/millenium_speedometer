import { Trip } from '../types';
import type { TripSummary } from '../storage/trips';
import { co2GramsFor } from './tripAnalytics';
import { co2SavedGrams } from './compliance';

/**
 * Environmental impact metrics (features 6, 12). Pure + testable.
 *
 * A mature tree sequesters roughly 21 kg CO₂ per year (US EPA figure); we use that to
 * translate emissions into an intuitive "tree-years" equivalent.
 */
const CO2_PER_TREE_YEAR_G = 21000;
const VEHICLE_CO2_G_PER_KM = 170; // average passenger car

/** Tree-years needed to offset a vehicle trip's emissions (feature 6). */
export function treesToOffsetTrip(trip: Trip): number {
  const g = co2GramsFor(trip);
  return +(g / CO2_PER_TREE_YEAR_G).toFixed(2);
}

export interface LifetimeCarbon {
  emittedG: number; // from vehicle trips
  savedG: number; // from active modes vs a car
  netG: number; // emitted - saved
  treesToOffset: number; // tree-years for net emissions
}

/** Cumulative carbon footprint across all trips (feature 12). */
export function lifetimeCarbon(trips: TripSummary[]): LifetimeCarbon {
  let emittedG = 0, savedG = 0;
  for (const t of trips) {
    const km = t.distanceM / 1000;
    if (t.mode === 'vehicle') emittedG += km * VEHICLE_CO2_G_PER_KM;
    else if (t.mode === 'bike' || t.mode === 'walk' || t.mode === 'run') savedG += km * VEHICLE_CO2_G_PER_KM;
  }
  const netG = emittedG - savedG;
  return {
    emittedG: Math.round(emittedG),
    savedG: Math.round(savedG),
    netG: Math.round(netG),
    treesToOffset: +(Math.max(0, netG) / CO2_PER_TREE_YEAR_G).toFixed(1),
  };
}

// re-export so callers have one environmental import surface
export { co2SavedGrams };
