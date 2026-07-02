import { SCENE_HEADS, headOffsets, SCENE_TOTAL_CLASSES } from '../src/vision/scene/sceneLabels';
import { decodeAllHeads, decodeHead } from '../src/vision/scene/multiHead';
import { imageStats, lumaHistogram } from '../src/vision/scene/histogram';
import { visibilityScore, hasGlare, fogLikelihood } from '../src/vision/scene/visibility';
import { classifySceneHeuristic } from '../src/vision/scene/heuristicScene';
import { estimateFriction, followingMultiplier } from '../src/vision/scene/friction';
import { safeSpeedAdvice } from '../src/vision/scene/safeSpeedAdvice';
import { SceneVoter } from '../src/vision/scene/temporalVote';
import { reliabilityBins, expectedCalibrationError, brierScore } from '../src/vision/scene/calibration';
import { accuracy, macroF1, confusion, perClassF1 } from '../src/vision/scene/sceneMetrics';
import { assembleScene } from '../src/vision/scene/sceneAssess';

// Build a packed RGB buffer of a constant gray level.
const solid = (n: number, level: number): Uint8Array => {
  const a = new Uint8Array(n * 3);
  a.fill(level);
  return a;
};

describe('scene labels', () => {
  it('head offsets and total classes', () => {
    expect(SCENE_HEADS.map((h) => h.name)).toEqual(['weather', 'time_of_day', 'road_surface']);
    expect(headOffsets()).toEqual([0, 4, 7]); // 4 + 3 + 3
    expect(SCENE_TOTAL_CLASSES).toBe(10);
  });
});

describe('multi-head decode', () => {
  it('splits concatenated logits and argmaxes each head', () => {
    const logits = [0, 5, 0, 0, 0, 0, 5, 0, 5, 0]; // rain / night / wet
    const heads = decodeAllHeads(logits);
    expect(heads[0].label).toBe('rain');
    expect(heads[1].label).toBe('night');
    expect(heads[2].label).toBe('wet');
    expect(heads[0].confidence).toBeGreaterThan(0.9);
    expect(decodeHead(SCENE_HEADS[0], logits, 0).probs.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
  });
});

describe('image stats', () => {
  it('brightness, contrast, glare from a frame', () => {
    expect(lumaHistogram(solid(4, 100))[100]).toBe(4);
    const dark = imageStats(solid(100, 20));
    expect(dark.brightness).toBeCloseTo(20, 0);
    expect(dark.contrast).toBeCloseTo(0, 4); // uniform
    const bright = imageStats(solid(100, 250));
    expect(bright.glare).toBeCloseTo(1, 6); // all near-white
  });
});

describe('visibility', () => {
  it('low contrast → low visibility, fog likelihood up', () => {
    expect(visibilityScore({ brightness: 128, contrast: 60, entropy: 5, glare: 0 })).toBeCloseTo(1, 2);
    expect(visibilityScore({ brightness: 150, contrast: 5, entropy: 1, glare: 0 })).toBeLessThan(0.2);
    expect(hasGlare({ brightness: 200, contrast: 10, entropy: 1, glare: 0.2 })).toBe(true);
    expect(fogLikelihood({ brightness: 160, contrast: 8, entropy: 2, glare: 0 })).toBeGreaterThan(0.6);
  });
});

describe('heuristic fallback', () => {
  it('classifies night from low brightness, fog from low contrast', () => {
    const night = classifySceneHeuristic({ brightness: 30, contrast: 40, entropy: 5, glare: 0 });
    expect(night.find((h) => h.name === 'time_of_day')!.label).toBe('night');
    const fog = classifySceneHeuristic({ brightness: 160, contrast: 6, entropy: 2, glare: 0 });
    expect(fog.find((h) => h.name === 'weather')!.label).toBe('fog');
  });
});

describe('friction + advice', () => {
  it('grip drops on wet/snow and tightens following + speed', () => {
    expect(estimateFriction({ weather: 'clear', roadSurface: 'dry' })).toBeGreaterThan(0.7);
    expect(estimateFriction({ weather: 'snow', roadSurface: 'snow_ice' })).toBeLessThan(0.25);
    expect(followingMultiplier({ weather: 'rain', roadSurface: 'wet' })).toBeGreaterThan(1);
    const dry = safeSpeedAdvice({ weather: 'clear', roadSurface: 'dry' }, 1, 100);
    expect(dry.speedFactor).toBeCloseTo(1, 6);
    expect(dry.recommendedSpeedKmh).toBe(100);
    const wet = safeSpeedAdvice({ weather: 'rain', roadSurface: 'wet' }, 0.5, 100);
    expect(wet.recommendedSpeedKmh).toBeLessThan(100);
    expect(wet.reasons.length).toBeGreaterThan(0);
  });
});

describe('temporal voter', () => {
  it('smooths flicker toward the persistent class', () => {
    const v = new SceneVoter(0.5);
    const heads = (w: number) => decodeAllHeads([w === 0 ? 5 : 0, w === 1 ? 5 : 0, 0, 0, 5, 0, 0, 5, 0, 0]);
    v.update(heads(0)); // clear
    const out = v.update(heads(0)); // still clear → confident clear
    expect(out[0].label).toBe('clear');
  });
});

describe('calibration metrics', () => {
  it('reliability bins, ECE, Brier', () => {
    expect(expectedCalibrationError([1, 1], [true, true])).toBeCloseTo(0, 4); // ~0 modulo the conf clamp
    expect(expectedCalibrationError([1, 1], [true, false])).toBeGreaterThan(0.4);
    const bins = reliabilityBins([0.95, 0.05], [true, false], 10);
    expect(bins[9].count).toBe(1);
    expect(brierScore([[1, 0]], [0])).toBe(0);
    expect(brierScore([[1, 0]], [1])).toBeCloseTo(2, 6);
  });
});

describe('scene metrics', () => {
  it('accuracy and macro-F1', () => {
    expect(accuracy([0, 1, 2], [0, 1, 1])).toBeCloseTo(2 / 3, 6);
    const conf = confusion([0, 1, 1], [0, 1, 0], 2);
    expect(perClassF1(conf).length).toBe(2);
    expect(macroF1([0, 0, 1, 1], [0, 0, 1, 1], 2)).toBeCloseTo(1, 6);
  });
});

describe('scene assembly', () => {
  it('combines heads + stats into friction + advice', () => {
    const heads = decodeAllHeads([0, 5, 0, 0, 5, 0, 0, 0, 5, 0]); // rain / day / wet
    const stats = { brightness: 120, contrast: 15, entropy: 4, glare: 0 };
    const scene = assembleScene(heads, stats, 100);
    expect(scene.weather).toBe('rain');
    expect(scene.roadSurface).toBe('wet');
    expect(scene.friction).toBeLessThan(0.6);
    expect(scene.advice.recommendedSpeedKmh).toBeLessThanOrEqual(100);
    // a low-confidence head abstains to the default.
    const weak = decodeAllHeads([1, 1.1, 1, 1, 5, 0, 0, 5, 0, 0]);
    expect(assembleScene(weak, stats, null, 0.9).weather).toBe('clear');
  });
});
