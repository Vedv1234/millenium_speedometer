/**
 * Model version/staleness comparison (round 77). The learning loop swaps the bundled
 * TFLite for newer files downloaded from Firebase; the app needs to know which is newer
 * and whether the active model has gone stale. Versions look like "0.0.1-bootstrap" or
 * "1.4.0". Pure + testable.
 */
export interface SemVer {
  major: number;
  minor: number;
  patch: number;
  tag?: string;
}

export function parseVersion(v: string): SemVer {
  const [core, tag] = v.split('-');
  const [major = 0, minor = 0, patch = 0] = core.split('.').map((n) => parseInt(n, 10) || 0);
  return { major, minor, patch, tag: tag || undefined };
}

/** -1 if a<b, 0 if equal, 1 if a>b. A release (no tag) outranks a pre-release of the same core. */
export function compareModelVersion(a: string, b: string): number {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  for (const k of ['major', 'minor', 'patch'] as const) {
    if (pa[k] !== pb[k]) return pa[k] < pb[k] ? -1 : 1;
  }
  if (!!pa.tag === !!pb.tag) return 0;
  return pa.tag ? -1 : 1; // tagged (pre-release) < untagged (release)
}

export function isNewerModel(candidate: string, current: string): boolean {
  return compareModelVersion(candidate, current) > 0;
}

export function modelAgeDays(createdUtc: string, now = Date.now()): number {
  const t = Date.parse(createdUtc);
  if (Number.isNaN(t)) return Infinity;
  return Math.max(0, (now - t) / 86400000);
}

export function isStale(createdUtc: string, maxDays = 90, now = Date.now()): boolean {
  return modelAgeDays(createdUtc, now) > maxDays;
}
