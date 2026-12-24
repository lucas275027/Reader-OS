declare const describe: any, it: any, expect: any;
import { selectRecentKeys, readingProgress } from './recentReadingModel';

describe('bookshelf reading history', () => {
  it('keeps history order, removes deleted keys and duplicates and reads at most four books', () => {
    const history = ['missing', 'b', 'b', 'a', 'e', 'd', 'c'];
    expect(selectRecentKeys(history, ['a', 'b', 'c', 'd', 'e'])).toEqual(['b', 'a', 'e', 'd']);
    expect(history).toEqual(['missing', 'b', 'b', 'a', 'e', 'd', 'c']);
  });
  it('handles 0, 1 and 2 available books without filling placeholder books', () => {
    expect(selectRecentKeys([], ['a'])).toEqual([]);
    expect(selectRecentKeys(['a'], ['a'])).toEqual(['a']);
    expect(selectRecentKeys(['b', 'a'], ['a', 'b'])).toEqual(['b', 'a']);
  });
  it('does not invent progress and preserves recorded zero and completion', () => {
    expect(readingProgress(undefined)).toBeNull();
    expect(readingProgress('')).toBeNull();
    expect(readingProgress('invalid')).toBeNull();
    expect(readingProgress('0')).toBe(0);
    expect(readingProgress('1')).toBe(100);
    expect(readingProgress('0.425')).toBe(43);
  });
  it('rejects out-of-range or nonnumeric location data', () => {
    for (const value of [-1, 2, Infinity, null, false, {}, '0.2garbage']) expect(readingProgress(value)).toBeNull();
  });
});
