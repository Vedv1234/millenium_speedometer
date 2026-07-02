import { matchesAllTerms } from '../src/utils/textMatch';
import { cardMatchesQuery } from '../src/stats/cardFilter';

describe('shared text matcher', () => {
  it('empty query matches everything', () => {
    expect(matchesAllTerms('Anything here', '')).toBe(true);
    expect(matchesAllTerms('Anything here', '   ')).toBe(true);
  });
  it('case-insensitive single term', () => {
    expect(matchesAllTerms('Daily reminder', 'REMIND')).toBe(true);
    expect(matchesAllTerms('Daily reminder', 'voice')).toBe(false);
  });
  it('multi-word is AND across terms (order-independent)', () => {
    expect(matchesAllTerms('App lock (PIN)', 'pin lock')).toBe(true);
    expect(matchesAllTerms('App lock (PIN)', 'lock fingerprint')).toBe(false);
  });
});

describe('cardFilter delegates to the shared matcher', () => {
  it('matches identically', () => {
    expect(cardMatchesQuery('Critical power (recent)', 'power recent')).toBe(matchesAllTerms('Critical power (recent)', 'power recent'));
    expect(cardMatchesQuery('Daylight today', 'night')).toBe(false);
  });
});
