import { WorldState } from '../src/perception/worldState';
import { freshnessWeight, isStale, effectiveConfidence } from '../src/perception/staleness';
import { fuseNumeric, fuseInverseVariance, fuseCategorical } from '../src/perception/fusion';
import { entropy, normalizedEntropy, noisyOr, combineAnd, confidenceFromProbs } from '../src/perception/uncertainty';
import { fuseRisk, hazards, tierFor } from '../src/perception/risk';
import { AlertArbiter } from '../src/perception/alertArbiter';
import { planFrame } from '../src/perception/scheduler';
import { LatencyTracker } from '../src/perception/benchmark';
import { ModelRegistry } from '../src/perception/registry';
import { populationStabilityIndex, driftLevel, DriftTracker } from '../src/perception/drift';
import { resolveCapabilities } from '../src/perception/degradation';
import { OnlineTrust } from '../src/perception/trust';
import { PerceptionOrchestrator } from '../src/perception/orchestrator';
import { ModelSpec } from '../src/perception/types';

describe('world state + staleness', () => {
  it('stores readings, ages them, prunes', () => {
    const w = new WorldState();
    w.update('speed', 12, 0.9, 1000);
    expect(w.get<number>('speed')!.value).toBe(12);
    const e = w.entry('speed', 1500, 1000)!; // 500ms old, maxAge 1000
    expect(e.stale).toBe(false);
    expect(e.confidence).toBeCloseTo(0.9 * 0.5, 6); // freshness 0.5
    expect(w.entry('speed', 3000, 1000)!.stale).toBe(true);
    w.prune(3000, 1000);
    expect(w.get('speed')).toBeUndefined();
  });
  it('freshness helpers', () => {
    const v = { value: 1, confidence: 1, t: 0 };
    expect(freshnessWeight(v, 0, 1000)).toBe(1);
    expect(freshnessWeight(v, 500, 1000)).toBeCloseTo(0.5, 6);
    expect(isStale(v, 1500, 1000)).toBe(true);
    expect(effectiveConfidence(v, 500, 1000)).toBeCloseTo(0.5, 6);
  });
});

describe('fusion', () => {
  it('numeric, inverse-variance, categorical', () => {
    expect(fuseNumeric([{ value: 10, confidence: 1 }, { value: 20, confidence: 1 }])).toBeCloseTo(15, 6);
    expect(fuseNumeric([{ value: 10, confidence: 0.9 }, { value: 20, confidence: 0.1 }])).toBeCloseTo(11, 6);
    expect(fuseNumeric([{ value: 5, confidence: 0 }])).toBeNull();
    const iv = fuseInverseVariance([10, 20], [0.01, 10])!;
    expect(iv.value).toBeLessThan(11); // low-variance source dominates
    expect(fuseCategorical([{ label: 'a', confidence: 0.8 }, { label: 'b', confidence: 0.3 }, { label: 'a', confidence: 0.2 }])!.label).toBe('a');
  });
});

describe('uncertainty', () => {
  it('entropy, noisy-OR, AND, confidence', () => {
    expect(entropy([0.5, 0.5])).toBeCloseTo(1, 6);
    expect(normalizedEntropy([0.5, 0.5])).toBeCloseTo(1, 6);
    expect(confidenceFromProbs([1, 0])).toBeCloseTo(1, 6);
    expect(noisyOr([0.5, 0.5])).toBeCloseTo(0.75, 6);
    expect(combineAnd([0.5, 0.5])).toBeCloseTo(0.25, 6);
  });
});

describe('risk fusion', () => {
  it('escalates with hazards and names the dominant one', () => {
    expect(fuseRisk({}).tier).toBe('none');
    const r = fuseRisk({ collisionTtcSec: 1, drowsiness: 0.2 });
    expect(r.score).toBeGreaterThan(0.5);
    expect(r.dominant).toBe('collision');
    expect(tierFor(0.9)).toBe('critical');
    expect(hazards({ distracted: true }).find((h) => h.kind === 'distraction')!.risk).toBeGreaterThan(0);
  });
});

describe('alert arbiter', () => {
  it('surfaces the top tier and respects cooldown', () => {
    const a = new AlertArbiter(1000, 'caution');
    const first = a.select([
      { kind: 'overspeed', tier: 'caution', message: 'slow' },
      { kind: 'collision', tier: 'critical', message: 'brake' },
    ], 0);
    expect(first!.kind).toBe('collision');
    // info tier below minTier → nothing
    expect(a.select([{ kind: 'x', tier: 'info', message: 'i' }], 100)).toBeNull();
    // caution within cooldown → suppressed
    a.select([{ kind: 'overspeed', tier: 'caution', message: 'slow' }], 200);
    expect(a.select([{ kind: 'overspeed', tier: 'caution', message: 'slow' }], 400)).toBeNull();
  });
});

describe('scheduler', () => {
  const specs: ModelSpec[] = [
    { name: 'speed', capability: 'speed', priority: 10, typicalCostMs: 2, intervalMs: 0 },
    { name: 'depth', capability: 'depth_collision', priority: 9, typicalCostMs: 40, intervalMs: 100 },
    { name: 'scene', capability: 'scene_condition', priority: 4, typicalCostMs: 10, intervalMs: 1000 },
  ];
  it('fits to budget by priority and respects intervals', () => {
    const last = new Map<string, number>();
    const d = planFrame(0, specs, last, 33);
    expect(d.run).toContain('speed'); // interval 0 always runs
    expect(d.run).not.toContain('depth'); // 40ms > 33 budget after speed
    // scene not due again until 1000ms after a run
    const last2 = new Map([['scene', 500]]);
    expect(planFrame(800, specs, last2, 33).run).not.toContain('scene');
    expect(planFrame(2000, specs, last2, 33).run).toContain('scene');
  });
});

describe('benchmark', () => {
  it('tracks EMA + percentiles + FPS', () => {
    const t = new LatencyTracker(10, 0.5);
    t.record('m', 10);
    t.record('m', 20);
    const s = t.stats('m');
    expect(s.count).toBe(2);
    expect(s.p95).toBe(20);
    expect(t.estimatedFps(['m'])).toBeGreaterThan(0);
  });
});

describe('registry', () => {
  it('loads specs from meta, tracks health', () => {
    const r = new ModelRegistry();
    expect(r.active().length).toBeGreaterThan(5);
    r.setLoaded('depth', true, 'v2');
    expect(r.get('depth')!.loaded).toBe(true);
    expect(r.byCapability('speed').length).toBeGreaterThan(0);
    expect(r.health().loaded).toBe(1);
  });
});

describe('drift (PSI)', () => {
  it('PSI is ~0 for identical, large for shifted', () => {
    expect(populationStabilityIndex([50, 50], [50, 50])).toBeCloseTo(0, 6);
    expect(populationStabilityIndex([90, 10], [10, 90])).toBeGreaterThan(0.25);
    expect(driftLevel(0.05)).toBe('stable');
    expect(driftLevel(0.3)).toBe('significant');
    const dt = new DriftTracker(2, 4);
    for (let i = 0; i < 4; i++) dt.add(0); // baseline all bin 0
    for (let i = 0; i < 4; i++) dt.add(1); // current all bin 1
    expect(dt.psi()).toBeGreaterThan(0);
  });
});

describe('degradation', () => {
  it('falls back when a capability is down', () => {
    const r = new ModelRegistry();
    const caps = resolveCapabilities(r.active(), new Set(['depth']));
    const collision = caps.find((c) => c.capability === 'depth_collision')!;
    expect(collision.degraded).toBe(true); // depth stale → VO fallback
    expect(collision.reason).toContain('visual_odometry');
  });
});

describe('online trust', () => {
  it('rewards consistent sources, penalizes wrong ones', () => {
    const t = new OnlineTrust();
    for (let i = 0; i < 10; i++) t.observe('good', true);
    for (let i = 0; i < 10; i++) t.observe('bad', false);
    expect(t.trust('good')).toBeGreaterThan(t.trust('bad'));
    expect(t.weight('good', 1)).toBeGreaterThan(t.weight('bad', 1));
  });
});

describe('orchestrator', () => {
  it('plans, records latency, advances run clocks', () => {
    const o = new PerceptionOrchestrator(new ModelRegistry(), 33);
    const plan = o.plan(0);
    expect(plan.run).toContain('speed_fusion'); // always-on
    o.report('depth', 45, 0);
    expect(o.latency.stats('depth').mean).toBeCloseTo(45, 6);
    // next plan at t=10ms: depth just ran (interval 150) so it's not due
    expect(o.plan(10).run).not.toContain('depth');
  });
});
