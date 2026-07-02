/** Geographic helpers for distance/odometer (feature 1). */

const R = 6371000; // earth radius, metres

/** Great-circle distance between two lat/lon points, in metres. */
export function haversineM(
  aLat: number,
  aLon: number,
  bLat: number,
  bLon: number
): number {
  const dLat = toRad(bLat - aLat);
  const dLon = toRad(bLon - aLon);
  const lat1 = toRad(aLat);
  const lat2 = toRad(bLat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/** Initial bearing (degrees, 0=N clockwise) from point A to point B. */
export function bearingDeg(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const φ1 = toRad(aLat);
  const φ2 = toRad(bLat);
  const Δλ = toRad(bLon - aLon);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (Math.atan2(y, x) * (180 / Math.PI) + 360) % 360;
}

export function mpsToDisplay(mps: number, units: 'kmh' | 'mph'): number {
  return units === 'kmh' ? mps * 3.6 : mps * 2.236936;
}

export function metresToDisplay(m: number, units: 'kmh' | 'mph'): { value: number; unit: string } {
  if (units === 'kmh') return { value: m / 1000, unit: 'km' };
  return { value: m / 1609.344, unit: 'mi' };
}

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

/** Map a 0..360 bearing to an 8-point compass label. */
export function bearingToCompass(deg: number): string {
  return COMPASS[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
}

/** metres of altitude -> display with units (feet for mph). */
export function altitudeToDisplay(m: number, units: 'kmh' | 'mph'): { value: number; unit: string } {
  return units === 'kmh' ? { value: m, unit: 'm' } : { value: m * 3.28084, unit: 'ft' };
}
