import { describe, it, expect, beforeEach, afterEach, jest } from 'bun:test';
import { getAppRecords, getApps } from '@/hook/apps';
import { importFresh } from './helpers';

const w = window as any;

function prehook(overrides: Record<string, unknown> = {}) {
  return { __au_devtools_prehook__: 1, apps: [], buffer: [], dropped: 0, version: null, emit() {}, redux: { connections: [], shim: null }, ...overrides } as any;
}

beforeEach(() => {
  jest.useFakeTimers();
  document.body.innerHTML = '';
  delete w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
});

afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
  delete w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
});

describe('hook index attaches to the pre-hook', () => {
  it('keeps the pre-hook object and marks it installed', async () => {
    const pre = prehook();
    w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = pre;
    await importFresh('@/hook/index.ts');
    expect(w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__).toBe(pre);
    expect(pre.__au_devtools_installed__).toBe(true);
    expect(pre.__au_devtools_prehook__).toBe(1);
    expect(typeof pre.getApps).toBe('function');
    expect(typeof pre.getComponentTree).toBe('function');
    expect(pre.Aurelia).toBeUndefined();
  });

  it('installs a fresh hook when no pre-hook exists', async () => {
    const host = document.createElement('my-app') as any;
    host.$aurelia = { container: {} };
    document.body.appendChild(host);
    await importFresh('@/hook/index.ts');
    expect(w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.__au_devtools_installed__).toBe(true);
    expect(w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getApps()).toEqual([{ version: 2, host: 'my-app', startedAt: 0 }]);
  });
});

describe('router event tap', () => {
  it('subscribes to the app root IEventAggregator found by friendlyName', async () => {
    const subscribers = new Map<string, (msg: unknown) => void>();
    const ea = { subscribe: (name: string, fn: (msg: unknown) => void) => subscribers.set(name, fn) };
    const IContainer = { friendlyName: 'IContainer' };
    const IEventAggregator = { friendlyName: 'IEventAggregator' };
    const map = new Map<unknown, any>([
      [IContainer, { $isResolver: true }],
      [IEventAggregator, { $isResolver: true, _state: ea }],
    ]);
    const container = { parent: null, r: map, get: (key: unknown) => map.get(key)?._state };
    w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = prehook({ apps: [{ aurelia: { container }, host: null, startedAt: 1 }], version: 2 });

    await importFresh('@/hook/index.ts');
    const hook = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    hook.startInteractionRecording();
    subscribers.get('au:router:navigation-end')?.({ url: '/x' });

    expect(hook.getInteractionLog().map((e: any) => e.eventName)).toContain('au:router:navigation-end');
  });
});

describe('getAppRecords', () => {
  it('returns pre-hook v2 apps with their root container', () => {
    const container = { id: 'root' };
    const host = document.createElement('app');
    const pre = prehook({ apps: [{ aurelia: { container }, host, startedAt: 5 }], version: 2 });
    expect(getAppRecords(window, pre)).toEqual([{ aurelia: { container }, container, host, version: 2 }]);
  });

  it('skips stopped apps', () => {
    const pre = prehook({
      apps: [
        { aurelia: { container: 1 }, host: null, startedAt: 1, stopped: true },
        { aurelia: { container: 2 }, host: null, startedAt: 2 },
      ],
      version: 2,
    });
    expect(getAppRecords(window, pre).map((r) => r.container)).toEqual([2]);
  });

  it('falls back to the $aurelia scan without a pre-hook', () => {
    const host = document.createElement('my-app') as any;
    host.$aurelia = { container: { id: 'scanned' } };
    document.body.appendChild(host);
    expect(getAppRecords(window, undefined)).toEqual([{ aurelia: host.$aurelia, container: { id: 'scanned' }, host, version: 2 }]);
  });

  it('returns a v1 record from a host aurelia property', () => {
    const host = document.createElement('div') as any;
    host.aurelia = { root: {}, container: { id: 'v1' } };
    document.body.appendChild(host);
    expect(getAppRecords(window, prehook({ version: 1 }))).toEqual([{ aurelia: host.aurelia, container: { id: 'v1' }, host, version: 1 }]);
  });

  it('returns one bare v1 record when the pre-hook saw v1 and nothing is scanned', () => {
    expect(getAppRecords(window, prehook({ version: 1 }))).toEqual([{ aurelia: null, container: null, host: null, version: 1 }]);
  });
});

describe('getApps', () => {
  it('maps records to JSON summaries', () => {
    const host = document.createElement('app');
    const aurelia = { container: {} };
    const pre = prehook({ apps: [{ aurelia, host, startedAt: 42 }], version: 2 });
    const apps = getApps(window, pre);
    expect(apps).toEqual([{ version: 2, host: 'app', startedAt: 42 }]);
    expect(JSON.parse(JSON.stringify(apps))).toEqual(apps);
  });

  it('maps the bare v1 record to an empty host', () => {
    expect(getApps(window, prehook({ version: 1 }))).toEqual([{ version: 1, host: '', startedAt: 0 }]);
  });
});
