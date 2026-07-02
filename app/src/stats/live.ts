/**
 * Live speedometer helpers (feature 13). Pure + testable so the gauge logic is verifiable.
 */
export type SpeedTrend = 'up' | 'down' | 'steady';

/**
 * Classify the short-term speed trend from a buffer of recent speeds (m/s).
 * Compares the mean of the most-recent third against the mean of the oldest third,
 * with a small dead-band so jitter reads as "steady".
 */
export function speedTrend(recentMps: number[], deadbandMps = 0.4): SpeedTrend {
  const n = recentMps.length;
  if (n < 3) return 'steady';
  const k = Math.max(1, Math.floor(n / 3));
  const head = recentMps.slice(0, k);
  const tail = recentMps.slice(n - k);
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const delta = mean(tail) - mean(head);
  if (delta > deadbandMps) return 'up';
  if (delta < -deadbandMps) return 'down';
  return 'steady';
}

/** Arrow glyph for a trend, for the live readout. */
export function trendArrow(t: SpeedTrend): string {
  return t === 'up' ? '▲' : t === 'down' ? '▼' : '—';
}
