import { formatRecordValue, recordBookMarkdown, recordBookCsv, prHistoryCsv, recordsShareText } from '../src/records/export';
import { freshestPr, daysSinceLastPr, stalePrs, prInsights } from '../src/records/insights';
import type { RecordBook } from '../src/records/book';
import type { PrHistory } from '../src/records/history';

const now = new Date('2026-06-30T12:00:00').getTime();
const dAgo = (n: number) => new Date(now - n * 86400000).toISOString();

const book: RecordBook = {
  '5k': { value: 1450, tripId: 'a', date: dAgo(3) },
  maxSpeed: { value: 12, tripId: 'b', date: dAgo(120) },
  distance: { value: 42195, tripId: 'c', date: dAgo(30) },
};

describe('formatting & export', () => {
  it('formats values by record type', () => {
    expect(formatRecordValue('5k', 1450, 'kmh')).toBe('24:10');
    expect(formatRecordValue('maxSpeed', 12, 'kmh')).toMatch(/km\/h/);
    expect(formatRecordValue('distance', 42195, 'kmh')).toMatch(/42\.20 km/);
    expect(formatRecordValue('climb', 1234, 'kmh')).toBe('1234 m');
  });
  it('markdown + csv + share text', () => {
    expect(recordBookMarkdown(book, 'kmh')).toMatch(/# Personal records/);
    const csv = recordBookCsv(book, 'kmh');
    expect(csv.split('\n')[0]).toBe('record,value,date');
    expect(csv.split('\n')).toHaveLength(4); // header + 3
    expect(recordsShareText(book, 'kmh')).toMatch(/personal records/i);
    expect(recordsShareText({}, 'kmh')).toMatch(/No personal records/);
  });
  it('PR history CSV is chronological', () => {
    const hist: PrHistory = [
      { key: '5k', value: 1500, date: dAgo(60), tripId: 'x' },
      { key: '5k', value: 1450, date: dAgo(3), tripId: 'y' },
    ];
    const rows = prHistoryCsv(hist, 'kmh').split('\n');
    expect(rows[1]).toContain('25:00'); // older 1500 first
    expect(rows[2]).toContain('24:10');
  });
});

describe('insights', () => {
  it('freshest + days since last PR', () => {
    expect(freshestPr(book, now)!.key).toBe('5k');
    expect(daysSinceLastPr(book, now)).toBe(3);
    expect(daysSinceLastPr({}, now)).toBe(Infinity);
  });
  it('stale PRs older than threshold', () => {
    expect(stalePrs(book, 90, now).map((r) => r.key)).toEqual(['maxSpeed']);
  });
  it('insight lines mention fresh + ripe records', () => {
    const lines = prInsights(book, now).join(' ');
    expect(lines).toMatch(/Fresh PR/);
    expect(lines).toMatch(/Ripe to beat/);
  });
});
