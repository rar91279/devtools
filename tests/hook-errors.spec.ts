import { describe, it, expect, mock } from 'bun:test';
import { createErrorLog } from '@/hook/errors';
import type { ErrorEntry } from '@/shared/types';

function setup(capacity?: number) {
  let clock = 1000;
  const emit = mock((_entry: ErrorEntry) => undefined);
  const log = createErrorLog({ now: () => clock++, emit, capacity });
  return { log, emit };
}

const appError = (message: string) => {
  const error = new Error(message);
  error.stack = `Error: ${message}\n    at Widget.binding (http://localhost:4173/src/widget.ts:12:11)\n    at x (http://localhost:4173/node_modules/.vite/deps/aurelia.js:5:1)`;
  return error;
};

describe('error log', () => {
  it('keeps the messages of linked causes, up to five, without a null cause or the error itself', () => {
    const { log } = setup();
    expect(log.record(new Error('save failed', { cause: new Error('network down') }), 'error')!.causes).toEqual(['network down']);
    expect(log.record(new Error('plain'), 'error')!.causes).toBeUndefined();
    const loop: Error & { cause?: unknown } = new Error('loop');
    loop.cause = loop;
    expect(log.record(loop, 'error')!.causes).toBeUndefined();
    expect(log.record(new Error('nulled', { cause: null }), 'error')!.causes).toBeUndefined();
    const a: Error & { cause?: unknown } = new Error('a');
    a.cause = new Error('b', { cause: a });
    expect(log.record(a, 'error')!.causes).toEqual(['b']);
  });

  it('keeps the message, the AUR code, the stack, the first app frame and the component', () => {
    const { log, emit } = setup();
    const entry = log.record(appError('AUR0000: fixture failure'), 'lifecycle', { componentId: 'aui-3', componentName: 'widget' });
    expect(entry).toMatchObject({
      message: 'AUR0000: fixture failure',
      code: 'AUR0000',
      source: 'lifecycle',
      componentId: 'aui-3',
      componentName: 'widget',
      site: { url: 'http://localhost:4173/src/widget.ts', line: 12, column: 11 },
    });
    expect(entry!.stack).toContain('widget.ts');
    expect(entry!.docsUrl).toBeUndefined();
    expect(emit).toHaveBeenCalledWith(entry);
  });

  it('keeps the route of a navigation error, and none without one', () => {
    const { log } = setup();
    expect(log.record(new TypeError('Failed to fetch dynamically imported module: x'), 'navigation', {}, '/users/1')).toMatchObject({ source: 'navigation', route: '/users/1' });
    expect(log.record(new Error('plain'), 'error')!.route).toBeUndefined();
  });

  it('keeps a docs link only when the message has one', () => {
    const { log } = setup();
    const entry = log.record(new Error('AUR0101: bad. For more information, see: https://docs.aurelia.io/errors/0101'), 'error');
    expect(entry!.docsUrl).toBe('https://docs.aurelia.io/errors/0101');
  });

  it('keeps a hydration mismatch with its code and docs link', () => {
    const { log } = setup();
    const link = 'https://docs.aurelia.io/developer-guides/error-messages/runtime-html/aur0822';
    const entry = log.record(new Error(`AUR0822: SSR hydration error: manifest declares 3 targets but collected 2 from DOM.\n\nFor more information, see: ${link}`), 'error');
    expect(entry).toMatchObject({ code: 'AUR0822', docsUrl: link });
  });

  it('keeps the Aurelia 2 and Aurelia 1 docs links as the frameworks print them', () => {
    const { log } = setup();
    const v2 = 'https://docs.aurelia.io/developer-guides/error-messages/0001-to-0023/aur0001';
    const v1 = 'https://aurelia.io/docs/binding/basics#element-content';
    expect(log.record(new Error(`AUR0001: x. For more information, see: ${v2}`), 'error')!.docsUrl).toBe(v2);
    expect(log.record(new Error(`Binding to innerHTML is unsafe.\nPlease see ${v1}`), 'error')!.docsUrl).toBe(v1);
  });

  it('gives no docs link for a URL outside the Aurelia docs', () => {
    const { log } = setup();
    for (const url of ['https://evil.example/x', 'http://docs.aurelia.io/x', 'https://docs.aurelia.io.evil.example/x', 'https://aurelia.io/docsevil', 'https://evil.example/?u=https://docs.aurelia.io/x']) {
      expect(log.record(new Error(`AUR0101: bad, see ${url}`), 'error')!.docsUrl).toBeUndefined();
    }
  });

  it('takes the Aurelia docs link even after another URL', () => {
    const { log } = setup();
    expect(log.record(new Error('see https://evil.example/x or https://docs.aurelia.io/a'), 'error')!.docsUrl).toBe('https://docs.aurelia.io/a');
  });

  it('records a thrown value that is not an Error', () => {
    const { log } = setup();
    expect(log.record('plain', 'promise')).toMatchObject({ message: 'plain', source: 'promise' });
  });

  it('records the same error object once, with the first source', () => {
    const { log, emit } = setup();
    const error = appError('boom');
    log.record(error, 'lifecycle', { componentId: 'aui-2', componentName: 'counter' });
    expect(log.record(error, 'promise')).toBeNull();
    expect(log.list()).toHaveLength(1);
    expect(emit).toHaveBeenCalledTimes(1);
  });

  it('keeps the newest entries in a ring buffer', () => {
    const { log } = setup(3);
    for (let i = 1; i <= 5; i++) log.record(`e${i}`, 'error');
    expect(log.list().map((e) => e.message)).toEqual(['e3', 'e4', 'e5']);
  });

  it('lists, counts and clears per component', () => {
    const { log } = setup();
    log.record('a', 'lifecycle', { componentId: 'aui-1', componentName: 'app' });
    log.record('b', 'lifecycle', { componentId: 'aui-2', componentName: 'counter' });
    log.record('c', 'lifecycle', { componentId: 'aui-2', componentName: 'counter' });
    log.record('d', 'error');
    expect(log.counts()).toEqual({ 'aui-1': 1, 'aui-2': 2 });
    expect(log.list('aui-2').map((e) => e.message)).toEqual(['b', 'c']);
    log.clear('aui-2');
    expect(log.counts()).toEqual({ 'aui-1': 1 });
    expect(log.list()).toHaveLength(2);
    log.clear();
    expect(log.list()).toEqual([]);
  });

  it('records window error and unhandledrejection events without preventing them', () => {
    const { log } = setup();
    const target = new EventTarget() as any;
    log.listen(target);
    const error = appError('thrown');
    const event = Object.assign(new Event('error', { cancelable: true }), { error, message: 'Uncaught Error: thrown' });
    target.dispatchEvent(event);
    const rejection = Object.assign(new Event('unhandledrejection', { cancelable: true }), { reason: 'nope' });
    target.dispatchEvent(rejection);
    expect(log.list().map((e) => [e.source, e.message])).toEqual([['error', 'thrown'], ['promise', 'nope']]);
    expect(event.defaultPrevented).toBe(false);
    expect(rejection.defaultPrevented).toBe(false);
  });

  describe('of an event handler', () => {
    const counter = { componentId: 'aui-2', componentName: 'counter' };

    it.each([['an Error', appError('boom')], ['a string', 'boom']])('names the component of the handler that threw %s, once', (_what, error) => {
      const { log } = setup();
      log.threw(error, counter);
      expect(log.record(error, 'error')).toMatchObject(counter);
      expect(log.record('boom', 'error')!.componentId).toBeUndefined();
    });

    it('names the innermost handler of an error that passes several', () => {
      const { log } = setup();
      const error = appError('boom');
      log.threw(error, counter);
      log.threw(error, { componentId: 'aui-1', componentName: 'app' });
      expect(log.record(error, 'error')).toMatchObject(counter);
    });

    it('names none for another error, and forgets the handler with it', () => {
      const { log } = setup();
      log.threw('boom', counter);
      expect(log.record(appError('from a timer'), 'error')!.componentId).toBeUndefined();
      expect(log.record('boom', 'error')!.componentId).toBeUndefined();
    });

    it('keeps the component of a lifecycle error that passes the handler', () => {
      const { log } = setup();
      const error = appError('boom');
      log.record(error, 'lifecycle', { componentId: 'aui-7', componentName: 'broken-widget' });
      log.threw(error, counter);
      expect(log.record(error, 'error')).toBeNull();
      expect(log.list().map((entry) => entry.componentName)).toEqual(['broken-widget']);
    });
  });

  it('uses the event message when a window error carries no error object', () => {
    const { log } = setup();
    const target = new EventTarget() as any;
    log.listen(target);
    target.dispatchEvent(Object.assign(new Event('error'), { error: null, message: 'Script error.' }));
    expect(log.list()[0].message).toBe('Script error.');
  });
});
