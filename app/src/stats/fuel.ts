import { Trip } from '../types';
import { idleFuelLitres } from './eco';

/**
 * Fuel consumption + cost estimate for vehicle trips (feature 3). Driving fuel from a
 * distance × L/100km figure, plus idle fuel, times a price per litre. Pure + testable.
 */
export function tripFuelLitres(trip: Trip, lPer100km: number): number {
  if (trip.mode !== 'vehicle') return 0;
  const driving = (trip.distanceM / 1000 / 100) * lPer100km;
  return +(driving + idleFuelLitres(trip)).toFixed(3);
}

export function fuelCost(litres: number, pricePerL: number): number {
  return +(litres * pricePerL).toFixed(2);
}
