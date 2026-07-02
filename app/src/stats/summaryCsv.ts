import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { TripSummary } from '../storage/trips';
import { summariesToCsv } from './summaryCsvBuild';

/** Write all trip summaries to a .csv and open the share sheet (feature 13). */
export async function exportSummariesCsv(trips: TripSummary[]): Promise<void> {
  const csv = summariesToCsv(trips);
  const uri = `${FileSystem.cacheDirectory}trips-summary.csv`;
  await FileSystem.writeAsStringAsync(uri, csv);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'text/csv', dialogTitle: 'Export all trips (CSV)' });
  }
}
