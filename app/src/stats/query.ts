import type { TripSummary } from '../storage/trips';
import { isAnomalous } from '../quality/anomaly';
import { hasNote } from './journal';

/**
 * Advanced trip-search query language (round 76). Pure + testable.
 *
 * A query is a space-separated list of tokens, ANDed together. Any token may be negated
 * with a leading `-`. Supported token shapes:
 *   - `key:value`            mode/tag/weather/surface/gear/name/feeling — substring/equality
 *   - `field>N` `field<N` `field>=N` `field<=N` `field=N`
 *                            numeric fields: dist, speed, max, score, rating, elev, rpe, dur
 *   - `before:YYYY-MM-DD` / `after:YYYY-MM-DD`
 *   - bare flags: fav, flagged (alias anomaly), noted (alias note), untagged, manual
 *   - "quoted phrase" / bare word — free-text match against name+note+tags+mode
 *
 * Numeric thresholds are interpreted in the user's display units (km/mi, km/h or mph) and
 * converted to metric internally so comparisons match what the UI shows.
 */
export type Units = 'kmh' | 'mph';

export interface QueryOpts {
  units: Units;
  now?: number;
}

type Cmp = '>' | '<' | '>=' | '<=' | '=';

interface NumFilter {
  kind: 'num';
  field: string;
  cmp: Cmp;
  value: number; // already converted to metric where relevant
}
interface KeyFilter {
  kind: 'key';
  key: string;
  value: string;
}
interface DateFilter {
  kind: 'date';
  before: boolean;
  ms: number;
}
interface FlagFilter {
  kind: 'flag';
  flag: string;
}
interface TextFilter {
  kind: 'text';
  text: string;
}
export type Filter = NumFilter | KeyFilter | DateFilter | FlagFilter | TextFilter;

export interface ParsedQuery {
  filters: { filter: Filter; negate: boolean }[];
  warnings: string[];
}

const NUM_FIELDS = new Set(['dist', 'speed', 'max', 'score', 'rating', 'elev', 'rpe', 'dur']);
const KEY_FIELDS = new Set(['mode', 'tag', 'weather', 'surface', 'gear', 'name', 'feeling']);
const FLAGS = new Set(['fav', 'flagged', 'anomaly', 'noted', 'note', 'untagged', 'manual']);

/** Split a raw query string into tokens, honoring "double-quoted phrases". */
export function tokenizeQuery(raw: string): string[] {
  const tokens: string[] = [];
  const re = /-?"[^"]*"|\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw)) !== null) tokens.push(m[0]);
  return tokens;
}

/** Distance display value (km/mi) -> metres. */
function distToM(v: number, units: Units): number {
  return units === 'kmh' ? v * 1000 : v * 1609.344;
}
/** Speed display value (km/h or mph) -> m/s. */
function speedToMps(v: number, units: Units): number {
  return units === 'kmh' ? v / 3.6 : v / 2.236936;
}

function parseToken(token: string, opts: QueryOpts, warnings: string[]): Filter | null {
  // key:value
  const colon = token.indexOf(':');
  if (colon > 0 && !/^[<>=]/.test(token)) {
    const key = token.slice(0, colon).toLowerCase();
    const value = token.slice(colon + 1).replace(/^"|"$/g, '');
    if (key === 'before' || key === 'after') {
      const ms = Date.parse(value);
      if (Number.isNaN(ms)) {
        warnings.push(`bad date: ${value}`);
        return null;
      }
      return { kind: 'date', before: key === 'before', ms };
    }
    if (KEY_FIELDS.has(key)) return { kind: 'key', key, value: value.toLowerCase() };
    warnings.push(`unknown filter: ${key}`);
    return null;
  }
  // field<op>number
  const cmpMatch = token.match(/^([a-z]+)(>=|<=|>|<|=)(-?\d+(?:\.\d+)?)$/i);
  if (cmpMatch) {
    const field = cmpMatch[1].toLowerCase();
    const cmp = cmpMatch[2] as Cmp;
    let value = Number(cmpMatch[3]);
    if (!NUM_FIELDS.has(field)) {
      warnings.push(`unknown field: ${field}`);
      return null;
    }
    if (field === 'dist' || field === 'elev') value = field === 'dist' ? distToM(value, opts.units) : value;
    else if (field === 'speed' || field === 'max') value = speedToMps(value, opts.units);
    else if (field === 'dur') value = value * 60000; // minutes -> ms
    return { kind: 'num', field, cmp, value };
  }
  // flag
  const low = token.toLowerCase();
  if (FLAGS.has(low)) return { kind: 'flag', flag: low };
  // free text
  return { kind: 'text', text: low.replace(/^"|"$/g, '') };
}

export function parseQuery(raw: string, opts: QueryOpts): ParsedQuery {
  const warnings: string[] = [];
  const filters: { filter: Filter; negate: boolean }[] = [];
  for (const tok of tokenizeQuery(raw)) {
    const negate = tok.startsWith('-') && tok.length > 1;
    const body = negate ? tok.slice(1) : tok;
    const f = parseToken(body, opts, warnings);
    if (f) filters.push({ filter: f, negate });
  }
  return { filters, warnings };
}

function numFieldValue(t: TripSummary, field: string): number {
  switch (field) {
    case 'dist': return t.distanceM;
    case 'speed': return t.avgSpeedMps;
    case 'max': return t.maxSpeedMps;
    case 'score': return t.smoothnessScore;
    case 'rating': return t.rating ?? 0;
    case 'elev': return t.elevationGainM;
    case 'rpe': return t.rpe ?? 0;
    case 'dur': return t.durationMs;
    default: return 0;
  }
}

function cmpOk(a: number, cmp: Cmp, b: number): boolean {
  switch (cmp) {
    case '>': return a > b;
    case '<': return a < b;
    case '>=': return a >= b;
    case '<=': return a <= b;
    case '=': return Math.abs(a - b) < 1e-9 || Math.round(a) === Math.round(b);
  }
}

function matchKey(t: TripSummary, key: string, value: string): boolean {
  switch (key) {
    case 'mode': return t.mode.toLowerCase() === value || t.mode.toLowerCase().includes(value);
    case 'tag': return (t.tags ?? []).some((tg) => tg.toLowerCase().includes(value));
    case 'weather': return (t.weather ?? '').toLowerCase().includes(value);
    case 'surface': return (t.surface ?? '').toLowerCase().includes(value);
    case 'gear': return (t.gearId ?? '').toLowerCase().includes(value);
    case 'name': return (t.name ?? '').toLowerCase().includes(value);
    case 'feeling': return String(t.feeling ?? '') === value;
    default: return false;
  }
}

function matchFlag(t: TripSummary, flag: string): boolean {
  switch (flag) {
    case 'fav': return !!t.favorite;
    case 'flagged':
    case 'anomaly': return isAnomalous(t);
    case 'noted':
    case 'note': return hasNote(t);
    case 'untagged': return (t.tags ?? []).length === 0;
    case 'manual': return t.id.startsWith('manual');
    default: return false;
  }
}

function matchText(t: TripSummary, text: string): boolean {
  const hay = [t.name ?? '', t.mode, t.note ?? '', ...(t.tags ?? [])].join(' ').toLowerCase();
  return hay.includes(text);
}

function matchOne(t: TripSummary, f: Filter): boolean {
  switch (f.kind) {
    case 'num': return cmpOk(numFieldValue(t, f.field), f.cmp, f.value);
    case 'key': return matchKey(t, f.key, f.value);
    case 'date': {
      const ms = new Date(t.startedUtc).getTime();
      return f.before ? ms < f.ms : ms >= f.ms;
    }
    case 'flag': return matchFlag(t, f.flag);
    case 'text': return matchText(t, f.text);
  }
}

/** Build a predicate from a parsed query (all tokens ANDed; negation flips a token). */
export function buildTripPredicate(parsed: ParsedQuery): (t: TripSummary) => boolean {
  return (t) => parsed.filters.every(({ filter, negate }) => (negate ? !matchOne(t, filter) : matchOne(t, filter)));
}

export function filterTripsAdvanced(trips: TripSummary[], raw: string, opts: QueryOpts): TripSummary[] {
  if (!raw.trim()) return trips;
  const parsed = parseQuery(raw, opts);
  return trips.filter(buildTripPredicate(parsed));
}

/** Human-readable summary of the active filters, for a subtitle/chip. */
export function describeQuery(parsed: ParsedQuery): string {
  const parts = parsed.filters.map(({ filter, negate }) => {
    const not = negate ? 'not ' : '';
    switch (filter.kind) {
      case 'num': return `${not}${filter.field}${filter.cmp}${filter.value}`;
      case 'key': return `${not}${filter.key}=${filter.value}`;
      case 'date': return `${not}${filter.before ? 'before' : 'after'} ${new Date(filter.ms).toLocaleDateString()}`;
      case 'flag': return `${not}${filter.flag}`;
      case 'text': return `${not}"${filter.text}"`;
    }
  });
  return parts.join(' · ');
}
