import { cardMatchesQuery, filterCardTitles } from '../src/stats/cardFilter';
import { toggleKey, isCollapsed } from '../src/state/collapseLogic';

describe('card search', () => {
  it('case-insensitive, multi-word AND match', () => {
    expect(cardMatchesQuery('Critical power (recent)', 'power')).toBe(true);
    expect(cardMatchesQuery('Critical power (recent)', 'CRITICAL recent')).toBe(true);
    expect(cardMatchesQuery('Critical power (recent)', 'power weekly')).toBe(false);
    expect(cardMatchesQuery('Anything', '')).toBe(true); // empty matches all
  });
  it('filters a list of titles', () => {
    const titles = ['Daylight today', 'Records book', 'PR progression', 'Race plan calculator'];
    expect(filterCardTitles(titles, 'race')).toEqual(['Race plan calculator']);
    expect(filterCardTitles(titles, '')).toHaveLength(4);
    expect(filterCardTitles(titles, 'pr')).toEqual(['PR progression']);
  });
});

describe('starred set (reuses collapse logic)', () => {
  it('toggles and queries membership', () => {
    let starred: string[] = [];
    starred = toggleKey(starred, 'Records book');
    expect(isCollapsed(starred, 'Records book')).toBe(true);
    starred = toggleKey(starred, 'Records book');
    expect(isCollapsed(starred, 'Records book')).toBe(false);
  });
});
