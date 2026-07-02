/**
 * Graduated over-speed severity (feature 3): rather than a single on/off alert, classify
 * how far over the limit the current speed is, so the UI/haptics/voice can escalate.
 */
export type OverspeedTier = 'ok' | 'warn' | 'over' | 'severe';

/** warn at 90% of the limit, over at 100%, severe at 115%. limitMps<=0 disables. */
export function overspeedTier(speedMps: number, limitMps: number): OverspeedTier {
  if (limitMps <= 0) return 'ok';
  const r = speedMps / limitMps;
  if (r >= 1.15) return 'severe';
  if (r >= 1.0) return 'over';
  if (r >= 0.9) return 'warn';
  return 'ok';
}

export const TIER_COLOR: Record<OverspeedTier, string> = {
  ok: '#37e6a0',
  warn: '#ffb84d',
  over: '#ff6b6b',
  severe: '#ff3b3b',
};
