/**
 * Relative bearing + 16-point compass helpers (features 4, 5). Pure + testable.
 */

/** Signed difference (−180..180) between a target bearing and current heading. */
export function relativeBearingDeg(headingDeg: number, targetBearingDeg: number): number {
  let d = (targetBearingDeg - headingDeg) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return Math.round(d);
}

const C16 = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];

/** 16-point compass label for a bearing in degrees. */
export function compass16(bearingDeg: number): string {
  const idx = Math.round(((bearingDeg % 360) + 360) % 360 / 22.5) % 16;
  return C16[idx];
}

/** A turn instruction from a relative bearing: left/right/straight + an arrow. */
export function turnHint(relDeg: number): string {
  if (Math.abs(relDeg) <= 20) return '↑ straight';
  if (relDeg > 0) return relDeg > 90 ? '↘ behind-right' : '→ right';
  return relDeg < -90 ? '↙ behind-left' : '← left';
}
