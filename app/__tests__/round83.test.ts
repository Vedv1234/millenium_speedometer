import { Gray, sobelX, sobelY, gradientMagnitude } from '../src/vision/flow/gradients';
import { harrisResponse, shiTomasiResponse, detectCorners } from '../src/vision/flow/corners';
import { solveFlow, lucasKanade, trackPoints } from '../src/vision/flow/lucasKanade';
import { medianFlow, meanFlow, magnitudeStats, flowMagnitude, FlowVector } from '../src/vision/flow/flowField';
import { downsample2x, buildPyramid } from '../src/vision/flow/pyramid';
import { focusOfExpansion, flowDivergence, timeToContactFrames } from '../src/vision/flow/foe';
import { compensateRotation, egoSpeedFromFlow, calibrateFlowScale } from '../src/vision/flow/egoSpeed';
import { inlierMask, filterInliers, inlierRatio } from '../src/vision/flow/flowOutliers';
import { FlowEma, flowConsistency } from '../src/vision/flow/flowTemporal';
import { flowConfidence } from '../src/vision/flow/flowConfidence';
import { endpointError, meanEPE, angularError, flAll } from '../src/vision/flow/flowMetrics';
import { fuseSpeeds, fuseVoWithReference } from '../src/vision/flow/voFusion';
import { estimateEgoMotion } from '../src/vision/flow/visualOdometry';

// A smooth Gaussian bump image; translating it = an exact optical-flow ground truth.
function bump(size: number, cx: number, cy: number, sigma = 2.5): Gray {
  const data = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      data[y * size + x] = 255 * Math.exp(-(((x - cx) ** 2) + (y - cy) ** 2) / (2 * sigma * sigma));
    }
  }
  return { width: size, height: size, data };
}

const fv = (x: number, y: number, u: number, v: number): FlowVector => ({ x, y, u, v });

describe('gradients', () => {
  it('sobelX responds to a horizontal ramp, sobelY to a vertical one', () => {
    const ramp: Gray = { width: 4, height: 4, data: Float32Array.from([0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3]) };
    expect(sobelX(ramp)[1 * 4 + 1]).toBeGreaterThan(0); // increasing left→right
    expect(sobelY(ramp)[1 * 4 + 1]).toBeCloseTo(0, 6); // constant top→bottom
    expect(gradientMagnitude(Float32Array.from([3]), Float32Array.from([4]))[0]).toBe(5);
  });
});

describe('corner responses', () => {
  it('Shi–Tomasi = min eigenvalue, Harris combines det/trace', () => {
    expect(shiTomasiResponse(2, 2, 0)).toBeCloseTo(2, 6);
    expect(shiTomasiResponse(5, 0, 0)).toBeCloseTo(0, 6); // edge → 0
    expect(harrisResponse(2, 2, 0)).toBeCloseTo(4 - 0.04 * 16, 6);
  });
  it('detects the junction of a 2-D step', () => {
    const size = 12;
    const data = new Float32Array(size * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) data[y * size + x] = x >= 6 && y >= 6 ? 100 : 0;
    const corners = detectCorners({ width: size, height: size, data }, { maxCorners: 5, threshold: 0.2 });
    expect(corners.length).toBeGreaterThan(0);
    expect(corners.some((c) => Math.abs(c.x - 6) <= 2 && Math.abs(c.y - 6) <= 2)).toBe(true);
  });
});

describe('lucas–kanade', () => {
  it('solveFlow inverts the structure tensor exactly', () => {
    const f = solveFlow(1, 1, 0, -1, -2)!; // M=I → u=-ixt, v=-iyt
    expect(f.u).toBeCloseTo(1, 6);
    expect(f.v).toBeCloseTo(2, 6);
    expect(solveFlow(0, 0, 0, 1, 1)).toBeNull(); // degenerate
  });
  it('recovers a 1-px translation of a bump', () => {
    const a = bump(16, 8, 8);
    const b = bump(16, 9, 8); // shifted +1 in x
    const f = lucasKanade(a, b, 8, 8, 3)!;
    expect(f).not.toBeNull();
    expect(f.u).toBeGreaterThan(0.5);
    expect(f.u).toBeLessThan(1.5);
    expect(Math.abs(f.v)).toBeLessThan(0.4);
  });
});

describe('flow field', () => {
  it('median, mean, magnitude stats', () => {
    const vs = [fv(0, 0, 1, 0), fv(1, 0, 2, 0), fv(2, 0, 9, 0)];
    expect(medianFlow(vs)).toEqual({ u: 2, v: 0 });
    expect(meanFlow(vs).u).toBeCloseTo(4, 6);
    expect(flowMagnitude({ u: 3, v: 4 })).toBe(5);
    expect(magnitudeStats(vs).max).toBe(9);
  });
});

describe('pyramid', () => {
  it('downsamples by averaging 2×2 blocks', () => {
    const img: Gray = { width: 4, height: 4, data: Float32Array.from([
      1, 1, 2, 2, 1, 1, 2, 2, 3, 3, 4, 4, 3, 3, 4, 4,
    ]) };
    const d = downsample2x(img);
    expect(d.width).toBe(2);
    expect(Array.from(d.data)).toEqual([1, 2, 3, 4]);
    expect(buildPyramid(img, 3).length).toBeGreaterThanOrEqual(2);
  });
});

describe('focus of expansion + TTC', () => {
  it('finds the FoE of radially expanding flow', () => {
    // vectors radiate from (5,5): flow ∝ (x-5, y-5)
    const vs = [fv(7, 5, 2, 0), fv(5, 7, 0, 2), fv(3, 5, -2, 0), fv(5, 3, 0, -2)];
    const foe = focusOfExpansion(vs)!;
    expect(foe.x).toBeCloseTo(5, 4);
    expect(foe.y).toBeCloseTo(5, 4);
    const div = flowDivergence(vs, foe);
    expect(div).toBeGreaterThan(0);
    expect(timeToContactFrames(div)).toBeGreaterThan(0);
    expect(timeToContactFrames(0)).toBeNull();
  });
});

describe('ego speed', () => {
  it('rotation compensation, speed, and scale calibration', () => {
    expect(compensateRotation({ u: 10, v: 0 }, 0.05, 0, 100)).toEqual({ u: 5, v: 0 }); // subtract 0.05*100
    expect(egoSpeedFromFlow(2, 30, 0.01)).toBeCloseTo(0.6, 6); // 2*0.01*30
    expect(calibrateFlowScale(2, 30, 0.6)).toBeCloseTo(0.01, 6); // inverse
  });
});

describe('outlier rejection', () => {
  it('keeps the dominant cluster and drops a wild vector', () => {
    const vs = [fv(0, 0, 1, 0), fv(1, 0, 1.1, 0), fv(2, 0, 0.9, 0), fv(3, 0, 20, 5)];
    const mask = inlierMask(vs);
    expect(mask[3]).toBe(false);
    expect(filterInliers(vs).length).toBe(3);
    expect(inlierRatio(vs)).toBeCloseTo(0.75, 6);
  });
});

describe('temporal flow', () => {
  it('EMA blends, consistency compares direction & magnitude', () => {
    const ema = new FlowEma(0.5);
    ema.update({ u: 2, v: 0 });
    expect(ema.update({ u: 4, v: 0 }).u).toBeCloseTo(3, 6);
    expect(flowConsistency({ u: 1, v: 0 }, { u: 1, v: 0 })).toBeCloseTo(1, 6);
    expect(flowConsistency({ u: 1, v: 0 }, { u: -1, v: 0 })).toBeCloseTo(0, 6); // opposed
  });
});

describe('confidence', () => {
  it('scales with feature count and inlier ratio', () => {
    expect(flowConfidence(30, 1, 30)).toBeCloseTo(1, 6);
    expect(flowConfidence(15, 1, 30)).toBeCloseTo(0.5, 6);
    expect(flowConfidence(30, 0.5, 30)).toBeCloseTo(0.5, 6);
    expect(flowConfidence(0, 1)).toBe(0);
  });
});

describe('flow metrics', () => {
  it('EPE, angular error, Fl-all', () => {
    expect(endpointError({ u: 4, v: 0 }, { u: 1, v: 0 })).toBe(3);
    expect(meanEPE([{ u: 1, v: 1 }], [{ u: 1, v: 1 }])).toBe(0);
    expect(angularError({ u: 1, v: 0 }, { u: 1, v: 0 })).toBeCloseTo(0, 6);
    expect(flAll([{ u: 5, v: 0 }], [{ u: 0, v: 0 }])).toBe(1);
    expect(flAll([{ u: 1, v: 1 }], [{ u: 1, v: 1 }])).toBe(0);
  });
});

describe('VO fusion', () => {
  it('confidence-weights speed sources', () => {
    expect(fuseSpeeds([{ speedMps: 10, confidence: 1 }, { speedMps: 20, confidence: 1 }])).toBeCloseTo(15, 6);
    expect(fuseSpeeds([{ speedMps: 10, confidence: 0.9 }, { speedMps: 20, confidence: 0.1 }])).toBeCloseTo(11, 6);
    expect(fuseSpeeds([{ speedMps: 10, confidence: 0 }])).toBeNull();
    expect(fuseVoWithReference(99, 0, 12, 0.9)).toBeCloseTo(12, 6); // VO ignored
  });
});

describe('visual odometry pipeline', () => {
  it('estimates rightward ego-flow from a translated textured scene', () => {
    // Two overlapping bumps give trackable corners; translate both +1 px in x.
    const make = (ox: number): Gray => {
      const size = 24;
      const data = new Float32Array(size * size);
      for (const [cx, cy] of [[8, 8], [16, 14], [10, 17]] as [number, number][]) {
        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            data[y * size + x] += 255 * Math.exp(-(((x - cx - ox) ** 2) + (y - cy) ** 2) / (2 * 2.5 * 2.5));
          }
        }
      }
      return { width: size, height: size, data };
    };
    const vo = estimateEgoMotion(make(0), make(1), { maxFeatures: 30 });
    expect(vo.features).toBeGreaterThan(0);
    expect(vo.flow.u).toBeGreaterThan(0.3); // moved right
    expect(Math.abs(vo.flow.v)).toBeLessThan(0.6);
  });
});
