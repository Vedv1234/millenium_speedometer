import { buildPrEvents, progressionFor, progressionImprovementPct, prCountByKey, recordKeysByActivity, progressionSparkline, PrHistory } from '../src/records/history';

describe('buildPrEvents', () => {
  it('creates events only for improved keys with values', () => {
    const ev = buildPrEvents(['5k', 'maxSpeed', 'climb'], { '5k': 1400, maxSpeed: 12 }, 't1', 'd1');
    expect(ev.map((e) => e.key).sort()).toEqual(['5k', 'maxSpeed']); // climb had no candidate
    expect(ev[0].tripId).toBe('t1');
  });
});

describe('progression', () => {
  const history: PrHistory = [
    { key: '5k', value: 1600, date: '2026-01-01', tripId: 'a' },
    { key: '5k', value: 1500, date: '2026-03-01', tripId: 'b' },
    { key: '5k', value: 1450, date: '2026-05-01', tripId: 'c' },
    { key: 'maxSpeed', value: 12, date: '2026-02-01', tripId: 'd' },
    { key: 'maxSpeed', value: 15, date: '2026-04-01', tripId: 'e' },
  ];
  it('progressionFor is chronological', () => {
    const p = progressionFor(history, '5k');
    expect(p.map((e) => e.value)).toEqual([1600, 1500, 1450]);
  });
  it('improvement % is positive for faster times and higher speeds', () => {
    expect(progressionImprovementPct(progressionFor(history, '5k'))).toBeGreaterThan(0); // time dropped
    expect(progressionImprovementPct(progressionFor(history, 'maxSpeed'))).toBeGreaterThan(0); // speed rose
    expect(progressionImprovementPct([history[0]])).toBe(0); // single event
  });
  it('counts and key ordering', () => {
    expect(prCountByKey(history)).toEqual({ '5k': 3, maxSpeed: 2 });
    expect(recordKeysByActivity(history)).toEqual(['5k', 'maxSpeed']); // most-broken first
  });
  it('sparkline caps length', () => {
    const many: PrHistory = Array.from({ length: 30 }, (_, i) => ({ key: '5k', value: 1600 - i, date: `d${i}`, tripId: `t${i}` }));
    expect(progressionSparkline(many, 12).length).toBeLessThanOrEqual(12);
  });
});
