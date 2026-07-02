import { DepthMap, normalizeMinMax, disparityToDepth, applyScale, resizeNearest, sampleBoxValues } from '../src/vision/depth/depthMap';
import { percentile, median, trimmedMean, validFraction } from '../src/vision/depth/depthStats';
import { scaleByKnownObject, metricFromRelative, MetricScaleEstimator } from '../src/vision/depth/scaleCalib';
import { leadVehicleDepth, leadVehicleDistanceM } from '../src/vision/depth/leadVehicle';
import { timeToCollision, followingSeconds, safeGapM, brakingDistanceM, evaluateFollowing } from '../src/vision/depth/collision';
import { nearestObstacleDepth, freeSpaceAheadM } from '../src/vision/depth/freeSpace';
import { DepthEma, depthStability } from '../src/vision/depth/depthTemporal';
import { validityMask, depthGradient, edgeMask, meanGradient } from '../src/vision/depth/depthConfidence';
import { absRel, sqRel, rmse, rmseLog, thresholdAccuracy, scaleInvariantLog } from '../src/vision/depth/depthMetrics';
import { Box } from '../src/vision/boxes';

const dm = (w: number, h: number, data: number[]): DepthMap => ({ width: w, height: h, data: Float32Array.from(data) });

describe('depth map ops', () => {
  it('normalize, disparity→depth, scale, resize', () => {
    expect(Array.from(normalizeMinMax(dm(3, 1, [0, 5, 10])).data)).toEqual([0, 0.5, 1]);
    expect(disparityToDepth(dm(1, 1, [1]), 0).data[0]).toBeCloseTo(1, 6); // 1/1
    const scaled = applyScale(dm(2, 1, [2, 4]), 3);
    expect(Array.from(scaled.data)).toEqual([6, 12]);
    expect(scaled.metric).toBe(true);
    expect(resizeNearest(dm(2, 2, [1, 2, 3, 4]), 4, 4).width).toBe(4);
  });
  it('samples values inside a normalized box', () => {
    const d = dm(4, 4, [
      0, 0, 0, 0,
      0, 5, 5, 0,
      0, 5, 5, 0,
      0, 0, 0, 0,
    ]);
    const box: Box = { x1: 0.25, y1: 0.25, x2: 0.75, y2: 0.75 };
    const vals = sampleBoxValues(d, box);
    expect(vals.every((v) => v === 5)).toBe(true);
    expect(vals).toHaveLength(4);
  });
});

describe('depth stats', () => {
  it('percentile / median / trimmedMean / validFraction', () => {
    expect(percentile([1, 2, 3, 4, 5], 0.5)).toBe(3);
    expect(median([1, 3])).toBe(2);
    expect(trimmedMean([0, 5, 5, 5, 100], 0.2)).toBeCloseTo(5, 6); // drops 0 and 100
    expect(validFraction([1, -1, 2, NaN], 0, 10)).toBeCloseTo(0.5, 6);
  });
});

describe('scale calibration', () => {
  it('recovers and smooths the metric scale', () => {
    expect(scaleByKnownObject(2, 10)).toBe(5); // 10m / rel 2 => scale 5
    expect(metricFromRelative(2, 5)).toBe(10);
    const est = new MetricScaleEstimator(0.5);
    expect(est.ready).toBe(false);
    est.update(4);
    expect(est.value).toBe(4);
    est.update(6);
    expect(est.value).toBeCloseTo(5, 6); // 4 + 0.5*(6-4)
    est.update(-1); // ignored
    expect(est.value).toBeCloseTo(5, 6);
  });
});

describe('lead vehicle distance', () => {
  const d = dm(4, 4, [
    50, 50, 50, 50,
    50, 8, 10, 50,
    50, 9, 11, 50,
    50, 50, 50, 50,
  ]);
  const box: Box = { x1: 0.25, y1: 0.25, x2: 0.75, y2: 0.75 };
  it('uses the near percentile and scales to metres', () => {
    const lead = leadVehicleDepth(d, box, 0.2)!;
    expect(lead.depth).toBeLessThan(11); // near surface, not the far 50s
    expect(lead.samples).toBe(4);
    // map is relative → metric = depth * scale
    const m = leadVehicleDistanceM(d, box, 2, 0.2)!;
    expect(m).toBeCloseTo(lead.depth * 2, 6);
    expect(leadVehicleDistanceM(d, box, 0, 0.2)).toBeNull(); // no scale yet
  });
});

describe('collision kinematics', () => {
  it('TTC, following seconds, safe gap, braking distance', () => {
    expect(timeToCollision(20, 10)).toBe(2);
    expect(timeToCollision(20, 0)).toBeNull(); // not closing
    expect(followingSeconds(20, 10)).toBe(2);
    expect(followingSeconds(20, 0)).toBe(Infinity);
    expect(safeGapM(10, 2)).toBe(20);
    expect(brakingDistanceM(0)).toBe(0);
    expect(brakingDistanceM(10)).toBeGreaterThan(10); // reaction + braking
  });
  it('tiers the following distance', () => {
    expect(evaluateFollowing(60, 10).tier).toBe('safe'); // 6s gap
    expect(evaluateFollowing(18, 10).tier).toBe('close'); // 1.8s gap, just past braking distance
    expect(evaluateFollowing(5, 10).tier).toBe('danger'); // 0.5s gap, inside braking distance
    expect(evaluateFollowing(null, 10).tier).toBe('unknown');
    expect(evaluateFollowing(1, 0).tier).toBe('safe'); // stopped
  });
});

describe('free space', () => {
  it('finds the nearest obstacle and free distance ahead', () => {
    // center column has a near value (3) in the lower half.
    const w = 4;
    const h = 4;
    const data = new Array(w * h).fill(50);
    data[3 * w + 1] = 3; // bottom row, center-ish
    data[3 * w + 2] = 3;
    const d = dm(w, h, data);
    expect(nearestObstacleDepth(d, 0.5, 0.3)).toBe(3);
    expect(freeSpaceAheadM(d, 100, 0.5, 0.3)).toBe(3);
    const clear = dm(w, h, new Array(w * h).fill(80));
    expect(freeSpaceAheadM(clear, 100, 0.5, 0.3)).toBe(80);
  });
});

describe('temporal depth', () => {
  it('EMA blends and stability measures relative change', () => {
    const ema = new DepthEma(0.5);
    ema.update(dm(2, 1, [10, 10]));
    const blended = ema.update(dm(2, 1, [20, 20]));
    expect(blended.data[0]).toBeCloseTo(15, 6);
    expect(depthStability(dm(2, 1, [10, 10]), dm(2, 1, [10, 12]), 0.1)).toBeCloseTo(0.5, 6); // one within 10%, one not
  });
});

describe('depth confidence', () => {
  it('validity mask, gradient, edge mask', () => {
    const d = dm(2, 2, [1, -1, 5, Infinity]);
    expect(Array.from(validityMask(d, 0, 10))).toEqual([1, 0, 1, 0]);
    // a flat 3x3 has zero gradient at the center; a step has a nonzero one.
    const flat = dm(3, 3, [1, 1, 1, 1, 1, 1, 1, 1, 1]);
    expect(meanGradient(flat)).toBeCloseTo(0, 6);
    const step = dm(3, 3, [0, 0, 0, 0, 0, 0, 9, 9, 9]);
    expect(depthGradient(step)[3 * 1 + 1]).toBeGreaterThan(0); // center has vertical edge
    expect(edgeMask(step, 1)[3 * 1 + 1]).toBe(1);
  });
});

describe('depth metrics', () => {
  it('are zero/perfect for identical, positive for error', () => {
    const gt = [10, 20, 30];
    expect(absRel(gt, gt)).toBeCloseTo(0, 9);
    expect(sqRel(gt, gt)).toBeCloseTo(0, 9);
    expect(rmse(gt, gt)).toBeCloseTo(0, 9);
    expect(rmseLog(gt, gt)).toBeCloseTo(0, 9);
    expect(thresholdAccuracy(gt, gt)).toBe(1);
    expect(scaleInvariantLog(gt, gt)).toBeCloseTo(0, 9);
    expect(absRel([12, 18], [10, 20])).toBeGreaterThan(0);
    expect(rmse([12, 18], [10, 20])).toBeCloseTo(2, 6);
    // scale-invariant: a constant scale factor → ~0 error
    expect(scaleInvariantLog([20, 40, 60], [10, 20, 30])).toBeCloseTo(0, 6);
  });
});
