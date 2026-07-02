import AsyncStorage from '@react-native-async-storage/async-storage';

/** Tracks whether the first-run onboarding has been completed (feature 1). */
const KEY = 'onboarding:done:v1';

export async function isOnboarded(): Promise<boolean> {
  return (await AsyncStorage.getItem(KEY)) === '1';
}

export async function setOnboarded(): Promise<void> {
  await AsyncStorage.setItem(KEY, '1');
}
