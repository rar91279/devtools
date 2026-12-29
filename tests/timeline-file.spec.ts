import { describe, it, expect, beforeEach } from 'bun:test';
import './setup';
import { MAX_PROFILE_BYTES, TOO_LARGE, saveProfileFile } from '@/panel/profile-file';
import { NEWER_TIMELINE, NOT_A_TIMELINE, parseTimelineFile, saveTimelineFile, timelineFileName } from '@/panel/timeline-file';
import { PREF_HIDE_KEYS } from '@/sidebar/preferences';
import type { PanelTimelineRow, ProfileSnapshotV3, TimelineRow } from '@/shared/types';

const PAGE = { url: 'http://localhost:4173/users/1', aureliaVersion: 2 as const };
const AT = new Date(2026, 11, 6, 14, 12);
const ROWS: TimelineRow[] = [
  { id: 'tl-1', seq: 1, t: 1000, layer: 'events', title: 'click', detail: { target: 'button.save', password: 'p1' }, site: { url: 'http://localhost:4173/app.ts', line: 3, column: 1 } },
  { id: 'tl-2', seq: 2, t: 1001, layer: 'event-bus', title: 'users:added', payload: { name: 'Ada', password: 'p2' }, cause: { rowId: 'tl-1', label: 'click button.save' } },
];
const file = (extra: object) => JSON.stringify({ format: 'aurelia-devtools-timeline', version: 1, savedAt: AT.toISOString(), page: PAGE, dropped: 0, rows: ROWS, ...extra });

beforeEach(() => localStorage.clear());

describe('timeline file', () => {
  it('names the file after the host and the local time', () => {
    expect(timelineFileName('http://localhost:4173/users/1', AT)).toBe('aurelia-timeline-localhost-2026-12-06-1412.json');
  });

  it('writes the format, page, dropped count and rows with their causes, hiding secret keys', () => {
    const saved = JSON.parse(saveTimelineFile(ROWS, PAGE, 3, AT));
    expect(saved.format).toBe('aurelia-devtools-timeline');
    expect(saved.version).toBe(1);
    expect(saved.savedAt).toBe(AT.toISOString());
    expect(saved.page).toEqual(PAGE);
    expect(saved.dropped).toBe(3);
    expect(saved.rows[0].detail).toEqual({ target: 'button.save', password: '[hidden]' });
    expect(saved.rows[0].site).toEqual(ROWS[0].site);
    expect(saved.rows[1].payload).toEqual({ name: 'Ada', password: '[hidden]' });
    expect(saved.rows[1].cause).toEqual({ rowId: 'tl-1', label: 'click button.save' });
  });

  it('hides the values beside a secret name, and secrets in addresses', () => {
    const rows = [
      { ...ROWS[0], id: 'w1', title: 'search.apiToken', componentName: 'search', detail: { change: 'watched', from: '"a1"', to: '"b1"' }, payload: { oldValue: 'a1', newValue: 'b1' } },
      { ...ROWS[0], id: 'w2', title: 'token-list.count', componentName: 'token-list', detail: { change: 'watched', from: '1', to: '2' }, payload: { oldValue: 1, newValue: 2 } },
      { ...ROWS[1], id: 'm1', title: 'token:changed', payload: 'c1' },
      { ...ROWS[1], id: 'm2', title: 'token:changed', payload: { id: 7 } },
      { ...ROWS[1], id: 'm3', title: 'token:cleared', payload: undefined },
      { ...ROWS[0], id: 'n1', layer: 'navigation' as const, title: 'Navigated to /a?token=d1&tab=b', detail: { path: '/a?token=d1&tab=b' } },
    ];
    const [watched, count, text, object, empty, navigation] = JSON.parse(saveTimelineFile(rows, { ...PAGE, url: 'http://localhost/?token=e1' }, 0, AT)).rows;
    expect([watched.detail, watched.payload]).toEqual([{ change: 'watched', from: '[hidden]', to: '[hidden]' }, '[hidden]']);
    expect(count.payload).toEqual({ oldValue: 1, newValue: 2 });
    expect([text.payload, object.payload, 'payload' in empty]).toEqual(['[hidden]', { id: 7 }, false]);
    expect([navigation.title, navigation.detail.path]).toEqual(['Navigated to /a?token=[hidden]&tab=b', '/a?token=[hidden]&tab=b']);
    localStorage.setItem(PREF_HIDE_KEYS, '');
    expect(JSON.parse(saveTimelineFile(rows, PAGE, 0, AT)).rows).toEqual(JSON.parse(JSON.stringify(rows)));
  });

  it('follows the hide setting', () => {
    localStorage.setItem(PREF_HIDE_KEYS, 'name');
    const saved = JSON.parse(saveTimelineFile(ROWS, PAGE, 0, AT));
    expect(saved.rows[1].payload).toEqual({ name: '[hidden]', password: 'p2' });
  });

  it('reads back what it saved', () => {
    const parsed = parseTimelineFile(saveTimelineFile(ROWS, PAGE, 2, AT));
    if ('error' in parsed) throw new Error(parsed.error);
    expect(parsed.page).toEqual(PAGE);
    expect(parsed.dropped).toBe(2);
    expect(parsed.rows.map((r) => r.id)).toEqual(['tl-1', 'tl-2']);
    expect(parsed.rows[1].cause).toEqual({ rowId: 'tl-1', label: 'click button.save' });
  });

  it('keeps a row of a store and its cause', () => {
    const row: PanelTimelineRow = { id: 'store:default:3', seq: 3, t: 1002, layer: 'store', title: 'addItem', payload: { text: 'x', token: 'p3' }, cause: { rowId: 'tl-1', label: 'click button.save', event: 'click → add()' } };
    const parsed = parseTimelineFile(saveTimelineFile([...ROWS, row], PAGE, 0, AT));
    if ('error' in parsed) throw new Error(parsed.error);
    expect(parsed.rows[2]).toMatchObject({ ...row, payload: { text: 'x', token: '[hidden]' } });
  });

  it('drops a cause whose words are no text', () => {
    const parsed = parseTimelineFile(file({ rows: [{ ...ROWS[1], cause: { rowId: 'tl-1', label: 'click', event: 5 } }] }));
    if ('error' in parsed) throw new Error(parsed.error);
    expect('cause' in parsed.rows[0]).toBe(false);
  });

  it('refuses other files', () => {
    expect(parseTimelineFile('{nope')).toEqual({ error: NOT_A_TIMELINE });
    expect(parseTimelineFile('null')).toEqual({ error: NOT_A_TIMELINE });
    const profile = { version: 3, timeOrigin: 0, startedAt: 0, stoppedAt: 1, truncated: false, activities: [], otherRequests: [] } as ProfileSnapshotV3;
    expect(parseTimelineFile(saveProfileFile(profile, PAGE, AT))).toEqual({ error: NOT_A_TIMELINE });
    expect(parseTimelineFile(file({ rows: 'x' }))).toEqual({ error: NOT_A_TIMELINE });
  });

  it('refuses newer and larger files', () => {
    expect(parseTimelineFile(file({ version: 2 }))).toEqual({ error: NEWER_TIMELINE });
    expect(parseTimelineFile('', MAX_PROFILE_BYTES + 1)).toEqual({ error: TOO_LARGE });
  });

  it('refuses a file with a bad row', () => {
    for (const bad of [{ id: 1 }, { layer: 'nope' }, { t: 'x' }, { t: null }, { title: 3 }]) {
      expect(parseTimelineFile(file({ rows: [{ ...ROWS[0], ...bad }] }))).toEqual({ error: NOT_A_TIMELINE });
    }
  });

  it('drops malformed optional fields and keeps well-formed ones', () => {
    const bad = { duration: '5', count: 'x', site: {}, stack: 1, componentName: 2, componentId: 3, cause: { rowId: 1 } };
    const parsed = parseTimelineFile(file({ rows: [{ ...ROWS[0], ...bad }, { ...ROWS[1], site: 'x', cause: 'y' }, { ...ROWS[0], id: 'ok', duration: 5, count: 2, stack: 's', componentName: 'c' }] }));
    if ('error' in parsed) throw new Error(parsed.error);
    const [first, second, third] = parsed.rows;
    for (const key of Object.keys(bad)) expect(key in first).toBe(false);
    expect('site' in second || 'cause' in second).toBe(false);
    expect([third.duration, third.count, third.stack, third.componentName]).toEqual([5, 2, 's', 'c']);
    expect(third.site).toEqual(ROWS[0].site);
    expect(parsed.rows.map((r) => r.id)).toEqual(['tl-1', 'tl-2', 'ok']);
  });

  it('drops detail values that are not primitives and numbers rows without seq', () => {
    const parsed = parseTimelineFile(file({ rows: [{ id: 'a', layer: 'events', t: 1, title: 'click', detail: { target: 'b', nested: { x: 1 } } }] }));
    if ('error' in parsed) throw new Error(parsed.error);
    expect(parsed.rows[0].detail).toEqual({ target: 'b' });
    expect(parsed.rows[0].seq).toBe(1);
  });
});
