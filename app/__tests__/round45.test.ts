import { latestWeight, weightChange, weightTrendSlope, movingAvgWeight, weightSparkline, bmi, bmiCategory, effectiveMassKg, BodyEntry } from '../src/body/log';

const now = new Date('2026-06-30T12:00:00').getTime();
const daysAgo = (n: number) => now - n * 86400000;
const entry = (n: number, weightKg: number): BodyEntry => ({ t: daysAgo(n), weightKg });

describe('weight log', () => {
  const log = [entry(40, 82), entry(30, 81), entry(15, 80), entry(2, 79)];
  it('latest weight', () => {
    expect(latestWeight(log)).toBe(79);
    expect(latestWeight([])).toBe(0);
  });
  it('30-day change is negative when losing weight', () => {
    expect(weightChange(log, 30, now)).toBeLessThan(0); // 79 - 81 = -2
  });
  it('trend slope is per-week and downward here', () => {
    expect(weightTrendSlope(log)).toBeLessThan(0);
    expect(weightTrendSlope([entry(1, 80)])).toBe(0);
  });
  it('moving average over recent entries', () => {
    expect(movingAvgWeight(log, 2)).toBeCloseTo((80 + 79) / 2, 1);
  });
  it('sparkline returns oldest→newest, capped at n', () => {
    const s = weightSparkline(log, 20);
    expect(s[0]).toBe(82);
    expect(s[s.length - 1]).toBe(79);
  });
});

describe('BMI', () => {
  it('computes and categorizes', () => {
    expect(bmi(80, 180)).toBeCloseTo(24.7, 1);
    expect(bmiCategory(bmi(80, 180))).toBe('healthy');
    expect(bmiCategory(bmi(110, 180))).toBe('obese');
    expect(bmi(80, 0)).toBe(0);
    expect(bmiCategory(0)).toBe('—');
  });
});

describe('effective mass', () => {
  it('prefers the latest logged weight, falls back otherwise', () => {
    expect(effectiveMassKg([entry(1, 77)], 90)).toBe(77);
    expect(effectiveMassKg([], 90)).toBe(90);
  });
});
