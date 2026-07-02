import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { Trip } from '../types';
import { listTrips, loadTrip, saveTrip } from './trips';

/**
 * Full backup export/import of all trips as a single JSON file (feature 13). Lets users
 * move their history between devices or keep an offline archive, independent of cloud sync.
 */
interface Backup {
  app: 'millenium-speedometer';
  version: 1;
  exportedUtc: string;
  trips: Trip[];
}

export async function exportBackup(): Promise<void> {
  const summaries = await listTrips();
  const trips: Trip[] = [];
  for (const s of summaries) {
    const t = await loadTrip(s.id);
    if (t) trips.push(t);
  }
  const backup: Backup = {
    app: 'millenium-speedometer',
    version: 1,
    exportedUtc: new Date().toISOString(),
    trips,
  };
  const uri = `${FileSystem.cacheDirectory}speedometer-backup.json`;
  await FileSystem.writeAsStringAsync(uri, JSON.stringify(backup));
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/json', dialogTitle: 'Export backup' });
  }
}

/** Import a backup file, merging trips (skips ids already present). Returns count added. */
export async function importBackup(): Promise<number> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', '*/*'] });
  if (res.canceled || !res.assets?.[0]) return 0;
  const raw = await FileSystem.readAsStringAsync(res.assets[0].uri);
  const backup = JSON.parse(raw) as Backup;
  if (backup.app !== 'millenium-speedometer' || !Array.isArray(backup.trips)) {
    throw new Error('Not a valid backup file');
  }
  const existing = new Set((await listTrips()).map((t) => t.id));
  let added = 0;
  for (const t of backup.trips) {
    if (existing.has(t.id)) continue;
    await saveTrip(t);
    added++;
  }
  return added;
}
