import type { TransportMode } from '../types';
import type { SegmentKind } from '../workout/builder';

/**
 * Spoken-cue text generation (features 1–6). Pure + testable — these produce the strings;
 * the Speedometer decides when to speak them.
 */
function fmtPace(secPerUnit: number): string {
  const m = Math.floor(secPerUnit / 60);
  const s = Math.round(secPerUnit % 60);
  return `${m} ${m === 1 ? 'minute' : 'minutes'} ${s} seconds`;
}

/** "Kilometer 5. Pace 5 minutes 30 seconds per kilometer." */
export function kmSplitCue(unitIndex: number, paceSecPerUnit: number, units: 'kmh' | 'mph'): string {
  const unit = units === 'kmh' ? 'kilometer' : 'mile';
  const pace = paceSecPerUnit > 0 ? ` Pace ${fmtPace(paceSecPerUnit)} per ${unit}.` : '';
  return `${unit.charAt(0).toUpperCase() + unit.slice(1)} ${unitIndex}.${pace}`;
}

/** "Hard interval, rep 2 of 4." / "Recover." / "Cool down." */
export function workoutSegmentCue(kind: SegmentKind, rep?: number, totalReps?: number): string {
  switch (kind) {
    case 'warmup': return 'Warm up.';
    case 'cooldown': return 'Cool down.';
    case 'easy': return 'Recover.';
    case 'hard': return rep && totalReps ? `Hard interval, rep ${rep} of ${totalReps}.` : 'Go hard!';
  }
}

export function halfwayCue(label: string): string {
  return `Halfway to ${label}.`;
}

export function goalReachedCue(goalKm: number, units: 'kmh' | 'mph'): string {
  const v = units === 'kmh' ? goalKm : Math.round(goalKm * 0.621371);
  return `Daily goal reached. ${v} ${units === 'kmh' ? 'kilometers' : 'miles'} done.`;
}

export function tripStartCue(mode: TransportMode): string {
  return `Recording started. Mode: ${mode}.`;
}

/** End-of-trip spoken recap. */
export function summaryCue(distanceM: number, durationMs: number, avgMps: number, units: 'kmh' | 'mph'): string {
  const dist = units === 'kmh' ? distanceM / 1000 : distanceM / 1609.344;
  const distUnit = units === 'kmh' ? 'kilometers' : 'miles';
  const avg = units === 'kmh' ? avgMps * 3.6 : avgMps * 2.236936;
  const spdUnit = units === 'kmh' ? 'kilometers per hour' : 'miles per hour';
  const min = Math.round(durationMs / 60000);
  return `Trip complete. ${dist.toFixed(1)} ${distUnit} in ${min} minutes. Average ${avg.toFixed(0)} ${spdUnit}.`;
}
