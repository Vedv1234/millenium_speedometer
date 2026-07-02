/**
 * Multi-unit distance & speed conversions (feature 12). Pure + testable.
 */
export interface DistanceConversions {
  km: number;
  mi: number;
  nmi: number; // nautical miles
  steps: number; // ~0.762 m per step
}

export function convertDistance(metres: number): DistanceConversions {
  const m = Math.max(0, metres);
  return {
    km: +(m / 1000).toFixed(2),
    mi: +(m / 1609.344).toFixed(2),
    nmi: +(m / 1852).toFixed(2),
    steps: Math.round(m / 0.762),
  };
}

export interface SpeedConversions {
  kmh: number;
  mph: number;
  knots: number;
  minPerKm: number; // pace
}

export function convertSpeed(mps: number): SpeedConversions {
  const v = Math.max(0, mps);
  return {
    kmh: +(v * 3.6).toFixed(1),
    mph: +(v * 2.236936).toFixed(1),
    knots: +(v * 1.943844).toFixed(1),
    minPerKm: v > 0 ? +((1000 / v) / 60).toFixed(2) : 0,
  };
}
