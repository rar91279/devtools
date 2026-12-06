import { describe, it, expect } from 'bun:test';
import { MAX_PROFILE_BYTES, NEWER_FILE, NOT_A_PROFILE, TOO_LARGE, parseProfileFile, profileFileName, saveProfileFile, savedAtText } from '@/panel/profile-file';
import type { ProfileSnapshotV3 } from '@/shared/types';

const PROFILE: ProfileSnapshotV3 = {
  version: 3,
  timeOrigin: 12,
  startedAt: 0,
  stoppedAt: 900,
  truncated: false,
  activities: [{ index: 0, start: 1, end: 9, trigger: { kind: 'event', text: 'click → increment()' }, spans: [{ id: 1, parent: null, kind: 'activate', label: 'activate', start: 1, end: 9, componentId: 'aui-2', name: 'counter' }] }],
  otherRequests: [],
};
const PAGE = { url: 'http://localhost:4173/users/1', aureliaVersion: 2 as const };
const AT = new Date(2026, 11, 6, 14, 12);

describe('profile file', () => {
  it('names the file after the host and the local time', () => {
    expect(profileFileName('http://localhost:4173/users/1', AT)).toBe('aurelia-profile-localhost-2026-12-06-1412.json');
    expect(profileFileName('http://[::1]:8080/', AT)).toBe('aurelia-profile-[--1]-2026-12-06-1412.json');
    expect(profileFileName('', AT)).toBe('aurelia-profile-page-2026-12-06-1412.json');
  });

  it('round-trips a profile with the page it came from', () => {
    const text = saveProfileFile(PROFILE, PAGE, AT);
    const saved = JSON.parse(text);
    expect(saved.format).toBe('aurelia-devtools-profile');
    expect(saved.version).toBe(1);
    expect(saved.savedAt).toBe(AT.toISOString());
    expect(saved.page).toEqual(PAGE);
    expect(text).toContain('\n  "format"');
    const parsed = parseProfileFile(text);
    expect('error' in parsed).toBe(false);
    if ('error' in parsed) return;
    expect(JSON.stringify(parsed.profile)).toBe(JSON.stringify(PROFILE));
    expect(savedAtText(parsed.savedAt)).toBe('2026-12-06 14:12');
  });

  it('refuses files that are not profiles with the exact texts', () => {
    const file = (extra: object) => JSON.stringify({ format: 'aurelia-devtools-profile', version: 1, savedAt: AT.toISOString(), page: PAGE, profile: PROFILE, ...extra });
    expect(NOT_A_PROFILE).toBe('This file is not an Aurelia DevTools profile.');
    expect(NEWER_FILE).toBe('This profile was saved by a newer version of the extension.');
    expect(TOO_LARGE).toBe('This file is larger than 20 MB.');
    expect(parseProfileFile('{not json')).toEqual({ error: NOT_A_PROFILE });
    expect(parseProfileFile('null')).toEqual({ error: NOT_A_PROFILE });
    expect(parseProfileFile(JSON.stringify({ version: 1, profile: PROFILE }))).toEqual({ error: NOT_A_PROFILE });
    expect(parseProfileFile(file({ version: 2 }))).toEqual({ error: NEWER_FILE });
    expect(parseProfileFile(file({ profile: { ...PROFILE, version: 2 } }))).toEqual({ error: NOT_A_PROFILE });
    expect(parseProfileFile(file({ profile: { ...PROFILE, activities: 'x' } }))).toEqual({ error: NOT_A_PROFILE });
    expect(parseProfileFile(file({}), 21 * 1024 * 1024)).toEqual({ error: TOO_LARGE });
    expect(MAX_PROFILE_BYTES).toBe(20 * 1024 * 1024);
  });
});
