import AsyncStorage from '@react-native-async-storage/async-storage';
import type { TransportMode } from '../types';

/**
 * Recording profiles (feature 14): saved presets of mode + speed limit + gauge style,
 * one-tap applied before a ride (e.g. "Bike commute", "Highway").
 */
export interface RecordingProfile {
  id: string;
  name: string;
  mode: TransportMode;
  speedLimitKmh: number;
  gaugeStyle: string;
}

const KEY = 'profiles:v1';

export async function listProfiles(): Promise<RecordingProfile[]> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as RecordingProfile[]) : [];
}

export async function addProfile(p: Omit<RecordingProfile, 'id'>): Promise<RecordingProfile> {
  const profile: RecordingProfile = { ...p, id: `${Date.now()}` };
  const all = await listProfiles();
  await AsyncStorage.setItem(KEY, JSON.stringify([...all, profile]));
  return profile;
}

export async function removeProfile(id: string): Promise<void> {
  const all = await listProfiles();
  await AsyncStorage.setItem(KEY, JSON.stringify(all.filter((p) => p.id !== id)));
}
