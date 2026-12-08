import { describe, it, expect, beforeEach } from 'bun:test';
import { DEFAULT_HIDE_KEYS, HIDDEN, hideInJson, secretPattern, stringifyHidden } from '@/shared/hide-secrets';
import { PREF_HIDE_KEYS, readHidePattern, readHideKeys } from '@/sidebar/preferences';

const STATE = {
  auth: { token: 'abc', Password: 'pw', user: 'ann' },
  keys: [{ apiKey: 'k1' }, { api_key: 'k2', 'api-key': 'k3' }],
  count: 3,
  missing: undefined,
  token: undefined,
};

describe('hide secrets', () => {
  beforeEach(() => localStorage.clear());

  it('parses a pattern case-insensitively and reports empty and invalid ones', () => {
    expect(secretPattern('')).toBeNull();
    expect(secretPattern('   ')).toBeNull();
    expect(secretPattern('token(')).toBe('invalid');
    const pattern = secretPattern(DEFAULT_HIDE_KEYS);
    expect(pattern instanceof RegExp && pattern.flags).toBe('i');
  });

  it('hides matching keys at any depth, array items included, and keeps the rest', () => {
    const out = JSON.parse(stringifyHidden(STATE, secretPattern(DEFAULT_HIDE_KEYS) as RegExp));
    expect(out.auth).toEqual({ token: HIDDEN, Password: HIDDEN, user: 'ann' });
    expect(out.keys).toEqual([{ apiKey: HIDDEN }, { api_key: HIDDEN, 'api-key': HIDDEN }]);
    expect(out.count).toBe(3);
    expect('token' in out).toBe(false);
    expect(HIDDEN).toBe('[hidden]');
  });

  it('hides a whole object under a matching key', () => {
    const out = JSON.parse(stringifyHidden({ session: { id: 1 } }, /session/i));
    expect(out.session).toBe(HIDDEN);
  });

  it('equals JSON.stringify without a pattern', () => {
    expect(stringifyHidden(STATE, null)).toBe(JSON.stringify(STATE, null, 2));
    expect(stringifyHidden(STATE, null, 0)).toBe(JSON.stringify(STATE, null, 0));
  });

  it('hides keys in page JSON and string values in JSON that does not parse', () => {
    const pattern = /token/i;
    expect(JSON.parse(hideInJson('{"a":{"token":"x"},"b":1}', pattern))).toEqual({ a: { token: HIDDEN }, b: 1 });
    expect(hideInJson('{"token": "x\\"y", "b": "tok', pattern)).toBe('{"token": "[hidden]", "b": "tok');
    expect(hideInJson('{"token":"x"}', null)).toBe('{"token":"x"}');
  });

  it('reads the pattern from the preference, default when unset, none when empty', () => {
    expect(readHideKeys()).toBe(DEFAULT_HIDE_KEYS);
    expect(readHidePattern()?.source).toBe(DEFAULT_HIDE_KEYS);
    localStorage.setItem(PREF_HIDE_KEYS, '');
    expect(readHideKeys()).toBe('');
    expect(readHidePattern()).toBeNull();
    localStorage.setItem(PREF_HIDE_KEYS, 'secret');
    expect(readHidePattern()?.test('MySecret')).toBe(true);
    localStorage.setItem(PREF_HIDE_KEYS, 'token(');
    expect(readHidePattern()?.source).toBe(DEFAULT_HIDE_KEYS);
  });
});
