/**
 * WCAG contrast helpers (features 1, 2). Pure + testable.
 */
function parseHex(hex: string): [number, number, number] {
  const t = hex.trim().replace(/^#/, '');
  const full = t.length === 3 ? t.split('').map((c) => c + c).join('') : t;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/** Relative luminance 0..1 per WCAG. */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHex(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** Contrast ratio (1..21) between two colours. */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const hi = Math.max(la, lb), lo = Math.min(la, lb);
  return +((hi + 0.05) / (lo + 0.05)).toFixed(2);
}

/** Whether a contrast ratio meets WCAG AA (4.5 normal text, 3.0 large). */
export function meetsAA(ratio: number, largeText = false): boolean {
  return ratio >= (largeText ? 3 : 4.5);
}

/** Pick black or white text for best legibility on a background. */
export function bestTextOn(bgHex: string): '#000000' | '#ffffff' {
  return contrastRatio(bgHex, '#ffffff') >= contrastRatio(bgHex, '#000000') ? '#ffffff' : '#000000';
}
