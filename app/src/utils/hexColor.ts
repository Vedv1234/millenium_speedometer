/**
 * Hex colour validation/normalization for a custom accent (feature 3). Pure + testable.
 */
export function isValidHex(s: string): boolean {
  return /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(s.trim());
}

/** Normalize to a 6-digit lowercase #rrggbb, or null if invalid. */
export function normalizeHex(s: string): string | null {
  const t = s.trim().replace(/^#/, '');
  if (!/^([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(t)) return null;
  const full = t.length === 3 ? t.split('').map((c) => c + c).join('') : t;
  return `#${full.toLowerCase()}`;
}
