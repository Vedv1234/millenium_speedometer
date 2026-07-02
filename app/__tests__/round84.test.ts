import { FaceLandmarks, Point, dist, centroid, interocularDistance } from '../src/vision/dms/landmarks';
import { eyeAspectRatio, avgEAR } from '../src/vision/dms/eyeAspectRatio';
import { BlinkDetector } from '../src/vision/dms/blink';
import { Perclos } from '../src/vision/dms/perclos';
import { mouthAspectRatio, YawnDetector } from '../src/vision/dms/yawn';
import { headPose } from '../src/vision/dms/headPose';
import { estimateGaze, isLookingAway } from '../src/vision/dms/gaze';
import { DistractionMonitor } from '../src/vision/dms/distraction';
import { drowsinessScore, drowsinessLevel } from '../src/vision/dms/drowsiness';
import { AttentionMonitor } from '../src/vision/dms/attentionState';
import { faceQuality } from '../src/vision/dms/faceQuality';
import { DriverBaseline, relativeEyeClosure } from '../src/vision/dms/calibration';
import { normalizedMeanError, meanLandmarkError, classificationAccuracy } from '../src/vision/dms/dmsMetrics';
import { landmarksFromFlat } from '../src/vision/dms/parseLandmarks';
import { DriverMonitor } from '../src/vision/dms/driverMonitor';

const P = (x: number, y: number): Point => ({ x, y });
// width 4, vertical openings 2 → EAR 0.5
const openEye = (cx: number, cy: number, open = 1): Point[] => [
  P(cx, cy), P(cx + 1, cy - open), P(cx + 3, cy - open), P(cx + 4, cy), P(cx + 3, cy + open), P(cx + 1, cy + open),
];
const mouth = (cx: number, cy: number, open = 1): Point[] => [
  P(cx, cy), P(cx + 1, cy - open), P(cx + 2, cy - open), P(cx + 3, cy - open), P(cx + 4, cy), P(cx + 3, cy + open), P(cx + 2, cy + open), P(cx + 1, cy + open),
];
function face(open = 1, mouthOpen = 0.4): FaceLandmarks {
  return { leftEye: openEye(0, 10, open), rightEye: openEye(20, 10, open), mouth: mouth(10, 24, mouthOpen), noseTip: P(12, 17) };
}

describe('landmark primitives', () => {
  it('dist, centroid, interocular distance', () => {
    expect(dist(P(0, 0), P(3, 4))).toBe(5);
    expect(centroid([P(0, 0), P(2, 2)])).toEqual({ x: 1, y: 1 });
    expect(interocularDistance(face())).toBeCloseTo(20, 6); // eye centroids at x=2 and x=22
  });
});

describe('eye aspect ratio', () => {
  it('is ~0.5 open and small when closed', () => {
    expect(eyeAspectRatio(openEye(0, 10, 1))).toBeCloseTo(0.5, 6);
    expect(eyeAspectRatio(openEye(0, 10, 0.05))).toBeLessThan(0.1);
    expect(avgEAR(face(1))).toBeCloseTo(0.5, 6);
  });
});

describe('blink detection', () => {
  it('counts a blink after closure then reopening', () => {
    const b = new BlinkDetector(0.21, 2, 60000);
    b.update(0.3, 0); // open
    b.update(0.1, 100); // closed 1
    b.update(0.1, 200); // closed 2
    const ev = b.update(0.3, 300); // reopen → blink
    expect(ev.blinked).toBe(true);
    expect(b.blinkRatePerMin(300)).toBeGreaterThan(0);
  });
});

describe('PERCLOS', () => {
  it('measures the fraction of closed time', () => {
    const p = new Perclos(10000, 0.2);
    p.update(0.3, 0); // first sample, dt 0
    p.update(0.1, 1000); // closed for 1000ms
    p.update(0.3, 2000); // open for 1000ms
    expect(p.value()).toBeCloseTo(0.5, 6);
  });
});

describe('yawn', () => {
  it('MAR and yawn completion after sustained opening', () => {
    expect(mouthAspectRatio(mouth(10, 24, 1))).toBeCloseTo(0.5, 6);
    const y = new YawnDetector(0.6, 3);
    for (let i = 0; i < 4; i++) y.update(0.8); // sustained high MAR
    const ev = y.update(0.2); // closes → completes
    expect(ev.completed).toBe(true);
    expect(y.yawnCount).toBe(1);
  });
});

describe('head pose', () => {
  it('neutral face is ~level, nose shift yaws', () => {
    const p = headPose(face());
    expect(Math.abs(p.roll)).toBeLessThan(1);
    expect(Math.abs(p.yaw)).toBeLessThan(15); // nose near eye midline
    const turned: FaceLandmarks = { ...face(), noseTip: P(20, 17) }; // nose toward right eye
    expect(headPose(turned).yaw).toBeGreaterThan(headPose(face()).yaw);
  });
});

describe('gaze', () => {
  it('derives gaze from head pose when no iris, flags looking away', () => {
    const g = estimateGaze(face(), { yaw: 45, pitch: 0, roll: 0 });
    expect(g.fromIris).toBe(false);
    expect(g.x).toBeCloseTo(1, 6);
    expect(isLookingAway(g, 0.5)).toBe(true);
    expect(isLookingAway({ x: 0.1, y: 0.1, fromIris: true }, 0.5)).toBe(false);
  });
});

describe('distraction', () => {
  it('flags sustained head-turn beyond the duration', () => {
    const d = new DistractionMonitor(25, 2000, 0.5);
    const pose = { yaw: 40, pitch: 0, roll: 0 };
    const gaze = { x: 0.9, y: 0, fromIris: false };
    expect(d.update(pose, gaze, 0).distracted).toBe(false);
    expect(d.update(pose, gaze, 2500).distracted).toBe(true);
    expect(d.update({ yaw: 0, pitch: 0, roll: 0 }, { x: 0, y: 0, fromIris: false }, 3000).distracted).toBe(false);
  });
});

describe('drowsiness', () => {
  it('score rises with PERCLOS; levels threshold', () => {
    expect(drowsinessScore({ perclos: 0, blinkRatePerMin: 17, yawnRatePerMin: 0 })).toBeCloseTo(0, 2);
    const high = drowsinessScore({ perclos: 0.4, blinkRatePerMin: 40, yawnRatePerMin: 3 });
    expect(high).toBeGreaterThan(0.6);
    expect(drowsinessLevel(high)).toBe('drowsy');
    expect(drowsinessLevel(0.1)).toBe('alert');
  });
});

describe('attention state machine', () => {
  it('switches to drowsy only after the hold time (hysteresis)', () => {
    const a = new AttentionMonitor(800);
    expect(a.update({ facePresent: true, drowsiness: 'drowsy', distracted: false }, 0)).toBe('attentive');
    expect(a.update({ facePresent: true, drowsiness: 'drowsy', distracted: false }, 500)).toBe('attentive');
    expect(a.update({ facePresent: true, drowsiness: 'drowsy', distracted: false }, 900)).toBe('drowsy');
    expect(a.update({ facePresent: false, drowsiness: 'alert', distracted: false }, 5000)).toBe('drowsy'); // pending
    expect(a.update({ facePresent: false, drowsiness: 'alert', distracted: false }, 6000)).toBe('no_face');
  });
});

describe('face quality', () => {
  it('gates on presence, size, centering', () => {
    expect(faceQuality(null, 100, 100).present).toBe(false);
    const q = faceQuality(face(), 40, 40, 0.08); // iod 20 of 40 → big & centered
    expect(q.present).toBe(true);
    expect(q.sizeOk).toBe(true);
    expect(q.score).toBeGreaterThan(0);
    expect(faceQuality(face(), 1000, 1000, 0.08).sizeOk).toBe(false); // tiny face
  });
});

describe('calibration', () => {
  it('learns a neutral baseline and relative closure', () => {
    const b = new DriverBaseline();
    for (let i = 0; i < 12; i++) b.addSample(0.3, 0.2, 0, 0);
    expect(b.ready).toBe(true);
    expect(b.neutralEAR).toBeCloseTo(0.3, 6);
    expect(b.closedThreshold(0.6)).toBeCloseTo(0.18, 6);
    expect(relativeEyeClosure(0.3, 0.3)).toBeCloseTo(0, 6); // open
    expect(relativeEyeClosure(0, 0.3)).toBeCloseTo(1, 6); // fully closed
  });
});

describe('DMS metrics + parse', () => {
  it('NME, mean error, accuracy, flat-array parse', () => {
    const gt = [P(0, 0), P(1, 0), P(2, 0)];
    const pred = [P(0, 1), P(1, 1), P(2, 1)];
    expect(normalizedMeanError(pred, gt, 2)).toBeCloseTo(0.5, 6);
    expect(meanLandmarkError(pred, gt)).toBeCloseTo(1, 6);
    expect(classificationAccuracy(['a', 'b'], ['a', 'x'])).toBeCloseTo(0.5, 6);
    const flat = new Float32Array(21 * 2).fill(0.5);
    const lm = landmarksFromFlat(flat, 100, 100);
    expect(lm.leftEye).toHaveLength(6);
    expect(lm.noseTip).toEqual({ x: 50, y: 50 });
  });
});

describe('driver monitor pipeline', () => {
  it('reports a face and stays attentive for an alert driver', () => {
    const m = new DriverMonitor();
    let a = m.update(face(1, 0.3), 40, 40, 0);
    a = m.update(face(1, 0.3), 40, 40, 100);
    expect(a.faceQuality).toBeGreaterThan(0);
    expect(a.ear).toBeCloseTo(0.5, 6);
    expect(a.attention).toBe('attentive');
  });
  it('returns no_face when no landmarks after the hold', () => {
    const m = new DriverMonitor();
    m.update(null, 40, 40, 0);
    m.update(null, 40, 40, 1000);
    const a = m.update(null, 40, 40, 2000);
    expect(a.attention).toBe('no_face');
  });
});
