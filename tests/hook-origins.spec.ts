import { describe, it, expect, mock } from 'bun:test';
import { DI, IEventAggregator, Registration } from 'aurelia';
import { install } from '@/hook/install';
import { createOriginCapture, deepStack, trimStack } from '@/hook/origins';

const frames = (n: number, url = 'http://localhost:4173/src/app.ts') => Array.from({ length: n }, (_, i) => `    at f${i} (${url}:${i + 1}:1)`);

describe('trimStack', () => {
  it('drops the message line, frames without a URL, the hook file and extension frames, and keeps 20 frames', () => {
    const stack = [
      'Error',
      '    at Object.dispatch (<anonymous>:12:3)',
      '    at wrap (http://localhost:4173/build/hook.js:1:2)',
      '    at x (chrome-extension://abc/build/hook.js:1:2)',
      ...frames(25),
    ].join('\n');
    const trimmed = trimStack(stack, 'http://localhost:4173/build/hook.js');
    const lines = trimmed.split('\n');
    expect(lines).toHaveLength(20);
    expect(lines[0]).toBe('at f0 (http://localhost:4173/src/app.ts:1:1)');
    expect(trimmed).not.toContain('hook.js');
    expect(trimmed).not.toContain('<anonymous>');
  });

  it('is empty without a stack', () => {
    expect(trimStack(undefined)).toBe('');
  });
});

describe('createOriginCapture', () => {
  it('takes no stack while off', () => {
    const stack = mock(() => 'Error\n' + frames(1).join('\n'));
    const origins = createOriginCapture({ stack });
    expect(origins.take()).toBeUndefined();
    expect(stack).not.toHaveBeenCalled();
  });

  it('takes the trimmed caller stack while on', () => {
    const origins = createOriginCapture({ stack: () => 'Error\n    at hook (<anonymous>:1:1)\n' + frames(2).join('\n') });
    expect(origins.set(true)).toBe(true);
    expect(origins.take()).toEqual({ stack: frames(2).map((line) => line.trim()).join('\n') });
    origins.set(false);
    expect(origins.take()).toBeUndefined();
  });

  it('marks calls made by the extension with their tab instead of a stack, also while off', () => {
    const stack = mock(() => 'Error');
    const origins = createOriginCapture({ stack });
    expect(origins.runAs('store-tab', () => origins.take())).toEqual({ origin: 'store-tab' });
    origins.set(true);
    expect(origins.runAs('messaging-tab', () => origins.take())).toEqual({ origin: 'messaging-tab' });
    expect(stack).not.toHaveBeenCalled();
    expect(origins.take()).toMatchObject({ stack: '' });
  });

  it('clears the mark when the call throws', () => {
    const origins = createOriginCapture({});
    expect(() => origins.runAs('store-tab', () => {
      throw new Error('boom');
    })).toThrow('boom');
    expect(origins.take()).toBeUndefined();
  });

  it('reads a real stack and restores the stack trace limit', () => {
    const origins = createOriginCapture({});
    origins.set(true);
    const limit = Error.stackTraceLimit;
    expect(origins.take()).toHaveProperty('stack');
    expect(Error.stackTraceLimit).toBe(limit);
  });
});

describe('deepStack', () => {
  it('puts the stack limit back when the page prepareStackTrace throws', () => {
    const v8 = Error as ErrorConstructor & { prepareStackTrace?: unknown };
    const limit = Error.stackTraceLimit;
    const prepare = v8.prepareStackTrace;
    v8.prepareStackTrace = () => { throw new Error('broken source map support'); };
    try {
      expect(() => deepStack(42)).toThrow('broken source map support');
    } finally {
      v8.prepareStackTrace = prepare;
    }
    expect(Error.stackTraceLimit).toBe(limit);
  });
});

describe('Record origins off', () => {
  it('creates no Error for a publish or a dispatch, nor for a dispatch while the Store log is paused', () => {
    const container = DI.createContainer();
    let after = (_state: unknown, _action: unknown): unknown => undefined;
    const store = {
      getState: () => ({ count: 0 }),
      registerMiddleware: (fn: typeof after) => (after = fn),
      dispatch: (action: unknown) => void after({ count: 1 }, action),
    };
    container.register(Registration.instance(DI.createInterface('IStoreRegistry'), { stores: new Map([['default', store]]), getStore: () => store }));
    const ea = container.get(IEventAggregator);
    (document.body as any).$aurelia = { root: { controller: null }, container };
    const PageError = globalThis.Error;
    let created = 0;
    try {
      const hook: any = install({}).hooks;
      hook.configureMessageLog({ recording: true });
      hook.getStoreSnapshot();
      // Bun turns `new Error()` into `Error()`, so both ways are counted
      globalThis.Error = new Proxy(PageError, {
        construct: (target, args) => (created++, new target(...args)),
        apply: (target, _self, args) => (created++, target(...args)),
      });
      const act = () => {
        ea.publish('user:saved', 1);
        store.dispatch({ type: 'increment' });
        return { created, stacks: [hook.getMessageLog().entries.at(-1), hook.getStoreSnapshot().actions.at(-1)].map((row) => 'stack' in row) };
      };
      expect(act()).toEqual({ created: 0, stacks: [false, false] });
      hook.setOriginCapture(true);
      expect(act()).toEqual({ created: 2, stacks: [true, true] });
      hook.configureStoreLog({ recording: false });
      store.dispatch({ type: 'increment' });
      expect(created).toBe(2);
      hook.setOriginCapture(false);
    } finally {
      globalThis.Error = PageError;
      delete (document.body as any).$aurelia;
    }
  });
});
