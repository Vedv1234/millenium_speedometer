import { evenSplitPlan, negativeSplitPlan, planTotalSec, formatPaceMMSS, formatClock, formatPlanText, RACE_PRESETS_KM } from '../src/calc/racePlan';

describe('even split plan', () => {
  it('splits evenly and totals the target', () => {
    const plan = evenSplitPlan(5, 1500, 1); // 5 km in 25:00 → 5:00/km
    expect(plan).toHaveLength(5);
    expect(plan[0].splitSec).toBe(300);
    expect(plan[0].paceSecPerUnit).toBe(300);
    expect(planTotalSec(plan)).toBe(1500);
  });
  it('handles a final partial segment', () => {
    const plan = evenSplitPlan(2.5, 750, 1); // 2.5 km
    expect(plan[plan.length - 1].km).toBe(2.5);
    expect(planTotalSec(plan)).toBeCloseTo(750, 0);
  });
});

describe('negative split plan', () => {
  it('starts slower and finishes faster, same total', () => {
    const plan = negativeSplitPlan(10, 3000, 1, 0.06); // 10 km in 50:00
    expect(plan).toHaveLength(10);
    expect(plan[0].paceSecPerUnit).toBeGreaterThan(plan[9].paceSecPerUnit); // first slower than last
    expect(planTotalSec(plan)).toBeCloseTo(3000, -1); // ≈ target (rounding)
  });
});

describe('formatting & presets', () => {
  it('pace and clock formatting', () => {
    expect(formatPaceMMSS(300)).toBe('5:00');
    expect(formatClock(1500)).toBe('25:00');
    expect(formatClock(3661)).toBe('1:01:01');
  });
  it('plan text and presets', () => {
    const plan = evenSplitPlan(5, 1500, 1);
    const txt = formatPlanText(plan, '5K', 'km');
    expect(txt).toMatch(/5K race plan/);
    expect(txt).toMatch(/5 km: 25:00/);
    expect(RACE_PRESETS_KM.find((r) => r.label === 'Marathon')!.km).toBeCloseTo(42.195, 3);
  });
  it('empty for invalid input', () => {
    expect(evenSplitPlan(0, 1000, 1)).toEqual([]);
    expect(negativeSplitPlan(5, 0, 1)).toEqual([]);
  });
});
