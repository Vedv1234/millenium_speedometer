import { buildBundle, parseBundle, isValidBundle, bundleEntryCount, bundleHasKey, bundleToEntries, BACKUP_FORMAT, BACKUP_VERSION } from '../src/backup/bundle';
import { AUX_KEY_NAMES } from '../src/storage/keys';

describe('backup bundle', () => {
  it('builds from entries, skipping nulls', () => {
    const b = buildBundle([['settings:v1', '{"a":1}'], ['places:v1', null], ['gear:v1', '[]']]);
    expect(b.format).toBe(BACKUP_FORMAT);
    expect(b.version).toBe(BACKUP_VERSION);
    expect(bundleEntryCount(b)).toBe(2);
    expect(bundleHasKey(b, 'settings:v1')).toBe(true);
    expect(bundleHasKey(b, 'places:v1')).toBe(false);
  });
  it('round-trips through JSON parse', () => {
    const b = buildBundle([['gear:v1', '[{"id":"g"}]']]);
    const parsed = parseBundle(JSON.stringify(b));
    expect(parsed.data['gear:v1']).toBe('[{"id":"g"}]');
    expect(bundleToEntries(parsed)).toEqual([['gear:v1', '[{"id":"g"}]']]);
  });
  it('validates format and rejects foreign/malformed data', () => {
    expect(isValidBundle({ format: BACKUP_FORMAT, version: 1, data: {} })).toBe(true);
    expect(isValidBundle({ format: 'other', version: 1, data: {} })).toBe(false);
    expect(() => parseBundle('not json')).toThrow(/JSON/);
    expect(() => parseBundle(JSON.stringify({ format: 'x' }))).toThrow(/Millenium/);
  });
  it('rejects backups from a newer version', () => {
    const future = JSON.stringify({ format: BACKUP_FORMAT, version: BACKUP_VERSION + 1, data: {} });
    expect(() => parseBundle(future)).toThrow(/newer/);
  });
});

describe('aux keys registry', () => {
  it('includes the expected stores and no trips', () => {
    expect(AUX_KEY_NAMES).toContain('settings:v1');
    expect(AUX_KEY_NAMES).toContain('collections:v1');
    expect(AUX_KEY_NAMES).toContain('workoutTemplates:v1');
    expect(AUX_KEY_NAMES.some((k) => k.startsWith('trip'))).toBe(false);
    expect(new Set(AUX_KEY_NAMES).size).toBe(AUX_KEY_NAMES.length); // no dupes
  });
});
