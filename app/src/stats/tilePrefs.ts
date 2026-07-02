/**
 * Visibility prefs for optional live gauge tiles (feature 7). Pure + testable.
 */
export const OPTIONAL_TILES = ['grade', 'vam', 'bearing', 'vsLast'] as const;
export type TileKey = (typeof OPTIONAL_TILES)[number];

export function tileVisible(key: TileKey, hidden: string[]): boolean {
  return !hidden.includes(key);
}

export function toggleTile(hidden: string[], key: TileKey): string[] {
  return hidden.includes(key) ? hidden.filter((k) => k !== key) : [...hidden, key];
}
