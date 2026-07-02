import { cuesElapsed, cueDue, minutesToNextCue, estimatedDrinks, estimatedFuelKcal, fuelPlan } from '../src/fuel/reminders';

describe('fuel cue timing', () => {
  it('counts cues elapsed', () => {
    expect(cuesElapsed(0, 20)).toBe(0);
    expect(cuesElapsed(19, 20)).toBe(0);
    expect(cuesElapsed(20, 20)).toBe(1);
    expect(cuesElapsed(65, 20)).toBe(3);
    expect(cuesElapsed(30, 0)).toBe(0); // disabled
  });
  it('cueDue fires once per interval crossing', () => {
    expect(cueDue(20, 20, 0)).toBe(true);  // first cue due
    expect(cueDue(20, 20, 1)).toBe(false); // already fired
    expect(cueDue(41, 20, 1)).toBe(true);  // second cue due
  });
  it('minutesToNextCue counts down within the interval', () => {
    expect(minutesToNextCue(5, 20)).toBe(15);
    expect(minutesToNextCue(20, 20)).toBe(20); // just fired → full interval
    expect(minutesToNextCue(10, 0)).toBe(0);
  });
});

describe('fuel planning', () => {
  it('estimated drinks and kcal scale with duration', () => {
    expect(estimatedDrinks(90, 20)).toBe(4); // floor(90/20)
    expect(estimatedFuelKcal(120)).toBe(500); // 2h * 250
    expect(estimatedFuelKcal(60, 300)).toBe(300);
  });
  it('fuelPlan combines drinks, eats and kcal', () => {
    const fp = fuelPlan(90, 20, 45);
    expect(fp.drinks).toBe(4);
    expect(fp.eats).toBe(2);
    expect(fp.kcal).toBe(estimatedFuelKcal(90));
  });
});
