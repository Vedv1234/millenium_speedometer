import { useEffect, useRef, useState, useCallback } from 'react';
import { FaceModel } from './faceModel';
import { DriverMonitor, DriverAssessment } from './driverMonitor';

const IDLE: DriverAssessment = {
  ear: 0, mar: 0, perclos: 0, blinkRatePerMin: 0, yawnCount: 0,
  pose: { yaw: 0, pitch: 0, roll: 0 }, gaze: { x: 0, y: 0, fromIris: false },
  drowsiness: 0, drowsinessLevel: 'alert', distracted: false, attention: 'attentive', faceQuality: 0,
};

/**
 * Driver-monitoring hook (round 84): front-camera face crop → landmark model → the pure
 * DriverMonitor pipeline (EAR/PERCLOS/blink/yawn/head-pose/gaze → drowsiness + distraction →
 * attention state). Feed face-crop frames via `processFrame` — the documented native integration
 * point (front camera + a face detector to crop, same pattern as rounds 79–83). No-ops until the
 * landmark model loads.
 */
export function useDriverMonitor(enabled: boolean) {
  const modelRef = useRef<FaceModel | null>(null);
  const monitorRef = useRef(new DriverMonitor());
  const [assessment, setAssessment] = useState<DriverAssessment>(IDLE);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!enabled) {
      setReady(false);
      setAssessment(IDLE);
      monitorRef.current.reset();
      return;
    }
    const m = new FaceModel();
    m.load().then(() => {
      if (cancelled) return;
      modelRef.current = m;
      setReady(m.loaded);
    });
    return () => {
      cancelled = true;
      modelRef.current = null;
    };
  }, [enabled]);

  const processFrame = useCallback((rgb: Uint8Array, width: number, height: number) => {
    const m = modelRef.current;
    if (!m || !m.loaded) return;
    const landmarks = m.landmarks(rgb, width, height);
    setAssessment(monitorRef.current.update(landmarks, width, height, Date.now()));
  }, []);

  return { ...assessment, ready, processFrame };
}
