import { useSettings } from './settings';
import { semanticColors, SemanticColors } from '../a11y/semantic';

/**
 * Hook exposing colour-blind-aware semantic status colours (integration round). Components that
 * render success/caution/warning/danger states call this instead of hardcoding green/amber/red, so
 * the `colorBlindMode` setting actually re-colours the safety UI.
 */
export function useSemanticColors(): SemanticColors {
  const { settings } = useSettings();
  return semanticColors(settings.colorBlindMode);
}
