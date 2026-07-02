/**
 * Colour-blind-friendly accent sets and gauge-zone colours (feature 3). Pure + testable.
 */
export type ColorBlindMode = 'none' | 'deuteranopia' | 'protanopia' | 'tritanopia';

const ACCENTS: Record<ColorBlindMode, string[]> = {
  none: ['#5db4ff', '#37e6a0', '#ffb84d', '#ff6b6b', '#b48dff'],
  // Okabe–Ito-derived palettes chosen for distinguishability under each condition.
  deuteranopia: ['#0072b2', '#e69f00', '#56b4e9', '#cc79a7', '#f0e442'],
  protanopia: ['#0072b2', '#e69f00', '#56b4e9', '#cc79a7', '#f0e442'],
  tritanopia: ['#d55e00', '#0072b2', '#cc79a7', '#009e73', '#999999'],
};

export function colorBlindAccents(mode: ColorBlindMode): string[] {
  return ACCENTS[mode] ?? ACCENTS.none;
}

export interface ZoneColors {
  ok: string;
  amber: string;
  red: string;
}

/** Over-speed zone colours that stay distinguishable for the given mode. */
export function safeZoneColors(mode: ColorBlindMode): ZoneColors {
  if (mode === 'none') return { ok: '#37e6a0', amber: '#ffb84d', red: '#ff6b6b' };
  // Use blue→orange→magenta instead of green→amber→red.
  return { ok: '#0072b2', amber: '#e69f00', red: '#cc79a7' };
}
