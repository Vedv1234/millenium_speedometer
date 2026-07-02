import type { TransportMode } from '../types';

/**
 * Format a speed as pace (min/km|mi) for pedestrian modes, or as speed otherwise
 * (feature 13). Pure + testable.
 */
export function formatPaceOrSpeed(mps: number, mode: TransportMode, units: 'kmh' | 'mph', preferPace = true): string {
  const pedestrian = mode === 'walk' || mode === 'run';
  if (preferPace && pedestrian && mps > 0.2) {
    const perUnitM = units === 'kmh' ? 1000 : 1609.344;
    const secPer = perUnitM / mps;
    const m = Math.floor(secPer / 60);
    const s = Math.round(secPer % 60);
    return `${m}:${String(s).padStart(2, '0')} /${units === 'kmh' ? 'km' : 'mi'}`;
  }
  const v = units === 'kmh' ? mps * 3.6 : mps * 2.236936;
  return `${v.toFixed(0)} ${units === 'kmh' ? 'km/h' : 'mph'}`;
}
