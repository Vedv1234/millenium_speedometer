import {
  SIGN_CLASSES, signName, signIndex, limitForIndex, isSpeedLimitSign, isEndOfLimitSign,
} from '../src/vision/signLabels';
import {
  softmax, topK, confidentClass, TemporalVoter, detectedLimit,
} from '../src/vision/signPostprocess';
import { evaluateOverspeed, SpeedLimitTracker } from '../src/vision/speedLimit';

const N = SIGN_CLASSES.length;
const oneHot = (name: string, p = 0.95): number[] => {
  const v = new Array(N).fill((1 - p) / (N - 1));
  v[signIndex(name)] = p;
  return v;
};

describe('sign labels', () => {
  it('maps names, indices, and limits', () => {
    expect(limitForIndex(signIndex('speed_50'))).toBe(50);
    expect(limitForIndex(signIndex('end_of_limit'))).toBe(0);
    expect(limitForIndex(signIndex('stop'))).toBeNull();
    expect(signName(signIndex('speed_30'))).toBe('speed_30');
  });
  it('classifies limit vs end-of-limit vs other', () => {
    expect(isSpeedLimitSign(signIndex('speed_120'))).toBe(true);
    expect(isSpeedLimitSign(signIndex('end_of_limit'))).toBe(false);
    expect(isEndOfLimitSign(signIndex('end_of_limit'))).toBe(true);
    expect(isSpeedLimitSign(signIndex('stop'))).toBe(false);
  });
});

describe('postprocess', () => {
  it('softmax normalizes and topK ranks', () => {
    const p = softmax([3, 1, 0]);
    expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    expect(topK(p, 1)[0].index).toBe(0);
  });
  it('confidence gate rejects ambiguous frames', () => {
    expect(confidentClass(oneHot('speed_50'), 0.6)).toBe(signIndex('speed_50'));
    expect(confidentClass(new Array(N).fill(1 / N), 0.6)).toBeNull();
  });
  it('temporal voter needs persistence', () => {
    const v = new TemporalVoter(5, 3, 0.6);
    const p = oneHot('speed_30');
    expect(v.push(p)).toBeNull();
    expect(v.push(p)).toBeNull();
    expect(v.push(p)).toBe(signIndex('speed_30')); // 3rd vote
  });
  it('detectedLimit returns the implied number', () => {
    expect(detectedLimit(oneHot('speed_80'))).toBe(80);
    expect(detectedLimit(oneHot('stop'))).toBeNull();
  });
});

describe('overspeed evaluation', () => {
  it('flags over-limit with severity tiers (kmh)', () => {
    const ok = evaluateOverspeed(50 / 3.6, 50, 'kmh'); // ~50 km/h vs 50
    expect(ok.over).toBe(false);
    expect(ok.severity).toBe('ok');
    const warn = evaluateOverspeed(54 / 3.6, 50, 'kmh'); // 8% over
    expect(warn.over).toBe(true);
    expect(warn.severity).toBe('warn');
    const danger = evaluateOverspeed(60 / 3.6, 50, 'kmh'); // 20% over
    expect(danger.severity).toBe('danger');
    expect(danger.overBy).toBeCloseTo(10, 0);
  });
  it('respects mph units', () => {
    const r = evaluateOverspeed(30 / 2.236936, 30, 'mph'); // 30 mph vs 30
    expect(r.speedDisplay).toBeCloseTo(30, 1);
    expect(r.over).toBe(false);
  });
});

describe('speed-limit tracker', () => {
  it('sets, clears on end-of-limit, and ignores non-limit signs', () => {
    const t = new SpeedLimitTracker(300000);
    expect(t.update(signIndex('speed_50'), 1000)).toBe(50);
    expect(t.update(signIndex('stop'), 2000)).toBe(50); // unchanged
    expect(t.update(signIndex('speed_30'), 3000)).toBe(30);
    expect(t.update(signIndex('end_of_limit'), 4000)).toBeNull();
  });
  it('expires a stale limit', () => {
    const t = new SpeedLimitTracker(60000);
    t.update(signIndex('speed_70'), 0);
    expect(t.currentLimit(30000)).toBe(70);
    expect(t.currentLimit(120000)).toBeNull(); // older than staleMs
  });
  it('null detection leaves the limit intact', () => {
    const t = new SpeedLimitTracker();
    t.update(signIndex('speed_100'), 0);
    expect(t.update(null, 5000)).toBe(100);
  });
});
