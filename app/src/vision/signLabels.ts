import meta from '../../assets/models/sign_model_meta.json';

/**
 * Traffic-sign class taxonomy + speed-limit mapping (round 79). Mirror of
 * training/vision/labels.py — both sides read the same sign_model_meta.json so the device
 * and trainer agree on class order and the class→limit map. Pure + testable.
 */
export const SIGN_CLASSES = meta.classes as string[];
export const SIGN_LIMITS = meta.limits as Record<string, number | null>;
export const SIGN_MIN_CONFIDENCE = meta.min_confidence as number;
export const SIGN_INPUT_SIZE = meta.input.size as number;

export function signName(idx: number): string {
  return idx >= 0 && idx < SIGN_CLASSES.length ? SIGN_CLASSES[idx] : 'other';
}

export function signIndex(name: string): number {
  const i = SIGN_CLASSES.indexOf(name);
  return i >= 0 ? i : SIGN_CLASSES.indexOf('other');
}

/** Speed-limit value a class implies: null = not a numeric limit, 0 = end-of-limit sentinel. */
export function limitForIndex(idx: number): number | null {
  return SIGN_LIMITS[signName(idx)] ?? null;
}

/** True for an actual numeric speed-limit sign (excludes end-of-limit / non-limit signs). */
export function isSpeedLimitSign(idx: number): boolean {
  const lim = limitForIndex(idx);
  return lim != null && lim > 0;
}

export function isEndOfLimitSign(idx: number): boolean {
  return limitForIndex(idx) === 0;
}
