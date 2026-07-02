/**
 * Structured interval-workout builder + live tracker (features 3, 4, 5). Pure + testable.
 */
export type SegmentKind = 'warmup' | 'hard' | 'easy' | 'cooldown';
export interface WorkoutSegment {
  kind: SegmentKind;
  seconds: number;
  rep?: number; // 1-indexed rep number for hard/easy segments
}

/** Build warmup → reps×(hard, easy) → cooldown. */
export function buildIntervalWorkout(warmupSec: number, reps: number, hardSec: number, easySec: number, cooldownSec: number): WorkoutSegment[] {
  const out: WorkoutSegment[] = [];
  if (warmupSec > 0) out.push({ kind: 'warmup', seconds: warmupSec });
  for (let i = 1; i <= reps; i++) {
    if (hardSec > 0) out.push({ kind: 'hard', seconds: hardSec, rep: i });
    if (easySec > 0) out.push({ kind: 'easy', seconds: easySec, rep: i });
  }
  if (cooldownSec > 0) out.push({ kind: 'cooldown', seconds: cooldownSec });
  return out;
}

export interface WorkoutTotals {
  totalSec: number;
  hardSec: number;
  reps: number;
}

export function workoutTotals(workout: WorkoutSegment[]): WorkoutTotals {
  let totalSec = 0, hardSec = 0;
  const reps = new Set<number>();
  for (const s of workout) {
    totalSec += s.seconds;
    if (s.kind === 'hard') { hardSec += s.seconds; if (s.rep) reps.add(s.rep); }
  }
  return { totalSec, hardSec, reps: reps.size };
}

export interface WorkoutPosition {
  index: number; // -1 if before start, workout.length if finished
  segment: WorkoutSegment | null;
  remainingSec: number; // remaining in the current segment
  done: boolean;
}

/** Which segment you're in at `elapsedSec`, and time left in it. */
export function currentWorkoutSegment(workout: WorkoutSegment[], elapsedSec: number): WorkoutPosition {
  let acc = 0;
  for (let i = 0; i < workout.length; i++) {
    const end = acc + workout[i].seconds;
    if (elapsedSec < end) {
      return { index: i, segment: workout[i], remainingSec: Math.ceil(end - elapsedSec), done: false };
    }
    acc = end;
  }
  return { index: workout.length, segment: null, remainingSec: 0, done: true };
}
