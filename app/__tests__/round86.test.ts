import { TL_STATES, TL_SHAPES, tlHeadOffsets } from '../src/vision/trafficlight/tlConfig';
import { classifyHsv, dominantSignalColor } from '../src/vision/trafficlight/hsvColor';
import { analyzeThirds, litThird } from '../src/vision/trafficlight/bulbLocate';
import { classifyTrafficLight } from '../src/vision/trafficlight/tlClassify';
import { decodeTrafficLight } from '../src/vision/trafficlight/tlDecode';
import { TrafficLightTracker } from '../src/vision/trafficlight/tlStateMachine';
import { stoppingDistanceM, evaluateDilemma } from '../src/vision/trafficlight/dilemmaZone';
import { redLightRisk } from '../src/vision/trafficlight/redLightWarning';
import { stateConfusion, stateAccuracy, transitionValidity } from '../src/vision/trafficlight/tlMetrics';

// Build a packed RGB box: top/mid/bottom thirds filled with given [r,g,b]s. h must be multiple of 3.
function lightBox(w: number, h: number, bands: [number, number, number][]): Uint8Array {
  const a = new Uint8Array(w * h * 3);
  const band = h / 3;
  for (let y = 0; y < h; y++) {
    const bIdx = Math.min(2, Math.floor(y / band));
    const [r, g, b] = bands[bIdx];
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3;
      a[i] = r;
      a[i + 1] = g;
      a[i + 2] = b;
    }
  }
  return a;
}

const OFFC: [number, number, number] = [10, 10, 10];

describe('tl config', () => {
  it('states/shapes and head offsets', () => {
    expect(TL_STATES).toEqual(['red', 'amber', 'green', 'off']);
    expect(TL_SHAPES).toEqual(['circle', 'left', 'forward', 'right']);
    expect(tlHeadOffsets()).toEqual([0, 4]); // state(4), shape(4)
  });
});

describe('HSV colour', () => {
  it('classifies pure colours and dim grey', () => {
    expect(classifyHsv(0, 1, 1)).toBe('red');
    expect(classifyHsv(45, 1, 1)).toBe('amber');
    expect(classifyHsv(120, 1, 1)).toBe('green');
    expect(classifyHsv(0, 0.1, 0.1)).toBe('none'); // unsaturated/dark
    const red = lightBox(6, 6, [[255, 0, 0], OFFC, OFFC]);
    expect(dominantSignalColor(red).color).toBe('red');
  });
});

describe('bulb localization', () => {
  it('finds the lit third and its colour', () => {
    const green = lightBox(6, 6, [OFFC, OFFC, [0, 255, 0]]);
    const thirds = analyzeThirds(green, 6, 6);
    expect(litThird(thirds)).toBe(2); // bottom
    expect(thirds[2].color.color).toBe('green');
  });
});

describe('model-free classification', () => {
  it('red top, green bottom, off when dim', () => {
    expect(classifyTrafficLight(lightBox(6, 6, [[255, 0, 0], OFFC, OFFC]), 6, 6).state).toBe('red');
    expect(classifyTrafficLight(lightBox(6, 6, [OFFC, OFFC, [0, 255, 0]]), 6, 6).state).toBe('green');
    expect(classifyTrafficLight(lightBox(6, 6, [OFFC, OFFC, OFFC]), 6, 6).state).toBe('off');
  });
  it('agreement between colour and position gives high confidence', () => {
    const obs = classifyTrafficLight(lightBox(6, 6, [[255, 0, 0], OFFC, OFFC]), 6, 6);
    expect(obs.byColor).toBe('red');
    expect(obs.byPosition).toBe('red');
    expect(obs.confidence).toBeGreaterThan(0.7);
  });
});

describe('model decode', () => {
  it('decodes state + shape heads', () => {
    const logits = [0, 0, 5, 0, 0, 5, 0, 0]; // green / left
    const d = decodeTrafficLight(logits);
    expect(d.state).toBe('green');
    expect(d.shape).toBe('left');
    expect(d.stateConfidence).toBeGreaterThan(0.9);
  });
});

describe('state machine', () => {
  it('debounces flicker and enforces legal transitions', () => {
    const t = new TrafficLightTracker(300);
    expect(t.update('green', 0).state).toBe('off'); // first real obs, needs debounce from off (legal)
    // 'off'->'green' is legal; after debounce it commits
    t.update('green', 100);
    expect(t.update('green', 400).state).toBe('green');
    // a single 'red' frame (illegal from green) shouldn't flip immediately
    expect(t.update('red', 450).state).toBe('green');
    // sustained amber (legal) commits
    t.update('amber', 500);
    expect(t.update('amber', 850).state).toBe('amber');
  });
});

describe('dilemma zone', () => {
  it('stopping distance grows on low friction; advises stop/go/dilemma', () => {
    expect(stoppingDistanceM(0)).toBe(0);
    expect(stoppingDistanceM(15, 0.3)).toBeGreaterThan(stoppingDistanceM(15, 0.8));
    // far away, can stop
    expect(evaluateDilemma(15, 80, 0.8, 3.5).advice).toBe('stop');
    // close & fast on amber with little distance → can clear
    expect(evaluateDilemma(20, 10, 0.8, 3.5, 12).advice).toBe('go');
  });
});

describe('red-light warning', () => {
  it('warns when red and stopping distance exceeds the gap', () => {
    const risk = redLightRisk('red', 5, 20, 0.7); // 5m to line at 20 m/s → can't stop
    expect(risk.warn).toBe(true);
    expect(risk.overshootM).toBeGreaterThan(0);
    expect(redLightRisk('green', 5, 20, 0.7).warn).toBe(false);
    expect(redLightRisk('red', 200, 5, 0.7).warn).toBe(false); // plenty of room
  });
});

describe('tl metrics', () => {
  it('confusion, accuracy, transition validity', () => {
    const states = TL_STATES as ('red' | 'amber' | 'green' | 'off')[];
    const conf = stateConfusion(['red', 'green'], ['red', 'red'], states);
    expect(conf[0][0]).toBe(1); // red→red
    expect(stateAccuracy(['red', 'green', 'amber'], ['red', 'green', 'red'])).toBeCloseTo(2 / 3, 6);
    expect(transitionValidity(['green', 'amber', 'red', 'green'])).toBe(1);
    expect(transitionValidity(['green', 'red'])).toBe(0);
  });
});
