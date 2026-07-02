import { MODES, TransportMode } from '../types';

/**
 * Class-balance analysis for the locally collected training set (round 77). A HAR model
 * only improves if it sees enough of every class; collection tends to over-sample whatever
 * the user does most. This reports the per-class share, an entropy-based balance score
 * (1 = perfectly even), and which mode to collect next. Pure + testable.
 */
export interface BalanceReport {
  total: number;
  fractions: Record<TransportMode, number>;
  balanceScore: number; // 0..1, normalized entropy across classes
  underrepresented: TransportMode[]; // below an even share
  recommend: TransportMode | null; // scarcest class to collect next
}

export function datasetBalance(counts: Partial<Record<TransportMode, number>>): BalanceReport {
  const c = Object.fromEntries(MODES.map((m) => [m, Math.max(0, counts[m] ?? 0)])) as Record<TransportMode, number>;
  const total = MODES.reduce((s, m) => s + c[m], 0);
  const fractions = Object.fromEntries(MODES.map((m) => [m, total ? c[m] / total : 0])) as Record<TransportMode, number>;

  let entropy = 0;
  for (const m of MODES) {
    const p = fractions[m];
    if (p > 0) entropy -= p * Math.log(p);
  }
  const balanceScore = total ? entropy / Math.log(MODES.length) : 0;

  const even = 1 / MODES.length;
  const underrepresented = MODES.filter((m) => fractions[m] < even);
  const recommend = total
    ? MODES.reduce((min, m) => (c[m] < c[min] ? m : min), MODES[0])
    : null;

  return { total, fractions, balanceScore, underrepresented, recommend };
}
