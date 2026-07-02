import { ProbMap, LabelMask, softmaxChannels, argmaxMask, classProbMap, resizeNearest, countClass, classBinary } from '../src/vision/seg/mask';
import { rgbToGray, grayscale, rgbToHsv, normalizeImageNet } from '../src/vision/seg/colorspace';
import { erode, dilate, open, close } from '../src/vision/seg/morphology';
import { connectedComponents, componentStats, largestComponent } from '../src/vision/seg/connected';
import { fitPoly, evalPoly, laneCurvatureRadius, solveLinear } from '../src/vision/seg/laneFit';
import { laneCenterOffset, departureScore, departureSide, vanishingPoint } from '../src/vision/seg/laneGeometry';
import { drivableRatio, clearAheadFraction, roadWidthAt } from '../src/vision/seg/drivable';
import { confusionFromMasks, perClassIoU, meanIoU, pixelAccuracy, diceCoeff } from '../src/vision/seg/segMetrics';
import { MaskEma, maskStability } from '../src/vision/seg/maskTemporal';
import { blendMaskRgb, DEFAULT_PALETTE } from '../src/vision/seg/overlay';
import { extractLanes } from '../src/vision/seg/lanePipeline';

const labelMask = (w: number, h: number, data: number[]): LabelMask => ({ width: w, height: h, data: Uint8Array.from(data) });

describe('mask ops', () => {
  it('softmax normalizes per pixel and argmax picks the max channel', () => {
    const logits: ProbMap = { width: 2, height: 1, channels: 3, data: Float32Array.from([1, 2, 0, 0, 0, 5]) };
    const p = softmaxChannels(logits);
    expect(p.data[0] + p.data[1] + p.data[2]).toBeCloseTo(1, 6);
    const m = argmaxMask(p);
    expect(Array.from(m.data)).toEqual([1, 2]);
    expect(Array.from(classProbMap(p, 2))).toHaveLength(2);
  });
  it('resizeNearest upscales labels and countClass/classBinary work', () => {
    const m = labelMask(2, 2, [0, 1, 2, 1]);
    const big = resizeNearest(m, 4, 4);
    expect(big.width).toBe(4);
    expect(big.data[0]).toBe(0);
    expect(countClass(m, 1)).toBe(2);
    expect(Array.from(classBinary(m, 1))).toEqual([0, 1, 0, 1]);
  });
});

describe('colorspace', () => {
  it('gray/hsv conversions and ImageNet normalize', () => {
    expect(rgbToGray(255, 255, 255)).toBeCloseTo(255, 4);
    expect(Array.from(grayscale(Uint8Array.from([0, 0, 0, 255, 255, 255])))).toEqual([0, 255]);
    const [h, s, v] = rgbToHsv(255, 0, 0);
    expect(h).toBeCloseTo(0, 4);
    expect(s).toBeCloseTo(1, 4);
    expect(v).toBeCloseTo(1, 4);
    const norm = normalizeImageNet(Uint8Array.from([255, 255, 255]), [0.5, 0.5, 0.5], [0.5, 0.5, 0.5]);
    expect(norm[0]).toBeCloseTo(1, 4); // (1 - 0.5)/0.5
  });
});

describe('morphology', () => {
  // 5x5 with a single isolated pixel (speckle) and a 3x3 block.
  const w = 7;
  const h = 5;
  const m = new Uint8Array(w * h);
  m[2 * w + 5] = 1; // isolated speckle
  for (let y = 1; y <= 3; y++) for (let x = 1; x <= 3; x++) m[y * w + x] = 1; // block
  it('erode shrinks, dilate grows, open removes speckle', () => {
    const e = erode(m, w, h);
    expect(e[2 * w + 2]).toBe(1); // block center survives erosion
    expect(e[2 * w + 5]).toBe(0); // speckle erased
    const d = dilate(m, w, h);
    expect(d[0]).toBe(1); // grew into the corner near the block
    const o = open(m, w, h);
    expect(o[2 * w + 5]).toBe(0); // opening removes the isolated speckle
    expect(close(m, w, h)[2 * w + 2]).toBe(1);
  });
});

describe('connected components', () => {
  it('labels two separate blobs and finds the largest', () => {
    // 5x1: two 1-runs separated by a 0.
    const bin = Uint8Array.from([1, 1, 0, 1, 0]);
    const lm = connectedComponents(bin, 5, 1, 4);
    expect(lm.count).toBe(2);
    const stats = componentStats(lm);
    expect(stats[0].area).toBe(2);
    expect(largestComponent(lm)!.area).toBe(2);
  });
});

describe('lane fit', () => {
  it('solveLinear solves a 2x2 system', () => {
    const x = solveLinear([[2, 1], [1, 3]], [5, 10]);
    expect(x![0]).toBeCloseTo(1, 6);
    expect(x![1]).toBeCloseTo(3, 6);
  });
  it('fits a straight line x = 0.2 + 0.4y and evaluates it', () => {
    const ys = [0, 0.25, 0.5, 0.75, 1];
    const xs = ys.map((y) => 0.2 + 0.4 * y);
    const c = fitPoly(ys, xs, 1)!;
    expect(c[0]).toBeCloseTo(0.2, 6);
    expect(c[1]).toBeCloseTo(0.4, 6);
    expect(evalPoly(c, 0.5)).toBeCloseTo(0.4, 6);
    expect(laneCurvatureRadius(c, 0.5)).toBe(Infinity); // straight line
  });
  it('curvature radius is finite for a quadratic', () => {
    expect(laneCurvatureRadius([0, 0, 0.5], 0)).toBeLessThan(Infinity);
  });
});

describe('lane geometry', () => {
  it('computes centered offset and departure', () => {
    const left = [0.3]; // x=0.3 constant
    const right = [0.7]; // x=0.7 constant -> center 0.5
    const off = laneCenterOffset(left, right, 1, 0.5);
    expect(off.laneCenter).toBeCloseTo(0.5, 6);
    expect(off.offset).toBeCloseTo(0, 6);
    expect(departureScore(0)).toBe(0);
    // vehicle at 0.65 -> offset = (0.65-0.5)/0.2 = 0.75
    const off2 = laneCenterOffset(left, right, 1, 0.65);
    expect(off2.offset).toBeCloseTo(0.75, 6);
    expect(departureSide(off2.offset)).toBe('right');
    expect(departureScore(off2.offset)).toBeGreaterThan(0.9);
  });
  it('vanishing point of two converging lines', () => {
    // left: x = 0.5 - 0.5y, right: x = 0.5 + 0.5y -> meet at y=0, x=0.5
    const vp = vanishingPoint([0.5, -0.5], [0.5, 0.5]);
    expect(vp!.y).toBeCloseTo(0, 6);
    expect(vp!.x).toBeCloseTo(0.5, 6);
    expect(vanishingPoint([0.3, 0.4], [0.7, 0.4])).toBeNull(); // parallel
  });
});

describe('drivable area', () => {
  it('ratio, clear-ahead, and road width', () => {
    // 3x3, bottom two rows road in center column.
    const m = labelMask(3, 3, [0, 0, 0, 0, 1, 0, 0, 1, 0]);
    expect(drivableRatio(m, 1)).toBeCloseTo(2 / 9, 6);
    expect(clearAheadFraction(m, 1)).toBeCloseTo(2 / 3, 6); // 2 of 3 rows clear from bottom
    expect(roadWidthAt(m, 1, 1)).toBeCloseTo(1 / 3, 6);
  });
});

describe('seg metrics', () => {
  it('confusion → IoU / accuracy / dice', () => {
    const gt = labelMask(2, 2, [0, 1, 1, 1]);
    const pred = labelMask(2, 2, [0, 1, 1, 0]);
    const conf = confusionFromMasks(pred, gt, 2);
    expect(pixelAccuracy(conf)).toBeCloseTo(0.75, 6);
    const ious = perClassIoU(conf);
    expect(ious[1]).toBeCloseTo(2 / 3, 6);
    expect(meanIoU(conf)).toBeGreaterThan(0);
    expect(diceCoeff(classBinary(pred, 1), classBinary(gt, 1))).toBeCloseTo(2 * 2 / (2 + 3), 6);
    expect(diceCoeff(new Uint8Array(4), new Uint8Array(4))).toBe(1); // two empty masks agree
  });
});

describe('temporal smoothing', () => {
  it('EMA moves toward new frames and stability measures change', () => {
    const ema = new MaskEma(0.5);
    const a: ProbMap = { width: 1, height: 1, channels: 2, data: Float32Array.from([1, 0]) };
    const b: ProbMap = { width: 1, height: 1, channels: 2, data: Float32Array.from([0, 1]) };
    ema.update(a);
    const blended = ema.update(b);
    expect(blended.data[0]).toBeCloseTo(0.5, 6);
    const m1 = labelMask(2, 1, [0, 1]);
    const m2 = labelMask(2, 1, [0, 0]);
    expect(maskStability(m1, m2)).toBeCloseTo(0.5, 6);
  });
});

describe('overlay', () => {
  it('blends palette colour over labeled pixels and leaves background', () => {
    const rgb = new Uint8Array([0, 0, 0, 0, 0, 0]);
    const mask = labelMask(2, 1, [0, 1]);
    const out = blendMaskRgb(rgb, mask, DEFAULT_PALETTE, 1);
    expect(Array.from(out.slice(0, 3))).toEqual([0, 0, 0]); // background untouched
    expect(Array.from(out.slice(3, 6))).toEqual(DEFAULT_PALETTE[1]); // full road tint
  });
});

describe('lane pipeline (end to end on a synthetic mask)', () => {
  it('extracts left/right lanes and a near-centered offset', () => {
    // Build a 15-wide x 12-tall mask with two 3px vertical lane-marking bands centered at x=3
    // and x=11 (3px wide so they survive the opening's 3×3 erosion; well separated so the
    // closing's dilation doesn't bridge them into one blob).
    const w = 15;
    const h = 12;
    const data = new Array(w * h).fill(1); // road everywhere
    for (let y = 0; y < h; y++) {
      for (const cx of [3, 11]) for (const dx of [-1, 0, 1]) data[y * w + (cx + dx)] = 2;
    }
    const res = extractLanes(labelMask(w, h, data), 2, 1);
    expect(res.leftCoeffs).not.toBeNull();
    expect(res.rightCoeffs).not.toBeNull();
    expect(res.offset).not.toBeNull();
    // lane center ≈ (2/8 + 6/8)/2 = 0.5 → vehicle at 0.5 → near-zero offset
    expect(Math.abs(res.offset!.offset)).toBeLessThan(0.2);
    expect(res.side).toBe('center');
  });
});
