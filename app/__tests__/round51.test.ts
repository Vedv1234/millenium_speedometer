import { templateToWorkout, templateTotals, templateLabel, estimateTemplateDistanceKm, presetTemplates, WorkoutTemplate } from '../src/workout/templates';
import { currentWorkoutSegment } from '../src/workout/builder';

const tmpl = (over: Partial<WorkoutTemplate> = {}): WorkoutTemplate => ({
  id: 't', name: 'Test', warmupSec: 120, reps: 4, hardSec: 120, easySec: 60, cooldownSec: 120, ...over,
});

describe('workout templates', () => {
  it('expands to a workout and totals correctly', () => {
    const w = templateToWorkout(tmpl());
    expect(w).toHaveLength(1 + 4 * 2 + 1); // warmup + 4×(hard,easy) + cooldown
    const totals = templateTotals(tmpl());
    expect(totals.reps).toBe(4);
    expect(totals.hardSec).toBe(480);
    expect(totals.totalSec).toBe(120 + 4 * 180 + 120);
  });
  it('compact label', () => {
    expect(templateLabel(tmpl({ reps: 6, hardSec: 90, easySec: 90 }))).toBe('6×(1:30/1:30)');
  });
  it('distance estimate scales with paces', () => {
    const km = estimateTemplateDistanceKm(tmpl(), 5, 3); // hard 5 m/s, easy 3 m/s
    // hard: 4*120*5 = 2400m; easy: (4*60+120+120)*3 = 480*3 = 1440m → 3.84km
    expect(km).toBeCloseTo(3.84, 2);
  });
  it('presets are well-formed and expand', () => {
    const presets = presetTemplates();
    expect(presets.length).toBeGreaterThanOrEqual(3);
    presets.forEach((p) => expect(templateToWorkout({ ...p, id: 'x' }).length).toBeGreaterThan(0));
  });
  it('drives the live segment engine', () => {
    const w = templateToWorkout(tmpl({ warmupSec: 60, reps: 2, hardSec: 60, easySec: 30, cooldownSec: 60 }));
    expect(currentWorkoutSegment(w, 30).segment!.kind).toBe('warmup');
    expect(currentWorkoutSegment(w, 90).segment!.kind).toBe('hard');
    expect(currentWorkoutSegment(w, 100000).done).toBe(true);
  });
});
