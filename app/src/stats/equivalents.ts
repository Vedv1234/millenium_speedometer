/**
 * Relatable equivalents for calories and CO₂ (features 7, 8). Pure + testable.
 */
export interface FoodEquivalents {
  bananas: number; // ~105 kcal each
  pizzaSlices: number; // ~285 kcal each
  beers: number; // ~150 kcal each
}

export function foodEquivalents(kcal: number): FoodEquivalents {
  const safe = Math.max(0, kcal);
  return {
    bananas: +(safe / 105).toFixed(1),
    pizzaSlices: +(safe / 285).toFixed(1),
    beers: +(safe / 150).toFixed(1),
  };
}

export interface Co2Equivalents {
  carKm: number; // km of average-car driving (170 g/km)
  phoneCharges: number; // ~8 g CO₂ per smartphone charge
  treeDays: number; // tree-days to absorb (21 kg/tree-year → ~57.5 g/day)
}

export function co2Equivalents(grams: number): Co2Equivalents {
  const safe = Math.max(0, grams);
  return {
    carKm: +(safe / 170).toFixed(1),
    phoneCharges: Math.round(safe / 8),
    treeDays: +(safe / (21000 / 365)).toFixed(1),
  };
}
