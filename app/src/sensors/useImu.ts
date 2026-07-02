import { useEffect, useRef } from 'react';
import { Accelerometer, Gyroscope } from 'expo-sensors';
import { ImuSample } from '../types';
import { SAMPLE_RATE_HZ, WINDOW_SIZE } from '../ml/normalize';
import { loadCalibration, getCalibration } from './calibration';

/**
 * Streams accelerometer + gyroscope at ~50Hz into a fixed-capacity ring buffer.
 * expo-sensors delivers accel in g and gyro in rad/s; we convert accel to m/s^2 so
 * units match the training data (and physical reality). The two sensors are sampled
 * independently, so we merge the latest gyro reading into each accel tick.
 *
 * Returns a ref to the ring buffer (not state) to avoid re-rendering at 50Hz; the
 * consumer reads `bufferRef.current` on its own cadence (the gauge tick / window builder).
 */
const G = 9.80665;
const CAPACITY = WINDOW_SIZE * 4; // a few seconds of history for windowing + dropout bridging

export function useImu(): { bufferRef: React.MutableRefObject<ImuSample[]> } {
  const bufferRef = useRef<ImuSample[]>([]);
  const lastGyro = useRef({ gx: 0, gy: 0, gz: 0 });

  useEffect(() => {
    let mounted = true;
    let gyroSub: { remove: () => void } | null = null;
    let accSub: { remove: () => void } | null = null;
    const intervalMs = 1000 / SAMPLE_RATE_HZ;
    loadCalibration().catch(() => {});

    // Subscribe defensively: some devices lack a gyroscope (and rarely an accelerometer).
    // We check availability and wrap each subscription so a missing sensor degrades gracefully
    // (accel-only — the fusion/HAR tolerate zero gyro) instead of crashing the screen.
    (async () => {
      let gyroOk = false;
      let accOk = false;
      try { gyroOk = await Gyroscope.isAvailableAsync(); } catch { gyroOk = false; }
      try { accOk = await Accelerometer.isAvailableAsync(); } catch { accOk = false; }
      if (!mounted) return;

      if (gyroOk) {
        try {
          Gyroscope.setUpdateInterval(intervalMs);
          gyroSub = Gyroscope.addListener(({ x, y, z }) => {
            // Subtract the measured zero-rate bias (feature 4) so stationary drift doesn't
            // leak into the corner/impact detector.
            const bias = getCalibration().gyroBias;
            lastGyro.current = { gx: x - bias.gx, gy: y - bias.gy, gz: z - bias.gz };
          });
        } catch { gyroSub = null; }
      }

      if (accOk) {
        try {
          Accelerometer.setUpdateInterval(intervalMs);
          accSub = Accelerometer.addListener(({ x, y, z }) => {
            const buf = bufferRef.current;
            buf.push({
              t: Date.now(),
              ax: x * G,
              ay: y * G,
              az: z * G,
              gx: lastGyro.current.gx,
              gy: lastGyro.current.gy,
              gz: lastGyro.current.gz,
            });
            if (buf.length > CAPACITY) buf.splice(0, buf.length - CAPACITY);
          });
        } catch { accSub = null; }
      }
    })();

    return () => {
      mounted = false;
      gyroSub?.remove();
      accSub?.remove();
    };
  }, []);

  return { bufferRef };
}
