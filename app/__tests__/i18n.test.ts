import { t, CATALOGS, Locale } from '../src/i18n/strings';

const LOCALES: Locale[] = ['en', 'es', 'fr', 'de'];

describe('i18n catalog parity', () => {
  const enKeys = Object.keys(CATALOGS.en).sort();

  it('every locale defines exactly the English key set (no drift, no orphans)', () => {
    for (const loc of LOCALES) {
      expect(Object.keys(CATALOGS[loc]).sort()).toEqual(enKeys);
    }
  });

  it('no translation is blank', () => {
    for (const loc of LOCALES) {
      for (const [key, val] of Object.entries(CATALOGS[loc])) {
        expect(val.trim().length).toBeGreaterThan(0);
        void key;
      }
    }
  });
});

describe('t() resolution + fallback', () => {
  it('returns the localized string when present', () => {
    expect(t('de', 'trip.start')).toBe(CATALOGS.de['trip.start']);
    expect(t('fr', 'tab.settings')).toBe('Réglages');
  });
  it('falls back to English for an unknown locale', () => {
    expect(t('zz', 'trip.start')).toBe(CATALOGS.en['trip.start']);
  });
  it('falls back to the key itself when no translation exists anywhere', () => {
    expect(t('en', 'nonexistent.key')).toBe('nonexistent.key');
    expect(t('de', 'nonexistent.key')).toBe('nonexistent.key');
  });
});
