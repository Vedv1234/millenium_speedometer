import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { Trip } from '../types';
import { parseCsv } from './csvParse';

/**
 * Export a trip as CSV (feature 3) — one row per route point, for spreadsheets / analysis.
 * Complements the GPX export with a tabular format.
 */
export function tripToCsv(trip: Trip): string {
  const header = 'time_iso,lat,lon,speed_mps,altitude_m';
  const rows = trip.route.map(
    (p) => `${new Date(p.t).toISOString()},${p.lat.toFixed(6)},${p.lon.toFixed(6)},${p.speedMps.toFixed(2)},${p.alt ?? ''}`
  );
  return [header, ...rows].join('\n');
}

export async function exportTripCsv(trip: Trip): Promise<void> {
  const csv = tripToCsv(trip);
  const safe = trip.startedUtc.replace(/[:.]/g, '-');
  const uri = `${FileSystem.cacheDirectory}trip-${safe}.csv`;
  await FileSystem.writeAsStringAsync(uri, csv);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'text/csv', dialogTitle: 'Export trip CSV' });
  }
}

/** Pick a CSV file and parse it back into a trip (feature 8). */
export async function importCsvFile(): Promise<Trip | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['text/csv', 'text/comma-separated-values', '*/*'] });
  if (res.canceled || !res.assets?.[0]) return null;
  const text = await FileSystem.readAsStringAsync(res.assets[0].uri);
  return parseCsv(text);
}
