import { describe, it, expect, beforeEach, afterEach, jest } from 'bun:test';
import { runInNewContext } from 'node:vm';
import { install } from '@/hook/install';

function component(vmProps: Record<string, unknown>) {
  const el = document.createElement('user-list');
  const controller: any = {
    definition: { name: 'user-list', key: 'au:resource:custom-element:user-list', bindables: {} },
    viewModel: { ...vmProps },
    host: el,
  };
  (el as any).$au = { 'au:resource:custom-element': controller };
  document.body.appendChild(el);
  return el;
}

describe('hook value preview', () => {
  let hooks: ReturnType<typeof install>['hooks'];

  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '';
    hooks = install(undefined as any).hooks;
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('previews objects and arrays instead of naming their constructor', () => {
    const users = [{ name: 'User 6', role: 'user' }, { name: 'User 7', role: 'admin' }];
    const el = component({ users, owner: users[0] });
    const info = hooks.getCustomElementInfo(el, false).customElementInfo;
    const row = (name: string) => info.properties.find((p: any) => p.name === name);

    expect(row('users')).toMatchObject({ type: 'array', canExpand: true, canEdit: false, value: 'Array(2) [{…}, {…}]' });
    expect(row('owner')).toMatchObject({ type: 'object', canExpand: true, canEdit: false, value: '{name: "User 6", role: "user"}' });

    const items = hooks.getExpandedDebugValueForId(row('users').debugId).properties;
    expect(items.find((p: any) => p.name === '1').value).toBe('{name: "User 7", role: "admin"}');
  });

  it('previews Map entries and Set items with their contents', () => {
    const ann = { name: 'Ann', age: 31 };
    const el = component({ byName: new Map([['ann', ann]]), people: new Set([ann]) });
    const info = hooks.getCustomElementInfo(el, false).customElementInfo;
    const row = (name: string) => info.properties.find((p: any) => p.name === name);

    expect(row('byName').value).toBe('Map(1) {"ann" => {…}}');
    expect(row('people').value).toBe('Set(1) {{…}}');
    const entry = hooks.getExpandedDebugValueForId(row('byName').debugId).properties.find((p: any) => p.name === '[0]');
    expect(entry.value).toBe('"ann" => {name: "Ann", age: 31}');
    const item = hooks.getExpandedDebugValueForId(row('people').debugId).properties.find((p: any) => p.name === '[0]');
    expect(item.value).toBe('{name: "Ann", age: 31}');
  });

  it('returns the current preview of the expanded value itself', () => {
    const users = [{ name: 'A' }, { name: 'B' }, { name: 'C' }];
    const el = component({ users });
    const info = hooks.getCustomElementInfo(el, false).customElementInfo;
    const debugId = info.properties.find((p: any) => p.name === 'users').debugId;
    users.splice(1, 1);

    expect(hooks.getExpandedDebugValueForId(debugId).preview).toBe('Array(2) [{…}, {…}]');
  });

  it('copies an object row as JSON with cycles marked', () => {
    const owner: Record<string, unknown> = { name: 'Ann', tags: new Set(['a']) };
    owner.self = owner;
    const el = component({ owner });
    const info = hooks.getCustomElementInfo(el, false).customElementInfo;
    const debugId = info.properties.find((p: any) => p.name === 'owner').debugId;

    expect(JSON.parse(hooks.copyValueForId(debugId))).toEqual({ name: 'Ann', tags: ['a'], self: '[Circular]' });
    expect(hooks.copyValueForId(-1)).toBeNull();
  });
  it('shows Date rows as editable date leaves and RegExp and URL rows as read-only leaves', () => {
    const el = component({ created: new Date(0), pattern: /a+/g, link: new URL('https://example.com/a?b=1') });
    const info = hooks.getCustomElementInfo(el, false).customElementInfo;
    const row = (name: string) => info.properties.find((p: any) => p.name === name);

    expect(row('created')).toMatchObject({ type: 'date', canExpand: false, canEdit: true, value: 'Date 1970-01-01T00:00:00.000Z' });
    expect(row('pattern')).toMatchObject({ canExpand: false, canEdit: false, value: '/a+/g' });
    expect(row('link')).toMatchObject({ canExpand: false, canEdit: false, value: 'URL https://example.com/a?b=1' });
  });

  it('gives Invalid Date and other-realm Date rows the type date and makes them editable', () => {
    const el = component({ broken: new Date('x'), framed: runInNewContext('new Date(0)'), stamp: '2026-12-07T10:00:00Z' });
    const info = hooks.getCustomElementInfo(el, false).customElementInfo;
    const row = (name: string) => info.properties.find((p: any) => p.name === name);

    expect(row('broken')).toMatchObject({ type: 'date', canExpand: false, canEdit: true, value: 'Invalid Date' });
    expect(row('framed')).toMatchObject({ type: 'date', canExpand: false, canEdit: true, value: 'Date 1970-01-01T00:00:00.000Z' });
    expect(row('stamp')).toMatchObject({ type: 'string', canEdit: true });
  });

  it('marks null and undefined rows editable and keeps bigint read-only', () => {
    const el = component({ user: null, x: undefined, big: 10n });
    const info = hooks.getCustomElementInfo(el, false).customElementInfo;
    const row = (name: string) => info.properties.find((p: any) => p.name === name);

    expect(row('user')).toMatchObject({ type: 'null', canEdit: true });
    expect(row('x')).toMatchObject({ type: 'undefined', canEdit: true });
    expect(row('big')).toMatchObject({ type: 'bigint', canEdit: false, value: '10n' });
  });

  it('sends bigint, symbol and non-finite numbers as previews that survive return by value', () => {
    const el = component({ status: Symbol('busy'), progress: NaN, limit: Infinity, floor: -Infinity, count: 3 });
    const info = hooks.getCustomElementInfo(el, false).customElementInfo;
    const row = (name: string) => info.properties.find((p: any) => p.name === name);

    expect(row('status')).toMatchObject({ type: 'symbol', value: 'Symbol(busy)' });
    expect(row('progress')).toMatchObject({ type: 'number', value: 'NaN' });
    expect(row('limit')).toMatchObject({ type: 'number', value: 'Infinity' });
    expect(row('floor')).toMatchObject({ type: 'number', value: '-Infinity' });
    expect(row('count')).toMatchObject({ type: 'number', value: 3 });
  });

  it('previews bigint fields of an Aurelia 1 component too', () => {
    const el = document.createElement('user-card');
    (el as any).au = { controller: { viewModel: { total: 10n, progress: NaN }, behavior: { elementName: 'user-card', properties: [] } } };
    document.body.appendChild(el);
    const info = hooks.getCustomElementInfo(el, false)?.customElementInfo;
    const row = (name: string) => info?.properties.find((p: any) => p.name === name);

    expect(row('total')).toMatchObject({ type: 'bigint', value: '10n' });
    expect(row('progress')).toMatchObject({ type: 'number', value: 'NaN' });
  });

  it('expands an Error row to read-only name, message, stack and cause', () => {
    const el = component({ failure: new TypeError('boom', { cause: 'x' }), plain: new Error('quiet') });
    const info = hooks.getCustomElementInfo(el, false).customElementInfo;
    const row = (name: string) => info.properties.find((p: any) => p.name === name);

    expect(row('failure')).toMatchObject({ canExpand: true, canEdit: false, value: 'TypeError: boom' });
    const rows = hooks.getExpandedDebugValueForId(row('failure').debugId).properties;
    expect(rows.map((p: any) => p.name)).toEqual(['name', 'message', 'stack', 'cause']);
    expect(rows.some((p: any) => p.canEdit)).toBe(false);
    expect(rows[1].value).toBe('boom');
    const plain = hooks.getExpandedDebugValueForId(row('plain').debugId).properties;
    expect(plain.map((p: any) => p.name)).toEqual(['name', 'message', 'stack']);
  });
});
