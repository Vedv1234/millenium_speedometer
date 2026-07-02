import { windowStats, accelMagnitudeSeries, dominantFrequencyHz } from '../src/ml/features';
import { softmax, topMargin, normalizedEntropy, argmax } from '../src/ml/calibrate';
import { classifyHeuristic } from '../src/ml/heuristicHar';
import { ModeSmoother } from '../src/ml/modeSmoother';
import { estimateCadenceSpm } from '../src/ml/cadence';
import { StrideCalibrator, defaultStrideLengthM } from '../src/ml/stride';
import { ResidualMonitor } from '../src/ml/residual';
import { OnlineBiasCorrector } from '../src/ml/biasCorrect';
import { windowQuality } from '../src/ml/windowQuality';
import { autoLabelFromGps, tallyAutoLabels } from '../src/ml/autoLabel';
import { datasetBalance } from '../src/ml/datasetBalance';
import { segmentModes, runs } from '../src/ml/changePoint';
import { parseVersion, compareModelVersion, isNewerModel, modelAgeDays, isStale } from '../src/ml/version';
import { TransportMode } from '../src/types';

const WINDOW = 128;
const SR = 50;
const CH = 6;

/** Build a synthetic [128*6] window: az = g + amp*sin(2π f t), rest 0 + optional noise. */
function synthWindow(amp: number, freqHz: number, gyro = 0): Float32Array {
  const w = new Float32Array(WINDOW * CH);
  for (let i = 0; i < WINDOW; i++) {
    const t = i / SR;
    const b = i * CH;
    w[b + 2] = 9.81 + amp * Math.sin(2 * Math.PI * freqHz * t);
    w[b + 3] = gyro * Math.sin(2 * Math.PI * 1.0 * t);
  }
  return w;
}

describe('features', () => {
  it('windowStats captures movement vigor and gravity', () => {
    const still = windowStats(synthWindow(0, 0));
    const moving = windowStats(synthWindow(4, 2.8));
    expect(still.accMagMean).toBeCloseTo(9.81, 1);
    expect(still.accMagStd).toBeLessThan(0.01);
    expect(moving.accMagStd).toBeGreaterThan(still.accMagStd);
  });
  it('dominantFrequencyHz recovers the oscillation frequency', () => {
    const mag = accelMagnitudeSeries(synthWindow(4, 2.5));
    const { hz } = dominantFrequencyHz(mag, SR, 0.7, 4);
    expect(hz).toBeGreaterThan(2.0);
    expect(hz).toBeLessThan(3.0);
  });
});

describe('calibrate', () => {
  it('softmax sums to 1 and respects temperature', () => {
    const p = softmax([2, 1, 0]);
    expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    expect(argmax(p)).toBe(0);
    const sharp = softmax([2, 1, 0], 0.5);
    const soft = softmax([2, 1, 0], 4);
    expect(topMargin(sharp)).toBeGreaterThan(topMargin(soft));
  });
  it('entropy is 0 for certain, 1 for uniform', () => {
    expect(normalizedEntropy([1, 0, 0])).toBeCloseTo(0, 6);
    expect(normalizedEntropy([0.25, 0.25, 0.25, 0.25])).toBeCloseTo(1, 6);
  });
});

describe('heuristic HAR classifier', () => {
  it('detects still / walk / run from real window features', () => {
    expect(classifyHeuristic(synthWindow(0, 0)).mode).toBe('still');
    expect(classifyHeuristic(synthWindow(1.5, 1.9)).mode).toBe('walk');
    expect(classifyHeuristic(synthWindow(4, 2.8)).mode).toBe('run');
  });
  it('returns a normalized probability vector', () => {
    const r = classifyHeuristic(synthWindow(1.5, 1.9));
    expect(r.probs.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5);
    expect(r.confidence).toBeGreaterThan(0);
  });
});

describe('mode smoother', () => {
  it('ignores low-confidence and requires persistence to switch', () => {
    const s = new ModeSmoother({ historyLen: 7, minConfidence: 0.4, switchVotes: 4 });
    expect(s.push('walk', 0.2)).toBe('still'); // below confidence gate
    s.push('run', 0.9);
    s.push('run', 0.9);
    s.push('run', 0.9);
    expect(s.mode).toBe('still'); // only 3 votes
    expect(s.push('run', 0.9)).toBe('run'); // 4th vote flips it
  });
});

describe('cadence + stride', () => {
  it('estimates cadence from the accel magnitude rhythm', () => {
    const mag = accelMagnitudeSeries(synthWindow(3, 2.5)); // 2.5 Hz -> 150 spm
    const c = estimateCadenceSpm(mag, SR);
    expect(c.spm).toBeGreaterThan(130);
    expect(c.spm).toBeLessThan(170);
  });
  it('stride calibrator converges toward observed stride', () => {
    const cal = new StrideCalibrator(0.5);
    for (let i = 0; i < 20; i++) cal.update(80, 100); // 0.8 m/step
    expect(cal.strideLengthM).toBeCloseTo(0.8, 1);
    expect(cal.speedFromCadence(120)).toBeCloseTo(0.8 * 2, 1); // 120 spm = 2/s
  });
  it('rejects implausible stride observations', () => {
    const cal = new StrideCalibrator(0.75);
    expect(cal.update(1000, 1)).toBe(false); // 1000 m/step
    expect(cal.sampleCount).toBe(0);
  });
  it('default stride scales with height', () => {
    expect(defaultStrideLengthM(180, 'run')).toBeGreaterThan(defaultStrideLengthM(180, 'walk'));
  });
});

describe('residual monitor', () => {
  it('judges ML against the Kalman baseline once enough samples exist', () => {
    const m = new ResidualMonitor();
    for (let i = 0; i < 40; i++) {
      const truth = 5 + Math.sin(i);
      m.add(truth, truth + 0.1, truth + 0.5); // ML closer than Kalman
    }
    expect(m.verdict()!.mlBetter).toBe(true);
    expect(m.mlStats.mae).toBeLessThan(m.baselineStats.mae);
  });
  it('returns null verdict before min samples', () => {
    const m = new ResidualMonitor();
    m.add(5, 5, 5);
    expect(m.verdict()).toBeNull();
  });
});

describe('online bias corrector', () => {
  it('learns a gain/offset that reduces systematic ML error', () => {
    const c = new OnlineBiasCorrector(0.05);
    // ML consistently reads 80% of truth -> corrector should scale up.
    for (let i = 0; i < 300; i++) {
      const truth = 2 + (i % 10);
      c.observe(truth * 0.8, truth);
    }
    const before = Math.abs(8 * 0.8 - 8);
    const after = Math.abs(c.apply(8 * 0.8) - 8);
    expect(after).toBeLessThan(before);
  });
});

describe('window quality', () => {
  it('accepts a clean window', () => {
    expect(windowQuality(synthWindow(2, 2)).accept).toBe(true);
  });
  it('rejects non-finite and flatlined windows', () => {
    const bad = synthWindow(1, 1);
    bad[10] = NaN;
    expect(windowQuality(bad).accept).toBe(false);
    const flat = new Float32Array(WINDOW * CH); // all zeros: flatlined + bad gravity
    expect(windowQuality(flat).accept).toBe(false);
  });
});

describe('auto-label from GPS', () => {
  it('labels clear speeds confidently and overlap zones weakly', () => {
    expect(autoLabelFromGps(0.1).mode).toBe('still');
    expect(autoLabelFromGps(1.2).mode).toBe('walk');
    expect(autoLabelFromGps(20).mode).toBe('vehicle');
    expect(autoLabelFromGps(3).confidence).toBeLessThan(autoLabelFromGps(0.1).confidence);
  });
  it('tallies labels', () => {
    const t = tallyAutoLabels([0, 1.2, 1.5, 20]);
    expect(t.walk).toBe(2);
    expect(t.vehicle).toBe(1);
  });
});

describe('dataset balance', () => {
  it('scores even sets high and skewed sets low, recommends scarcest', () => {
    const even = datasetBalance({ still: 10, walk: 10, run: 10, bike: 10, vehicle: 10 });
    const skew = datasetBalance({ still: 100, walk: 1, run: 1, bike: 1, vehicle: 1 });
    expect(even.balanceScore).toBeGreaterThan(skew.balanceScore);
    expect(even.balanceScore).toBeCloseTo(1, 5);
    expect(skew.recommend).not.toBe('still');
  });
});

describe('mode segmentation', () => {
  it('merges short blips into surrounding bouts', () => {
    const stream: TransportMode[] = [
      'walk', 'walk', 'walk', 'walk', 'run', 'walk', 'walk', 'walk', 'walk',
    ];
    const bouts = segmentModes(stream, 3);
    expect(bouts.length).toBe(1);
    expect(bouts[0].mode).toBe('walk');
  });
  it('keeps genuine multi-bout sessions', () => {
    const stream: TransportMode[] = [
      'walk', 'walk', 'walk', 'walk', 'vehicle', 'vehicle', 'vehicle', 'vehicle', 'vehicle',
    ];
    const bouts = segmentModes(stream, 3);
    expect(bouts.map((b) => b.mode)).toEqual(['walk', 'vehicle']);
  });
  it('runs collapses contiguous values', () => {
    expect(runs(['still', 'still', 'walk'] as TransportMode[]).length).toBe(2);
  });
});

describe('model version', () => {
  it('parses and compares semver with pre-release tags', () => {
    expect(parseVersion('1.4.0').minor).toBe(4);
    expect(compareModelVersion('1.0.0', '0.9.9')).toBe(1);
    expect(compareModelVersion('0.0.1-bootstrap', '0.0.1')).toBe(-1); // release beats pre-release
    expect(isNewerModel('1.2.0', '1.1.9')).toBe(true);
  });
  it('computes age and staleness', () => {
    const now = Date.parse('2026-06-15T00:00:00Z');
    const created = '2026-03-01T00:00:00Z';
    expect(modelAgeDays(created, now)).toBeGreaterThan(100);
    expect(isStale(created, 90, now)).toBe(true);
    expect(isStale(created, 200, now)).toBe(false);
  });
});
