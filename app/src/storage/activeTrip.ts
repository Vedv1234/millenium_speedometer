import AsyncStorage from '@react-native-async-storage/async-storage';
import { TripSnapshot } from '../trip/tripEngine';

/**
 * Persists an in-progress trip snapshot for crash recovery (feature 13). The speedometer
 * saves a snapshot periodically while a trip is active and clears it on a clean stop. On
 * launch, any leftover snapshot is recovered and finalized into a saved trip.
 */
const KEY = 'activeTrip:snapshot';

export async function saveActiveSnapshot(snap: TripSnapshot): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(snap));
}

export async function loadActiveSnapshot(): Promise<TripSnapshot | null> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as TripSnapshot) : null;
}

export async function clearActiveSnapshot(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}
