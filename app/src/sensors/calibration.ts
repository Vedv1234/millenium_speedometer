import AsyncStorage from '@react-native-async-storage/async-storage';
import { Accelerometer, Gyroscope } from 'expo-sensors';
import { SAMPLE_RATE_HZ } from '../ml/normalize';

/**
 * Stationary IMU calibration (feature 4, round 3). With the phone held still we measure
 * the gyroscope's zero-rate bias and the accelerometer's gravity magnitude. Subtracting
 * the gyro bias removes drift that would otherwise trip the corner/impact detector, and
 * the measured gravity magnitude makes motion-intensity estimates device-accurate.
 */
const G = 9.80665;
const KEY = 'imu:calibration:v1';

export interface Calibration {
  gyroBias: { gx: number; gy: number; gz: number };
  gravityMag: number; // measured |accel| at rest (≈ 9.81, but device-specific)
  capturedUtc: string;
}

const DEFAULT: Calibration = {
  gyroBias: { gx: 0, gy: 0, gz: 0 },
  gravityMag: G,
  capturedUtc: '',
};

let cached: Calibration = DEFAULT;

export async function loadCalibration(): Promise<Calibration> {
  const raw = await AsyncStorage.getItem(KEY);
  cached = raw ? { ...DEFAULT, ...JSON.parse(raw) } : DEFAULT;
  return cached;
}

/** Synchronous accessor for the hot path (useImu). Call loadCalibration() once at start. */
export function getCalibration(): Calibration {
  return cached;
}

/**
 * Capture ~`durationMs` of stationary samples and persist the result.
 * Resolves with the new calibration. The caller should instruct the user to keep the
 * phone flat and still.
 */
export function runCalibration(durationMs = 2500): Promise<Calibration> {
  return new Promise((resolve) => {
    const accel: number[] = [];
    const gyro: { gx: number; gy: number; gz: number }[] = [];
    Accelerometer.setUpdateInterval(1000 / SAMPLE_RATE_HZ);
    Gyroscope.setUpdateInterval(1000 / SAMPLE_RATE_HZ);

    const accSub = Accelerometer.addListener(({ x, y, z }) =>
      accel.push(Math.sqrt(x * x + y * y + z * z) * G)
    );
    const gyroSub = Gyroscope.addListener(({ x, y, z }) => gyro.push({ gx: x, gy: y, gz: z }));

    setTimeout(async () => {
      accSub.remove();
      gyroSub.remove();
      const mean = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
      const cal: Calibration = {
        gyroBias: {
          gx: mean(gyro.map((g) => g.gx)),
          gy: mean(gyro.map((g) => g.gy)),
          gz: mean(gyro.map((g) => g.gz)),
        },
        gravityMag: accel.length ? mean(accel) : G,
        capturedUtc: new Date().toISOString(),
      };
      cached = cal;
      await AsyncStorage.setItem(KEY, JSON.stringify(cal));
      resolve(cal);
    }, durationMs);
  });
}
