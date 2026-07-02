import { oneHourDistanceM, thresholdPaceSecPerKm, trainingPaces, equivalentRaceTimes } from '../src/calc/trainingPaces';

describe('one-hour distance & threshold', () => {
  it('a ~50-min 10K implies roughly 12 km in an hour', () => {
    const d = oneHourDistanceM(10, 3000); // 10K in 50:00
    expect(d).toBeGreaterThan(11000);
    expect(d).toBeLessThan(13000);
  });
  it('threshold pace is sec/km and faster runners get lower values', () => {
    const slow = thresholdPaceSecPerKm(10, 3600); // 60-min 10K
    const fast = thresholdPaceSecPerKm(10, 2400); // 40-min 10K
    expect(fast).toBeLessThan(slow);
    expect(oneHourDistanceM(0, 100)).toBe(0);
  });
});

describe('training paces ordering', () => {
  it('paces order recovery > easy > marathon > threshold > interval (sec/km)', () => {
    const tp = trainingPaces(10, 3000);
    expect(tp.recovery).toBeGreaterThan(tp.easy);
    expect(tp.easy).toBeGreaterThan(tp.marathon);
    expect(tp.marathon).toBeGreaterThan(tp.threshold);
    expect(tp.threshold).toBeGreaterThan(tp.interval);
  });
});

describe('equivalent races', () => {
  it('returns four distances, longer = slower per km, input distance matches input time', () => {
    const eq = equivalentRaceTimes(10, 3000);
    expect(eq.map((e) => e.label)).toEqual(['5K', '10K', 'Half', 'Marathon']);
    const tenK = eq.find((e) => e.label === '10K')!;
    expect(tenK.sec).toBe(3000); // the input itself
    const fiveK = eq.find((e) => e.label === '5K')!;
    const marathon = eq.find((e) => e.label === 'Marathon')!;
    expect(fiveK.sec / 5).toBeLessThan(marathon.sec / 42.195); // 5K faster pace than marathon
    expect(equivalentRaceTimes(0, 100)).toEqual([]);
  });
});
