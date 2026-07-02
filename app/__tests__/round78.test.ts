import { LowPass, HighPass, movingAverage, medianFilter } from '../src/ml/filters';
import { GravityFilter, linearAccelMagnitude } from '../src/ml/orientation';
import { isStationary, stationarityScore } from '../src/ml/zupt';
import { detectSteps } from '../src/ml/stepDetect';
import { positionSpeedMps, isGpsOutlier, accuracyWeight, dopplerConsistency } from '../src/ml/gpsQuality';
import { analyzeSampleRate } from '../src/ml/sampleRate';
import { DriftMonitor } from '../src/ml/drift';
import { fuseProbs, ensembleClassify } from '../src/ml/ensemble';
import { BayesianModeFilter } from '../src/ml/bayesMode';
import { normalizeDeg, headingDelta, tiltCompensatedHeading, integrateYaw } from '../src/ml/heading';
import { quantize, dequantize, quantizeArray, deriveQuantParams } from '../src/ml/quantize';
import { accelMagnitudeSeries } from '../src/ml/features';
import { GpsFix } from '../src/types';

const WINDOW = 128;
const SR = 50;
const CH = 6;

function synthWindow(amp: number, freqHz: number, gyro = 0, gravity = 9.81): Float32Array {
  const w = new Float32Array(WINDOW * CH);
  for (let i = 0; i < WINDOW; i++) {
    const t = i / SR;
    const b = i * CH;
    w[b + 2] = gravity + amp * Math.sin(2 * Math.PI * freqHz * t);
    w[b + 3] = gyro * Math.sin(2 * Math.PI * 1.0 * t);
  }
  return w;
}

const fix = (over: Partial<GpsFix> = {}): GpsFix => ({
  t: 0, lat: 51.5, lon: -0.1, speedMps: 5, accuracyM: 5, hasSpeed: true, headingDeg: 0, altitudeM: null, ...over,
});

describe('filters', () => {
  it('low-pass converges to a constant input', () => {
    const lp = new LowPass(0.3);
    let v = 0;
    for (let i = 0; i < 100; i++) v = lp.next(10);
    expect(v).toBeCloseTo(10, 3);
  });
  it('high-pass removes a DC offset', () => {
    const hp = new HighPass(0.2);
    let v = 0;
    for (let i = 0; i < 200; i++) v = hp.next(7);
    expect(Math.abs(v)).toBeLessThan(0.5);
  });
  it('median filter kills a single spike', () => {
    const out = medianFilter([1, 1, 50, 1, 1], 3);
    expect(out[2]).toBe(1);
  });
  it('moving average smooths', () => {
    const out = movingAverage([0, 10, 0, 10], 2);
    expect(out[3]).toBeCloseTo(5, 6);
  });
});

describe('orientation / gravity separation', () => {
  it('isolates gravity and leaves near-zero linear accel at rest', () => {
    const g = new GravityFilter(0.1);
    let split = g.update(0, 0, 9.81);
    for (let i = 0; i < 200; i++) split = g.update(0, 0, 9.81);
    expect(split.gravity[2]).toBeCloseTo(9.81, 2);
    expect(Math.abs(split.linear[2])).toBeLessThan(0.05);
  });
  it('detects horizontal linear acceleration', () => {
    const g = new GravityFilter(0.02);
    let split = g.update(0, 0, 9.81);
    for (let i = 0; i < 100; i++) split = g.update(0, 0, 9.81);
    split = g.update(3, 0, 9.81); // sudden forward push
    expect(split.horizontal).toBeGreaterThan(1);
  });
  it('linearAccelMagnitude subtracts a gravity vector', () => {
    expect(linearAccelMagnitude(0, 0, 9.81, [0, 0, 9.81])).toBeCloseTo(0, 6);
  });
});

describe('ZUPT', () => {
  it('flags a still window and clears a moving one', () => {
    expect(isStationary(synthWindow(0, 0))).toBe(true);
    expect(isStationary(synthWindow(4, 2.8))).toBe(false);
    expect(stationarityScore(synthWindow(0, 0))).toBeGreaterThan(0.9);
  });
});

describe('step detection', () => {
  it('counts foot-strikes from a periodic signal', () => {
    const mag = accelMagnitudeSeries(synthWindow(4, 2.5)); // 2.5 Hz over 2.56 s ≈ 6 steps
    const r = detectSteps(mag, SR);
    expect(r.steps).toBeGreaterThanOrEqual(5);
    expect(r.steps).toBeLessThanOrEqual(7);
    expect(r.cadenceSpm).toBeGreaterThan(120);
  });
});

describe('GPS quality', () => {
  it('derives position speed and flags teleports', () => {
    const a = fix({ t: 0, lat: 51.5, lon: -0.1 });
    const b = fix({ t: 1000, lat: 51.5, lon: -0.1 + 0.0001 }); // ~7 m in 1 s
    expect(positionSpeedMps(a, b)).toBeGreaterThan(3);
    const teleport = fix({ t: 1000, lat: 52.5, lon: -0.1 }); // ~111 km in 1 s
    expect(isGpsOutlier(a, teleport)).toBe(true);
    expect(isGpsOutlier(a, b)).toBe(false);
  });
  it('weights by accuracy and checks doppler consistency', () => {
    expect(accuracyWeight(5)).toBe(1);
    expect(accuracyWeight(100)).toBe(0);
    expect(accuracyWeight(29)).toBeCloseTo(0.5, 1);
    expect(dopplerConsistency(5, 5.5).agrees).toBe(true);
    expect(dopplerConsistency(5, 20).agrees).toBe(false);
  });
});

describe('sample-rate analysis', () => {
  it('estimates a clean 50 Hz stream as healthy', () => {
    const ts = Array.from({ length: 50 }, (_, i) => i * 20);
    const r = analyzeSampleRate(ts, 50);
    expect(r.hz).toBeCloseTo(50, 0);
    expect(r.healthy).toBe(true);
    expect(r.droppedFraction).toBeLessThan(0.05);
  });
  it('detects dropped samples', () => {
    const ts = [0, 20, 200, 220, 400]; // big gaps
    const r = analyzeSampleRate(ts, 50);
    expect(r.droppedFraction).toBeGreaterThan(0.2);
    expect(r.healthy).toBe(false);
  });
});

describe('drift monitor', () => {
  it('reports near-zero drift for in-distribution windows and high for shifted ones', () => {
    const ok = new DriftMonitor();
    for (let i = 0; i < 10; i++) ok.addWindow(synthWindow(1, 2, 0, 9.81)); // gravity ~ meta mean
    expect(ok.report().drifted).toBe(false);

    const shifted = new DriftMonitor();
    for (let i = 0; i < 10; i++) shifted.addWindow(synthWindow(1, 2, 0, 40)); // gravity way off
    expect(shifted.report().drifted).toBe(true);
  });
});

describe('ensemble', () => {
  it('fuses probability vectors by weight', () => {
    const f = fuseProbs([1, 0], 1, [0, 1], 1);
    expect(f[0]).toBeCloseTo(0.5, 6);
    expect(fuseProbs(null, 1, [0.2, 0.8], 1)[1]).toBeCloseTo(0.8, 6);
  });
  it('lets a confident TFLite vector dominate the heuristic', () => {
    const r = ensembleClassify([0.05, 0.05, 0.9, 0, 0], [0.4, 0.3, 0.1, 0.1, 0.1], 0.8);
    expect(r.mode).toBe('run');
  });
});

describe('bayesian mode filter', () => {
  it('converges to consistent evidence but resists single blips', () => {
    const bf = new BayesianModeFilter(0.9);
    const walkLk = [0.1, 0.7, 0.1, 0.05, 0.05];
    for (let i = 0; i < 5; i++) bf.update(walkLk);
    expect(bf.mode).toBe('walk');
    // one noisy run window shouldn't immediately flip a well-established walk
    bf.update([0.1, 0.2, 0.6, 0.05, 0.05]);
    expect(bf.mode).toBe('walk');
  });
});

describe('heading fusion', () => {
  it('normalizes and diffs angles', () => {
    expect(normalizeDeg(-90)).toBe(270);
    expect(headingDelta(10, 350)).toBeCloseTo(20, 6);
  });
  it('flat phase: tilt-compensated heading equals the planar atan2', () => {
    // Phone flat (gravity on z), magnetic north along +x -> heading ~0/360.
    const h = tiltCompensatedHeading(0, 0, 9.81, 1, 0, 0);
    expect(Math.min(h, 360 - h)).toBeLessThan(1);
  });
  it('integrates yaw rate', () => {
    expect(integrateYaw(0, Math.PI / 2, 1)).toBeCloseTo(90, 4); // 90 deg/s for 1 s
  });
});

describe('quantization', () => {
  it('round-trips within one quantization step', () => {
    const scale = 0.05;
    const zp = -10;
    const q = quantize(2.5, scale, zp, 'int8');
    expect(dequantize(q, scale, zp)).toBeCloseTo(2.5, 1);
  });
  it('clamps to the int8 range', () => {
    expect(quantize(1000, 0.01, 0, 'int8')).toBe(127);
    expect(quantize(-1000, 0.01, 0, 'int8')).toBe(-128);
  });
  it('quantizes arrays and derives params from a range', () => {
    expect(quantizeArray([0, 1], 0.5, 0).length).toBe(2);
    const p = deriveQuantParams(-1, 1, 'int8');
    expect(p.scale).toBeGreaterThan(0);
  });
});
