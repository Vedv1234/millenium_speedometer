import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Trip } from '../types';
import type { TripSummary } from '../storage/trips';
import { tripReportMarkdown, lifetimeReportMarkdown } from './markdown';

async function shareMd(filename: string, md: string, title: string): Promise<void> {
  const uri = `${FileSystem.cacheDirectory}${filename}`;
  await FileSystem.writeAsStringAsync(uri, md);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'text/markdown', dialogTitle: title });
  }
}

export async function shareTripReport(trip: Trip, units: 'kmh' | 'mph'): Promise<void> {
  const safe = trip.startedUtc.replace(/[:.]/g, '-');
  await shareMd(`trip-${safe}.md`, tripReportMarkdown(trip, units), 'Trip report');
}

export async function shareLifetimeReport(trips: TripSummary[], units: 'kmh' | 'mph'): Promise<void> {
  await shareMd('lifetime-report.md', lifetimeReportMarkdown(trips, units), 'Lifetime report');
}
