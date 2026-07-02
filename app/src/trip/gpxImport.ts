import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import { Trip } from '../types';
import { parseGpx } from './gpxParse';

export { parseGpx };

/** Pick a .gpx file and parse it (feature 4). Returns the Trip or null if cancelled/invalid. */
export async function importGpxFile(): Promise<Trip | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/gpx+xml', 'application/xml', '*/*'] });
  if (res.canceled || !res.assets?.[0]) return null;
  const xml = await FileSystem.readAsStringAsync(res.assets[0].uri);
  return parseGpx(xml);
}
