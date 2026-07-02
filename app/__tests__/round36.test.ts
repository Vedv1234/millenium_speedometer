import { kmSplitCue, workoutSegmentCue, halfwayCue, goalReachedCue, tripStartCue, summaryCue } from '../src/voice/cues';

describe('voice cues', () => {
  it('km split cue includes unit number and pace', () => {
    const c = kmSplitCue(5, 330, 'kmh'); // 5:30 per km
    expect(c).toMatch(/Kilometer 5/);
    expect(c).toMatch(/5 minutes 30 seconds per kilometer/);
    expect(kmSplitCue(3, 0, 'kmh')).toMatch(/Kilometer 3\./); // no pace clause when 0
    expect(kmSplitCue(2, 360, 'mph')).toMatch(/Mile 2/);
  });

  it('workout segment cues', () => {
    expect(workoutSegmentCue('hard', 2, 4)).toMatch(/rep 2 of 4/);
    expect(workoutSegmentCue('easy')).toMatch(/Recover/);
    expect(workoutSegmentCue('warmup')).toMatch(/Warm up/);
    expect(workoutSegmentCue('cooldown')).toMatch(/Cool down/);
  });

  it('halfway, goal, start cues', () => {
    expect(halfwayCue('your daily goal')).toBe('Halfway to your daily goal.');
    expect(goalReachedCue(10, 'kmh')).toMatch(/10 kilometers/);
    expect(goalReachedCue(10, 'mph')).toMatch(/6 miles/); // 10 km ≈ 6.2 mi → rounded 6
    expect(tripStartCue('run')).toMatch(/Mode: run/);
  });

  it('summary cue reports distance, time and average', () => {
    const c = summaryCue(5000, 1500000, 5000 / 1500, 'kmh'); // 5km, 25min
    expect(c).toMatch(/5.0 kilometers/);
    expect(c).toMatch(/25 minutes/);
    expect(c).toMatch(/kilometers per hour/);
  });
});
