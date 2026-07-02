import { useEffect, useState } from 'react';
import { Magnetometer } from 'expo-sensors';

/**
 * Magnetometer-derived heading (feature 14). GPS course-over-ground is only valid while
 * moving; when stationary it's null. This provides a compass heading at standstill by
 * reading the magnetic field vector. Returns degrees (0=N, clockwise) or null.
 *
 * Note: this is uncalibrated magnetic heading (no true-north declination correction),
 * good enough for an at-a-glance compass.
 */
export function useMagnetometer(enabled: boolean): number | null {
  const [heading, setHeading] = useState<number | null>(null);

  useEffect(() => {
    if (!enabled) {
      setHeading(null);
      return;
    }
    Magnetometer.setUpdateInterval(200);
    const sub = Magnetometer.addListener(({ x, y }) => {
      let deg = Math.atan2(y, x) * (180 / Math.PI);
      deg = (deg + 360) % 360;
      setHeading(deg);
    });
    return () => sub.remove();
  }, [enabled]);

  return heading;
}
