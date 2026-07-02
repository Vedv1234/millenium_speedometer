import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GpsFix } from '../types';

/**
 * Background trip tracking (feature 1). When enabled, location keeps flowing into a
 * TaskManager task even with the screen off / app backgrounded, via an Android
 * foreground service. The task persists fixes to AsyncStorage; on return to the
 * foreground the SpeedometerScreen drains them into the live TripEngine (deduped by
 * timestamp). JS timers don't run in the background, so this is the reliable path.
 */
export const BG_TASK = 'millenium-bg-location';
const BUFFER_KEY = 'bgtrip:fixes';

function coordsToFix(loc: Location.LocationObject): GpsFix {
  const c = loc.coords;
  const hasSpeed = typeof c.speed === 'number' && c.speed >= 0;
  return {
    t: loc.timestamp,
    lat: c.latitude,
    lon: c.longitude,
    speedMps: hasSpeed ? c.speed : null,
    accuracyM: c.accuracy ?? null,
    hasSpeed,
    headingDeg: typeof c.heading === 'number' && c.heading >= 0 ? c.heading : null,
    altitudeM: typeof c.altitude === 'number' ? c.altitude : null,
  };
}

// Define the task at module load (required by expo-task-manager).
TaskManager.defineTask(BG_TASK, async ({ data, error }) => {
  if (error || !data) return;
  const { locations } = data as { locations: Location.LocationObject[] };
  if (!locations?.length) return;
  try {
    const raw = await AsyncStorage.getItem(BUFFER_KEY);
    const buf: GpsFix[] = raw ? JSON.parse(raw) : [];
    buf.push(...locations.map(coordsToFix));
    await AsyncStorage.setItem(BUFFER_KEY, JSON.stringify(buf));
  } catch {
    // best-effort; never throw out of a background task
  }
});

export async function startBackgroundTracking(): Promise<boolean> {
  const { status } = await Location.requestBackgroundPermissionsAsync();
  if (status !== 'granted') return false;
  const already = await Location.hasStartedLocationUpdatesAsync(BG_TASK);
  if (already) return true;
  await Location.startLocationUpdatesAsync(BG_TASK, {
    accuracy: Location.Accuracy.BestForNavigation,
    timeInterval: 1000,
    distanceInterval: 0,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: 'Millenium Speedometer',
      notificationBody: 'Recording your trip',
      notificationColor: '#5db4ff',
    },
  });
  return true;
}

export async function stopBackgroundTracking(): Promise<void> {
  if (await Location.hasStartedLocationUpdatesAsync(BG_TASK)) {
    await Location.stopLocationUpdatesAsync(BG_TASK);
  }
}

/** Drain and clear the background buffer (called on foreground resume). */
export async function drainBackgroundFixes(): Promise<GpsFix[]> {
  const raw = await AsyncStorage.getItem(BUFFER_KEY);
  if (!raw) return [];
  await AsyncStorage.removeItem(BUFFER_KEY);
  return JSON.parse(raw) as GpsFix[];
}
