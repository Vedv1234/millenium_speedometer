import { TransportMode } from '../types';

/**
 * Per-mode default speed limits in km/h (feature 10). When "per-mode limits" is enabled,
 * the over-speed alert threshold follows the detected transport mode instead of a single
 * fixed value — e.g. warn much sooner on foot than in a vehicle.
 */
const MODE_LIMIT_KMH: Record<TransportMode, number> = {
  still: 5,
  walk: 8,
  run: 18,
  bike: 35,
  vehicle: 120,
};

/** Resolve the effective limit (m/s). 0 means "no limit / alerts off". */
export function effectiveLimitMps(
  perMode: boolean,
  mode: TransportMode,
  fixedLimitKmh: number
): number {
  const kmh = perMode ? MODE_LIMIT_KMH[mode] : fixedLimitKmh;
  return kmh / 3.6;
}
