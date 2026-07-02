import { useSettings } from './settings';
import { isDaytime } from '../utils/solar';

/**
 * Theme palettes (feature 2) + auto day/night switching (feature 3). A palette is derived
 * from the user's theme choice, AMOLED/high-contrast toggles, and — when auto-theme is on
 * and a home location is known — the solar time of day.
 */
export interface Palette {
  bg: string;
  surface: string;
  text: string;
  textDim: string;
  border: string;
}

const PALETTES: Record<string, Palette> = {
  midnight: { bg: '#06080f', surface: '#0b0f1a', text: '#ffffff', textDim: '#9aa5b8', border: '#1b2233' },
  slate: { bg: '#11151c', surface: '#1a212b', text: '#f0f3f8', textDim: '#9aa5b8', border: '#2a3340' },
  carbon: { bg: '#0a0a0a', surface: '#151515', text: '#fafafa', textDim: '#9a9a9a', border: '#262626' },
  light: { bg: '#f4f6fb', surface: '#ffffff', text: '#0b0f1a', textDim: '#566173', border: '#dbe1ea' },
};

export function usePalette(): Palette {
  const { settings } = useSettings();
  let name = settings.theme;

  // Auto day/night: light by day, midnight by night, if home is known (feature 3).
  if (settings.autoTheme && settings.homeLat != null && settings.homeLon != null) {
    name = isDaytime(settings.homeLat, settings.homeLon) ? 'light' : 'midnight';
  }

  let p = { ...PALETTES[name] };
  if (settings.amoled) p = { ...p, bg: '#000000' };
  if (settings.highContrast) p = { ...p, text: name === 'light' ? '#000000' : '#ffffff', textDim: name === 'light' ? '#222' : '#dfe6f0' };
  return p;
}
