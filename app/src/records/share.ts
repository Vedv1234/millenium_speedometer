import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { RecordBook } from './book';
import { PrHistory } from './history';
import { recordBookMarkdown, recordBookCsv, prHistoryCsv } from './export';

async function shareFile(name: string, content: string, mime: string, title: string): Promise<void> {
  const uri = `${FileSystem.cacheDirectory}${name}`;
  await FileSystem.writeAsStringAsync(uri, content);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: mime, dialogTitle: title });
  }
}

export async function exportRecordsMd(book: RecordBook, units: 'kmh' | 'mph'): Promise<void> {
  await shareFile('records.md', recordBookMarkdown(book, units), 'text/markdown', 'Personal records');
}

export async function exportRecordsCsv(book: RecordBook, units: 'kmh' | 'mph'): Promise<void> {
  await shareFile('records.csv', recordBookCsv(book, units), 'text/csv', 'Personal records (CSV)');
}

export async function exportPrHistoryCsv(history: PrHistory, units: 'kmh' | 'mph'): Promise<void> {
  await shareFile('pr-history.csv', prHistoryCsv(history, units), 'text/csv', 'PR history (CSV)');
}
