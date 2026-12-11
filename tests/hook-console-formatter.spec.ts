import { describe, it, expect, beforeEach } from 'bun:test';
import { createConsoleFormatter } from '@/hook/console-formatter';

class UserCard {}
class V1Card {}

const text = (node: unknown): string => (Array.isArray(node) ? node.slice(2).map(text).join('') : typeof node === 'string' ? node : '');
const rowKey = (row: any[]): string => String(row[2]).replace(/: $/, '');
const rowValue = (row: any[]): unknown => (Array.isArray(row[3]) ? row[3][1].object : row[3]);

describe('createConsoleFormatter', () => {
  let win: any;
  let ids: WeakMap<object, string>;
  let controllers: Map<string, any>;
  let entry: any;

  const create = () =>
    createConsoleFormatter({
      win,
      idOf: (value) => ids.get(value as object),
      controllerOf: (id) => controllers.get(id!) ?? null,
    });

  const listV2 = (viewModel: object, bindables: Record<string, unknown> = {}) => {
    const controller = { definition: { name: 'user-card', Type: UserCard, bindables }, viewModel };
    ids.set(viewModel, 'aui-1');
    controllers.set('aui-1', controller);
    return controller;
  };

  const rows = (viewModel: object) => (entry.body(viewModel) as any[]).slice(2);

  beforeEach(() => {
    win = {};
    ids = new WeakMap();
    controllers = new Map();
    create().install();
    entry = win.devtoolsFormatters[0];
  });

  it('gives a listed view-model the class name and tag', () => {
    const viewModel = new UserCard();
    listV2(viewModel);

    expect(text(entry.header(viewModel))).toBe('UserCard <user-card>');
    expect(entry.hasBody(viewModel)).toBe(true);
  });

  it('gives an Aurelia 1 view-model the same header', () => {
    const viewModel = new V1Card();
    ids.set(viewModel, 'aui-2');
    controllers.set('aui-2', { behavior: { elementName: 'v1-card', target: V1Card, properties: [] }, viewModel });

    expect(text(entry.header(viewModel))).toBe('V1Card <v1-card>');
  });

  it('returns null for other objects without touching them', () => {
    const touched: string[] = [];
    const trap = new Proxy({}, { get: (_t, key) => { touched.push(String(key)); throw new Error('trap'); }, has: () => { touched.push('has'); throw new Error('trap'); }, getOwnPropertyDescriptor: () => { touched.push('gopd'); throw new Error('trap'); }, getPrototypeOf: () => { touched.push('proto'); throw new Error('trap'); } });
    const withGetter = Object.defineProperty({}, 'x', { get: () => { touched.push('x'); return 1; }, enumerable: true });
    for (const value of [{ a: 1 }, trap, withGetter, null, undefined, 42, 'text', document.createElement('div')]) {
      expect(entry.header(value)).toBeNull();
      expect(entry.hasBody(value)).toBe(false);
    }
    expect(touched).toEqual([]);
  });

  it('returns null for a listed view-model whose component is gone', () => {
    const viewModel = new UserCard();
    listV2(viewModel);
    controllers.clear();

    expect(entry.header(viewModel)).toBeNull();
    expect(entry.hasBody(viewModel)).toBe(false);
  });

  it('lists bindables first, then fields, hides internals and ends with $controller', () => {
    const viewModel: any = new UserCard();
    viewModel.count = 3;
    viewModel.user = { name: 'Ann' };
    viewModel.$observers = {};
    viewModel.__observers__ = {};
    viewModel.$element = {};
    const controller = listV2(viewModel, { user: {} });
    viewModel.$controller = controller;

    const body = rows(viewModel);

    expect(body.map(rowKey)).toEqual(['user', 'count', '$controller']);
    expect(rowValue(body[0]) === viewModel.user).toBe(true);
    expect(rowValue(body[1])).toBe(3);
    expect(rowValue(body[2]) === controller).toBe(true);
  });

  it('reads an Aurelia-observed accessor and shows an app accessor as (getter) without calling it', () => {
    let appCalls = 0;
    let stored = 'Ann';
    const viewModel: any = new UserCard();
    Object.defineProperty(viewModel, 'name', { get: () => stored, set: (v) => { stored = v; }, enumerable: true, configurable: true });
    Object.defineProperty(viewModel, 'computed', { get: () => { appCalls++; return 'x'; }, enumerable: true, configurable: true });
    Object.defineProperty(viewModel, '$observers', { value: { name: {} }, enumerable: false });
    listV2(viewModel);

    const body = rows(viewModel);

    expect(body.map(rowKey)).toEqual(['name', 'computed', '$controller']);
    expect(rowValue(body[0])).toBe('Ann');
    expect(rowValue(body[1])).toBe('(getter)');
    expect(appCalls).toBe(0);
  });

  it('reads an Aurelia 1 observed accessor', () => {
    const viewModel: any = new V1Card();
    Object.defineProperty(viewModel, 'name', { get: () => 'Bo', enumerable: true, configurable: true });
    Object.defineProperty(viewModel, '__observers__', { value: { name: {} }, enumerable: false });
    ids.set(viewModel, 'aui-2');
    controllers.set('aui-2', { behavior: { elementName: 'v1-card', target: V1Card, properties: [{ name: 'title' }] }, viewModel });
    viewModel.title = 'T';

    const body = rows(viewModel);

    expect(body.map(rowKey)).toEqual(['title', 'name', '$controller']);
    expect(rowValue(body[1])).toBe('Bo');
  });

  it('shows a read that throws as an error row', () => {
    const viewModel: any = new UserCard();
    Object.defineProperty(viewModel, 'bad', { get: () => { throw new Error('boom'); }, enumerable: true });
    listV2(viewModel, { bad: {} });

    expect(rowValue(rows(viewModel)[0])).toBe('(error: boom)');
  });

  it('stops at 100 rows and says how many more', () => {
    const viewModel: any = new UserCard();
    for (let n = 0; n < 130; n++) viewModel[`p${n}`] = n;
    listV2(viewModel);

    const body = rows(viewModel);

    expect(body.length).toBe(102);
    expect(text(body[100])).toBe('… 30 more');
    expect(rowKey(body[101])).toBe('$controller');
  });

  it('keeps the page formatters first and installs once', () => {
    const page = { header: () => null };
    win = { devtoolsFormatters: [page] };
    create().install();
    create().install();

    expect(win.devtoolsFormatters.length).toBe(2);
    expect(win.devtoolsFormatters[0] === page).toBe(true);
  });

  it('adds no enumerable global when the page has no formatters', () => {
    expect(Object.keys(win)).toEqual([]);
    expect(win.devtoolsFormatters.length).toBe(1);
  });

  it('leaves a devtoolsFormatters that is not an array alone', () => {
    const own = { mine: true };
    win = { devtoolsFormatters: own };
    create().install();

    expect(win.devtoolsFormatters === own).toBe(true);
  });

  it('never throws into the Console', () => {
    const viewModel = new UserCard();
    ids.set(viewModel, 'aui-1');
    controllers.set('aui-1', new Proxy({}, { get: () => { throw new Error('broken'); } }));

    expect(entry.header(viewModel)).toBeNull();
    expect(entry.body(viewModel)).toBeNull();
  });
});
