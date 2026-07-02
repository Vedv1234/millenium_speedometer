/**
 * Semantic status colours that respect the colour-blind mode (integration round). Safety UI leans
 * on red/amber/green, the exact axis colour-blind users struggle with, so these map success /
 * caution / warning / danger to a palette that stays distinguishable for the chosen mode (built on
 * the existing a11y `safeZoneColors`). Pure + testable; consumed via `useSemanticColors`.
 */
import { ColorBlindMode, safeZoneColors } from './palettes';

export interface SemanticColors {
  success: string;
  info: string;
  caution: string;
  warning: string;
  danger: string;
  muted: string;
}

export function semanticColors(mode: ColorBlindMode): SemanticColors {
  const z = safeZoneColors(mode);
  return {
    success: z.ok,
    info: mode === 'none' ? '#5ad1e6' : '#56b4e9',
    caution: z.amber,
    warning: mode === 'none' ? '#ff9f43' : '#e69f00',
    danger: z.red,
    muted: '#7a8699',
  };
}
