/**
 * Solar position for auto day/night theming (feature 3). Computes the sun's elevation
 * angle for a lat/lon/time; daytime is elevation above the standard -0.833° horizon.
 * Pure and deterministic, so it's unit-tested. Accuracy is ~a degree — plenty for theming.
 */
const RAD = Math.PI / 180;

export function solarElevationDeg(lat: number, lon: number, date: Date): number {
  // Day of year and fractional hour (UTC).
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const dayMs = date.getTime() - start;
  const dayOfYear = Math.floor(dayMs / 86400000);
  const hourUTC = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;

  // Fractional year (radians).
  const γ = (2 * Math.PI / 365) * (dayOfYear - 1 + (hourUTC - 12) / 24);
  // Equation of time (minutes) and solar declination (radians) — NOAA approximations.
  const eqTime =
    229.18 * (0.000075 + 0.001868 * Math.cos(γ) - 0.032077 * Math.sin(γ) - 0.014615 * Math.cos(2 * γ) - 0.040849 * Math.sin(2 * γ));
  const decl =
    0.006918 - 0.399912 * Math.cos(γ) + 0.070257 * Math.sin(γ) - 0.006758 * Math.cos(2 * γ) +
    0.000907 * Math.sin(2 * γ) - 0.002697 * Math.cos(3 * γ) + 0.00148 * Math.sin(3 * γ);

  const timeOffset = eqTime + 4 * lon; // minutes
  const trueSolarTime = (hourUTC * 60 + timeOffset) % 1440;
  let hourAngle = trueSolarTime / 4 - 180; // degrees
  if (hourAngle < -180) hourAngle += 360;

  const latR = lat * RAD;
  const ha = hourAngle * RAD;
  const cosZenith =
    Math.sin(latR) * Math.sin(decl) + Math.cos(latR) * Math.cos(decl) * Math.cos(ha);
  const zenith = Math.acos(Math.max(-1, Math.min(1, cosZenith)));
  return 90 - zenith / RAD;
}

export function isDaytime(lat: number, lon: number, date: Date = new Date()): boolean {
  return solarElevationDeg(lat, lon, date) > -0.833;
}
