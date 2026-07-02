import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as Location from 'expo-location';
import { GpsFix } from '../types';

/**
 * Real GPS via expo-location (Android FusedLocationProvider under the hood).
 * Emits the device's Doppler-derived speed (coords.speed, m/s) plus accuracy so the
 * fusion layer knows when GPS is trustworthy. This is the genuine speedometer source.
 *
 * Recovers automatically: if permission is denied and later granted (in OS settings or via the
 * in-app prompt), returning to the foreground re-requests and re-subscribes, and `retry()` forces
 * the same — so the speedometer comes alive without an app restart.
 */
export function useLocation(intervalMs = 500, maxAccuracyM = 0): { fix: GpsFix | null; permission: boolean; error: string | null; retry: () => void } {
  const [fix, setFix] = useState<GpsFix | null>(null);
  const [permission, setPermission] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const subRef = useRef<Location.LocationSubscription | null>(null);

  const retry = useCallback(() => setRetryKey((k) => k + 1), []);

  // Re-attempt when returning to the foreground if we don't yet have permission.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && !permission) setRetryKey((k) => k + 1);
    });
    return () => sub.remove();
  }, [permission]);

  useEffect(() => {
    let mounted = true;
    setError(null);
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (!mounted) return;
      if (status !== 'granted') {
        setPermission(false);
        setError('Location permission denied');
        return;
      }
      setPermission(true);
      subRef.current?.remove();
      subRef.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: intervalMs,
          distanceInterval: 0,
        },
        (loc) => {
          const c = loc.coords;
          // GPS accuracy filter (feature 14): drop fixes worse than the threshold.
          if (maxAccuracyM > 0 && c.accuracy != null && c.accuracy > maxAccuracyM) return;
          const hasSpeed = typeof c.speed === 'number' && c.speed >= 0;
          setFix({
            t: loc.timestamp,
            lat: c.latitude,
            lon: c.longitude,
            speedMps: hasSpeed ? c.speed : null,
            accuracyM: c.accuracy ?? null,
            hasSpeed,
            headingDeg: typeof c.heading === 'number' && c.heading >= 0 ? c.heading : null,
            altitudeM: typeof c.altitude === 'number' ? c.altitude : null,
          });
        }
      );
    })().catch((e) => mounted && setError(String(e)));

    return () => {
      mounted = false;
      subRef.current?.remove();
    };
  }, [intervalMs, maxAccuracyM, retryKey]);

  return { fix, permission, error, retry };
}
