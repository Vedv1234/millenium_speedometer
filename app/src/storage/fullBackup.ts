import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { AUX_KEY_NAMES } from './keys';
import { buildBundle, parseBundle, bundleToEntries, bundleEntryCount } from '../backup/bundle';

/**
 * Orchestrates app-data backup/restore over the auxiliary stores (round 60).
 * Generic over AsyncStorage keys, so adding a store only means adding a key to keys.ts.
 */
export async function gatherAppData() {
  const entries = await AsyncStorage.multiGet(AUX_KEY_NAMES);
  return buildBundle(entries as [string, string | null][]);
}

export async function exportAppData(): Promise<void> {
  const bundle = await gatherAppData();
  const uri = `${FileSystem.cacheDirectory}speedometer-appdata.json`;
  await FileSystem.writeAsStringAsync(uri, JSON.stringify(bundle, null, 2));
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/json', dialogTitle: 'Back up app data' });
  }
}

/** Returns how many entries were restored, or throws on an invalid file. */
export async function importAppData(): Promise<number> {
  const res = await DocumentPicker.getDocumentAsync({ type: 'application/json', copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.[0]) return 0;
  const json = await FileSystem.readAsStringAsync(res.assets[0].uri);
  const bundle = parseBundle(json); // throws if malformed/foreign
  const entries = bundleToEntries(bundle);
  if (entries.length) await AsyncStorage.multiSet(entries);
  return bundleEntryCount(bundle);
}
