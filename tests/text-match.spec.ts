import { describe, it, expect } from 'bun:test';
import { parseDurationFilter, regexPrefKey, textMatcher } from '../src/sidebar/text-match';

describe('textMatcher', () => {
  it('matches a plain substring case-insensitively and treats regex characters literally', () => {
    const m = textMatcher('Counter|wizard', false);
    expect(m.invalid).toBe(false);
    expect(m.test('counter:changed')).toBe(false);
    expect(m.test('a COUNTER|WIZARD b')).toBe(true);
    expect(textMatcher('count', false).find('my-Counter')).toEqual({ at: 3, length: 5 });
  });

  it('matches a regular expression case-insensitively when regex is on', () => {
    const m = textMatcher('counter|wizard', true);
    expect(m.test('Counter:changed')).toBe(true);
    expect(m.test('wizard:step')).toBe(true);
    expect(m.test('user:login')).toBe(false);
    expect(textMatcher('w.z', true).find('the wiZard')).toEqual({ at: 4, length: 3 });
  });

  it('keeps everything when the pattern is invalid', () => {
    const m = textMatcher('(', true);
    expect(m.invalid).toBe(true);
    expect(m.test('anything')).toBe(true);
    expect(m.find('anything')).toBeNull();
  });

  it('keeps everything for an empty query', () => {
    const m = textMatcher('  ', true);
    expect(m.invalid).toBe(false);
    expect(m.test('x')).toBe(true);
  });

  it('anchors to each line of a multi-line text', () => {
    expect(textMatcher('^wizard', true).test('navigation-end\nwizard:step')).toBe(true);
  });

  it('names the per-tab preference key', () => {
    expect(regexPrefKey('timeline')).toBe('au-devtools.filter-regex.timeline');
  });
});

describe('parseDurationFilter', () => {
  it('Token forms: reads >N, >=N, > N and >Nms anywhere and leaves the rest as text', () => {
    expect(parseDurationFilter('click >5ms')).toEqual({ min: 5, rest: 'click' });
    expect(parseDurationFilter('>=2')).toEqual({ min: 2, rest: '' });
    expect(parseDurationFilter('> 5')).toEqual({ min: 5, rest: '' });
    expect(parseDurationFilter('>12.5MS counter')).toEqual({ min: 12.5, rest: 'counter' });
    expect(parseDurationFilter('>x')).toEqual({ min: null, rest: '>x' });
    expect(parseDurationFilter('a>5')).toEqual({ min: null, rest: 'a>5' });
    expect(parseDurationFilter('')).toEqual({ min: null, rest: '' });
  });
});
