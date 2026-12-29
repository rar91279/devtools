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
const file = (extra: object) => JSON.stringify({ format: 'aurelia-devtools-profile', version: 1, savedAt: AT.toISOString(), page: PAGE, profile: PROFILE, ...extra });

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

  it('hides matching query parameters, but no field of the file format', () => {
    localStorage.setItem('au-devtools.hideKeys', 'token|url|spans');
    const text = saveProfileFile(PROFILE, { ...PAGE, url: 'http://localhost/a?token=abc&tab=b' }, AT);
    localStorage.clear();
    const parsed = parseProfileFile(text);
    expect(parsed).toMatchObject({ page: { url: 'http://localhost/a?token=[hidden]&tab=b' }, profile: JSON.parse(JSON.stringify(PROFILE)) });
  });

  it('ends an activity of an older file where its last row ends', () => {
    const [activity] = PROFILE.activities;
    const parsed = parseProfileFile(file({ profile: { ...PROFILE, activities: [{ ...activity, spans: [...activity.spans, { ...activity.spans[0], id: 2, end: 1601 }] }] } }));
    expect('profile' in parsed && parsed.profile.activities[0].end).toBe(1601);
  });

  it('keeps the last event of an activity through Save and Load, and refuses a broken one', () => {
    const [activity] = PROFILE.activities;
    const withLastEvent = (lastEvent: unknown) => file({ profile: { ...PROFILE, activities: [{ ...activity, end: 1601, lastEvent }] } });
    const parsed = parseProfileFile(withLastEvent(9));
    if ('error' in parsed) throw new Error(parsed.error);
    const again = parseProfileFile(saveProfileFile(parsed.profile, PAGE, AT));
    expect('profile' in again && [again.profile.activities[0].end, again.profile.activities[0].lastEvent]).toEqual([1601, 9]);
    expect(parseProfileFile(withLastEvent('9'))).toEqual({ error: NOT_A_PROFILE });
  });

  it('round-trips slow interactions and refuses broken ones', () => {
    const interaction = { type: 'click', target: 'button "Slow click"', start: 100, duration: 312, inputDelay: 4, processing: 300, presentation: 8, script: { name: 'slowClick', url: 'http://x/app.js', charPosition: 3, duration: 298 } };
    const withInteractions = { ...PROFILE, interactions: [interaction] };
    const parsed = parseProfileFile(saveProfileFile(withInteractions, PAGE, AT));
    expect('error' in parsed ? parsed.error : parsed.profile.interactions).toEqual([interaction]);
    for (const broken of [{}, [{ ...interaction, type: 1 }], [{ ...interaction, duration: '312' }], [{ ...interaction, start: null }], [{ ...interaction, processing: undefined }], [null]]) {
      expect(parseProfileFile(file({ profile: { ...PROFILE, interactions: broken } }))).toEqual({ error: NOT_A_PROFILE });
    }
  });

  it('round-trips long frames and refuses broken ones', () => {
    const frames = [{ start: 2, duration: 180, blocking: 130, script: { name: 'renderChart', url: 'http://x/app.js', charPosition: 3, duration: 150 } }, { start: 5, duration: 60, blocking: 10 }];
    const withFrames = { ...PROFILE, activities: [{ ...PROFILE.activities[0], frames }] };
    const parsed = parseProfileFile(saveProfileFile(withFrames, PAGE, AT));
    expect('error' in parsed ? parsed.error : parsed.profile.activities[0].frames).toEqual(frames);
    for (const broken of [{}, [{ ...frames[1], duration: '60' }], [{ ...frames[1], blocking: null }], [{ ...frames[0], script: { name: 1 } }], [null]]) {
      expect(parseProfileFile(file({ profile: { ...PROFILE, activities: [{ ...PROFILE.activities[0], frames: broken }] } }))).toEqual({ error: NOT_A_PROFILE });
    }
  });

  it('round-trips the handlers of an activity and the start of a script, and refuses broken ones', () => {
    const frame = { start: 2, duration: 180, blocking: 130, script: { name: 'BUTTON.onclick', url: '', charPosition: -1, duration: 150, start: 3 } };
    const load = (extra: object) => parseProfileFile(file({ profile: { ...PROFILE, activities: [{ ...PROFILE.activities[0], ...extra }] } }));
    const events = [{ start: 3, text: 'click → increment()' }];
    const parsed = load({ events, frames: [frame] });
    expect('error' in parsed ? parsed.error : parsed.profile.activities[0]).toMatchObject({ events, frames: [frame] });
    for (const broken of [{}, null, [null], [{ start: '3', text: 'click' }], [{ start: 3 }]]) expect(load({ events: broken })).toEqual({ error: NOT_A_PROFILE });
    for (const start of ['3', null]) expect(load({ frames: [{ ...frame, script: { ...frame.script, start } }] })).toEqual({ error: NOT_A_PROFILE });
  });

  it('refuses files that are not profiles with the exact texts', () => {
    expect(NOT_A_PROFILE).toBe('This file is not an Aurelia DevTools profile.');
    expect(NEWER_FILE).toBe('This profile was saved by a newer version of the extension.');
    expect(TOO_LARGE).toBe('This file is larger than 20 MB.');
    expect(parseProfileFile('{not json')).toEqual({ error: NOT_A_PROFILE });
    expect(parseProfileFile('null')).toEqual({ error: NOT_A_PROFILE });
    expect(parseProfileFile(JSON.stringify({ version: 1, profile: PROFILE }))).toEqual({ error: NOT_A_PROFILE });
    expect(parseProfileFile(file({ version: 2 }))).toEqual({ error: NEWER_FILE });
    expect(parseProfileFile(file({ profile: { ...PROFILE, version: 2 } }))).toEqual({ error: NOT_A_PROFILE });
    expect(parseProfileFile(file({ profile: { ...PROFILE, activities: 'x' } }))).toEqual({ error: NOT_A_PROFILE });
    expect(parseProfileFile(file({}), 20_000_001)).toEqual({ error: TOO_LARGE });
    expect(MAX_PROFILE_BYTES).toBe(20_000_000);
  });

  describe('checks every activity and span', () => {
    const activity = PROFILE.activities[0];
    const span = activity.spans[0];
    const withActivity = (extra: object) => file({ profile: { ...PROFILE, activities: [{ ...activity, ...extra }] } });
    const withSpans = (spans: object[]) => withActivity({ spans });
    const chain = (length: number) => Array.from({ length }, (_, i) => ({ ...span, id: i + 1, parent: i === 0 ? null : i }));

    it.each([
      ['spans is not an array', withActivity({ spans: 'x' })],
      ['start is a string', withActivity({ start: '0' })],
      ['index is missing', withActivity({ index: undefined })],
      ['unknown trigger kind', withActivity({ trigger: { kind: 'tap', text: 'x' } })],
      ['trigger text is not a string', withActivity({ trigger: { kind: 'event', text: 3 } })],
      ['span end is not a number', withSpans([{ ...span, end: null }])],
      ['span parent is an object', withSpans([{ ...span, parent: {} }])],
      ['span label is missing', withSpans([{ ...span, label: undefined }])],
      ['own updates that are a string', withSpans([{ ...span, ownUpdates: '5' }])],
      ['own updates below zero', withSpans([{ ...span, ownUpdates: -1 }])],
      ['bindings that are not a list', withSpans([{ ...span, bindings: 'count' }])],
      ['a binding without expression text', withSpans([{ ...span, bindings: [{ count: 1, time: 1 }] }])],
      ['a binding whose time is a string', withSpans([{ ...span, bindings: [{ expression: 'count', count: 1, time: '1' }] }])],
      ['a binding whose target is a number', withSpans([{ ...span, bindings: [{ expression: 'count', target: 1, count: 1, time: 1 }] }])],
      ['more bindings that is a string', withSpans([{ ...span, moreBindings: '2' }])],
      ['circular parents', withSpans([{ ...span, id: 1, parent: 2 }, { ...span, id: 2, parent: 1 }])],
      ['spans nested 65 deep', withSpans(chain(65))],
      ['other request without a number start', file({ profile: { ...PROFILE, otherRequests: [{ ...span, start: 'x' }] } })],
      ['other request whose URL is not a string', file({ profile: { ...PROFILE, otherRequests: [{ ...span, request: { url: 1 } }] } })],
      ['request status that is a string', file({ profile: { ...PROFILE, otherRequests: [{ ...span, request: { url: '/api', status: '200' } }] } })],
      ['request timing with a string field', file({ profile: { ...PROFILE, otherRequests: [{ ...span, request: { url: '/api', timing: { connect: 'x', waitingForServer: 1, download: 1 } } }] } })],
      ['request read with a string end', file({ profile: { ...PROFILE, otherRequests: [{ ...span, request: { url: '/api', read: { start: 1, end: 'x' } } }] } })],
      ['request read that ends before it starts', file({ profile: { ...PROFILE, otherRequests: [{ ...span, request: { url: '/api', read: { start: 5, end: 4 } } }] } })],
      ['request timing that is a number', file({ profile: { ...PROFILE, otherRequests: [{ ...span, request: { url: '/api', timing: 5 } }] } })],
    ])('refuses %s', (_name, text) => {
      expect(parseProfileFile(text)).toEqual({ error: NOT_A_PROFILE });
    });

    it('loads request spans with hidden, numeric or no timing', () => {
      expect('error' in parseProfileFile(file({ profile: { ...PROFILE, otherRequests: [{ ...span, request: { url: '/api', timing: 'hidden' } }] } }))).toBe(false);
      expect('error' in parseProfileFile(file({ profile: { ...PROFILE, otherRequests: [{ ...span, request: { url: '/api', status: 200, timing: { connect: 1, waitingForServer: 2, download: 3 } } }] } }))).toBe(false);
      expect('error' in parseProfileFile(file({ profile: { ...PROFILE, otherRequests: [{ ...span, request: { url: '/api' } }] } }))).toBe(false);
      expect('error' in parseProfileFile(file({ profile: { ...PROFILE, otherRequests: [{ ...span, request: { url: '/api', read: { start: 4, end: 9 } } }] } }))).toBe(false);
    });

    it('loads update spans with binding lines, and old ones without', () => {
      expect('error' in parseProfileFile(withSpans([{ ...span, bindings: [{ expression: 'count', target: 'text', count: 2, time: 1.5 }, { expression: 'name', count: 1, time: 0 }], moreBindings: 2 }]))).toBe(false);
      expect('error' in parseProfileFile(withSpans([span]))).toBe(false);
    });

    it('loads spans with or without own updates', () => {
      expect('error' in parseProfileFile(withSpans([{ ...span, ownUpdates: 5 }]))).toBe(false);
      expect('error' in parseProfileFile(withSpans([{ ...span, ownUpdates: 0 }]))).toBe(false);
      expect('error' in parseProfileFile(withSpans([span]))).toBe(false);
    });

    it('loads unknown span kinds and spans nested 64 deep', () => {
      expect('error' in parseProfileFile(withSpans([{ ...span, kind: 'future-kind' }]))).toBe(false);
      expect('error' in parseProfileFile(withSpans(chain(64)))).toBe(false);
    });
  });
});
