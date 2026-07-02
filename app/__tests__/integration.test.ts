import { FrameSource, sharedFrameSource, RgbFrame } from '../src/vision/frameSource';
import { runFrame, ModelRunner } from '../src/vision/visionRuntime';
import { PerceptionOrchestrator } from '../src/perception/orchestrator';
import { ModelRegistry } from '../src/perception/registry';
import { WorldState } from '../src/perception/worldState';
import { overspeedRatio, hazardsFromWorld } from '../src/perception/hazardInputs';
import { fuseRisk } from '../src/perception/risk';
import { ModelSpec } from '../src/perception/types';

import { makeDemoFrame } from '../src/vision/demoFrames';
import { imageStats } from '../src/vision/scene/histogram';
import { classifyTrafficLight } from '../src/vision/trafficlight/tlClassify';
import { summarizeHealth } from '../src/perception/health';
import { setModelUri, resolvedModelUri, modelVersion, hasSyncedModel, clearModelUris } from '../src/vision/modelUris';
import { MODEL_CATALOG, modelStatusRows, statusLabel } from '../src/vision/modelCatalog';

const frame = (t: number): RgbFrame => ({ data: new Uint8Array(12), width: 2, height: 2, t });

describe('frame source', () => {
  it('fans frames out to subscribers and tracks producer state', () => {
    const fs = new FrameSource();
    expect(fs.hasProducer).toBe(false);
    const seen: number[] = [];
    const unsub = fs.subscribe((f) => seen.push(f.t));
    fs.push(frame(1));
    fs.push(frame(2));
    expect(seen).toEqual([1, 2]);
    expect(fs.hasProducer).toBe(true);
    expect(fs.latest!.t).toBe(2);
    unsub();
    fs.push(frame(3));
    expect(seen).toEqual([1, 2]); // unsubscribed
    expect(sharedFrameSource).toBeInstanceOf(FrameSource);
  });
});

describe('vision runtime', () => {
  it('runs only scheduled+attached models and reports latency', () => {
    const specs: ModelSpec[] = [
      { name: 'a', capability: 'speed', priority: 10, typicalCostMs: 1, intervalMs: 0 },
      { name: 'b', capability: 'lane', priority: 5, typicalCostMs: 100, intervalMs: 0 }, // over budget? interval 0 → always
    ];
    const reg = new ModelRegistry(specs);
    const orch = new PerceptionOrchestrator(reg, 33);
    const calls: string[] = [];
    const runners = new Map<string, ModelRunner>([
      ['a', () => calls.push('a')],
      ['b', () => calls.push('b')],
    ]);
    let clock = 0;
    const res = runFrame(orch, frame(0), runners, 0, () => (clock += 5));
    expect(res.ran).toContain('a');
    expect(calls).toContain('a');
    expect(orch.latency.stats('a').count).toBe(1);
  });

  it('skips models with no attached runner', () => {
    const reg = new ModelRegistry([{ name: 'x', capability: 'speed', priority: 1, typicalCostMs: 1, intervalMs: 0 }]);
    const orch = new PerceptionOrchestrator(reg, 33);
    const res = runFrame(orch, frame(0), new Map(), 0);
    expect(res.ran).toHaveLength(0); // planned but no runner
  });
});

describe('overspeed + world hazards', () => {
  it('overspeedRatio is 0 under the limit, positive over it', () => {
    expect(overspeedRatio(10, null)).toBe(0); // no limit known
    expect(overspeedRatio(50 / 3.6, 50)).toBeCloseTo(0, 6); // exactly at 50 km/h
    expect(overspeedRatio(60 / 3.6, 50)).toBeCloseTo(0.2, 6); // 20% over
  });

  it('hazardsFromWorld pulls fresh entries and drops stale ones', () => {
    const w = new WorldState();
    w.update('overspeed', { ratio: 0.2 }, 0.9, 1000);
    w.update('driver_attention', { drowsiness: 0.7, distracted: true }, 0.8, 1000);
    const h = hazardsFromWorld(w, 1200, 1500);
    expect(h.overspeedRatio).toBeCloseTo(0.2, 6);
    expect(h.drowsiness).toBeCloseTo(0.7, 6);
    expect(h.distracted).toBe(true);
    // far in the future → everything stale → dropped
    const stale = hazardsFromWorld(w, 99999, 1500);
    expect(stale.overspeedRatio).toBeUndefined();
    expect(stale.drowsiness).toBeUndefined();
  });

  it('fused risk escalates from the assembled world hazards', () => {
    const w = new WorldState();
    w.update('driver_attention', { drowsiness: 0.9, distracted: false }, 0.9, 0);
    const risk = fuseRisk(hazardsFromWorld(w, 10));
    expect(risk.score).toBeGreaterThan(0.3);
    expect(risk.dominant).toBe('drowsiness');
  });
});

describe('demo frames drive the heuristic classifiers', () => {
  it('night is dark, fog is low-contrast, day is bright', () => {
    expect(imageStats(makeDemoFrame('night').data).brightness).toBeLessThan(50);
    expect(imageStats(makeDemoFrame('day_clear').data).brightness).toBeGreaterThan(140);
    expect(imageStats(makeDemoFrame('fog').data).contrast).toBeLessThan(10);
  });
  it('red/green light frames classify by HSV', () => {
    const red = makeDemoFrame('red_light');
    expect(classifyTrafficLight(red.data, red.width, red.height).state).toBe('red');
    const green = makeDemoFrame('green_light');
    expect(classifyTrafficLight(green.data, green.width, green.height).state).toBe('green');
  });
});

describe('system health summary', () => {
  it('idle without a camera, ok when loaded, degraded when models missing', () => {
    expect(summarizeHealth({ total: 5, enabled: 2, loaded: 2 }, false, 0, 'none').status).toBe('idle');
    expect(summarizeHealth({ total: 5, enabled: 2, loaded: 2 }, true, 30, 'none').status).toBe('ok');
    expect(summarizeHealth({ total: 5, enabled: 3, loaded: 1 }, true, 30, 'caution').status).toBe('degraded');
  });
});

describe('model-uri delivery registry', () => {
  it('prefers a synced uri and reports version', () => {
    clearModelUris();
    expect(resolvedModelUri('depth')).toBeUndefined();
    expect(modelVersion('depth')).toBe('bundled');
    setModelUri('depth', 'file:///cache/depth.tflite', 'v2');
    expect(resolvedModelUri('depth')).toBe('file:///cache/depth.tflite');
    expect(hasSyncedModel('depth')).toBe(true);
    expect(modelVersion('depth')).toBe('v2');
    clearModelUris();
  });
});

describe('model catalogue', () => {
  it('lists every shipped model and formats delivery status', () => {
    clearModelUris();
    const rows = modelStatusRows(modelVersion, hasSyncedModel);
    expect(rows.length).toBe(MODEL_CATALOG.length);
    expect(rows.find((r) => r.name === 'har')!.kind).toBe('imu');
    const depthRow = rows.find((r) => r.name === 'depth')!;
    expect(statusLabel(depthRow)).toContain('bundled');
    setModelUri('scene', 'file:///cache/scene.tflite', 'v9');
    const synced = modelStatusRows(modelVersion, hasSyncedModel).find((r) => r.name === 'scene')!;
    expect(statusLabel(synced)).toContain('synced');
    // heuristic-fallback models say so when bundled
    const sceneBundled = MODEL_CATALOG.find((r) => r.name === 'traffic_light')!;
    expect(sceneBundled.fallback).toBe('heuristic');
    clearModelUris();
  });
});
