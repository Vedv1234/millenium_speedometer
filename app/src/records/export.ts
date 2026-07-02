import { RecordBook, recordLabel, isTimeRecord } from './book';
import { PrHistory } from './history';

/**
 * Export/format the records book + PR history (features 1–4). Pure + testable.
 */
type Units = 'kmh' | 'mph';
const KEY_ORDER = ['1k', '5k', '10k', 'half', 'maxSpeed', 'distance', 'climb'];

export function formatRecordValue(key: string, value: number, units: Units): string {
  if (isTimeRecord(key)) {
    const s = Math.round(value);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
    return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : `${m}:${String(ss).padStart(2, '0')}`;
  }
  if (key === 'maxSpeed') return `${(units === 'kmh' ? value * 3.6 : value * 2.236936).toFixed(1)} ${units === 'kmh' ? 'km/h' : 'mph'}`;
  if (key === 'climb') return `${Math.round(value)} m`;
  // distance
  return `${(units === 'kmh' ? value / 1000 : value / 1609.344).toFixed(2)} ${units === 'kmh' ? 'km' : 'mi'}`;
}

function orderedKeys(book: RecordBook): string[] {
  return KEY_ORDER.filter((k) => book[k]);
}

export function recordBookMarkdown(book: RecordBook, units: Units): string {
  const lines = ['# Personal records', '', '| Record | Value | Date |', '| --- | --- | --- |'];
  for (const k of orderedKeys(book)) {
    const e = book[k];
    lines.push(`| ${recordLabel(k)} | ${formatRecordValue(k, e.value, units)} | ${new Date(e.date).toLocaleDateString()} |`);
  }
  return lines.join('\n');
}

export function recordBookCsv(book: RecordBook, units: Units): string {
  const rows = ['record,value,date'];
  for (const k of orderedKeys(book)) {
    const e = book[k];
    rows.push(`${recordLabel(k)},${formatRecordValue(k, e.value, units)},${e.date}`);
  }
  return rows.join('\n');
}

export function prHistoryCsv(history: PrHistory, units: Units): string {
  const rows = ['record,value,date,tripId'];
  for (const e of [...history].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())) {
    rows.push(`${recordLabel(e.key)},${formatRecordValue(e.key, e.value, units)},${e.date},${e.tripId}`);
  }
  return rows.join('\n');
}

/** Short shareable summary of the headline PRs. */
export function recordsShareText(book: RecordBook, units: Units): string {
  const keys = orderedKeys(book);
  if (keys.length === 0) return 'No personal records yet — go set some! 🏃';
  const lines = ['🏅 My personal records'];
  for (const k of keys) lines.push(`• ${recordLabel(k)}: ${formatRecordValue(k, book[k].value, units)}`);
  return lines.join('\n');
}
