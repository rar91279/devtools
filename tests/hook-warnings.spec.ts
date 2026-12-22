import { describe, it, expect, mock, spyOn } from 'bun:test';
import { isAureliaWarning, warningText, wrapConsoleWarn } from '@/hook/warnings';
import { createTimeline } from '@/hook/timeline';
import { install } from '@/hook/install';
import type { TimelineRow, TimelineSnapshot } from '@/shared/types';

describe('aurelia warnings: matching', () => {
  it('matches the three Aurelia prefixes only', () => {
    expect(isAureliaWarning('[DEV:aurelia] Binding x')).toBe(true);
    expect(isAureliaWarning('AUR0155: value converter existed')).toBe(true);
    expect(isAureliaWarning('WARN [fixture]')).toBe(true);
    expect(isAureliaWarning('hello')).toBe(false);
    expect(isAureliaWarning({ text: '[DEV:aurelia]' })).toBe(false);
  });

  it('joins the arguments like the Console and cuts at 2000 characters', () => {
    expect(warningText(['WARN [fixture]', 'Fixture warning', { a: 1 }], () => '{a: 1}')).toBe('WARN [fixture] Fixture warning {a: 1}');
    expect(warningText(['[DEV:aurelia] ' + 'x'.repeat(3000)], String)).toHaveLength(2000);
  });
});

describe('aurelia warnings: console wrapper', () => {
  const pageConsole = () => {
    const original = mock(function (this: unknown, ..._args: unknown[]) {
      return 'printed';
    });
    return { target: { warn: original as (...args: unknown[]) => unknown }, original };
  };

  it('calls the original first, once, with the same this and arguments, and returns its result', () => {
    const { target, original } = pageConsole();
    const order: string[] = [];
    original.mockImplementation(() => (order.push('page'), 'printed'));
    wrapConsoleWarn(target, () => void order.push('hook'));
    expect(target.warn('[DEV:aurelia] x', 2)).toBe('printed');
    expect(original).toHaveBeenCalledTimes(1);
    expect(original.mock.calls[0]).toEqual(['[DEV:aurelia] x', 2]);
    expect(original.mock.contexts[0]).toBe(target);
    expect(order).toEqual(['page', 'hook']);
  });

  it('leaves other warnings alone', () => {
    const { target } = pageConsole();
    const seen = mock();
    wrapConsoleWarn(target, seen);
    target.warn('hello');
    expect(seen).not.toHaveBeenCalled();
  });

  it('never throws into the caller when building the row throws', () => {
    const { target, original } = pageConsole();
    wrapConsoleWarn(target, () => {
      throw new Error('ours');
    });
    expect(target.warn('[DEV:aurelia] x')).toBe('printed');
    expect(original).toHaveBeenCalledTimes(1);
  });

  it('restores the original, but not over a later replacement by the page', () => {
    const { target, original } = pageConsole();
    const restore = wrapConsoleWarn(target, mock());
    restore();
    expect(target.warn === original).toBe(true);
    const replaced = wrapConsoleWarn(target, mock());
    const pageOwn = () => undefined;
    target.warn = pageOwn;
    replaced();
    expect(target.warn === pageOwn).toBe(true);
  });
});

describe('aurelia warnings: timeline rows', () => {
  function setup(version: 1 | 2 = 2) {
    let clock = 1000;
    const emit = mock();
    const timeline = createTimeline({
      getAppRecords: () => [{ aurelia: null, container: null, host: null, version } as any],
      walkControllers: function* () {},
      getInstanceId: () => 'aui-?',
      sanitize: (v) => v,
      emit,
      protoOf: () => undefined,
      getByName: () => undefined,
      now: () => clock,
      setTimeout: () => undefined,
      win: {},
    });
    const stack = 'Error\n    at warn (http://localhost/node_modules/@aurelia/runtime-html/dist/esm/index.dev.mjs:10:5)\n    at App.warnTwice (http://localhost/src/app.ts:90:13)';
    const trace = mock(() => stack);
    return {
      timeline,
      emit,
      trace,
      tick: (ms: number) => (clock += ms),
      warn: (text: string) => timeline.recordWarning(text, trace),
      snapshot: () => timeline.get() as TimelineSnapshot,
      record: () => timeline.configure({ recording: true, layers: ['warnings'], bufferSize: 500 }),
    };
  }

  it('records nothing while the warnings layer is not recording', () => {
    const s = setup();
    s.warn('[DEV:aurelia] x');
    expect(s.snapshot().rows).toHaveLength(0);
    expect(s.trace).not.toHaveBeenCalled();
  });

  it('gives one row with the message, the stack and its first app frame', () => {
    const s = setup();
    s.record();
    s.warn('[DEV:aurelia] Fixture warning: check\nsecond line');
    expect(s.snapshot().rows[0]).toMatchObject({
      layer: 'warnings',
      t: 1000,
      title: 'Fixture warning: check',
      count: 1,
      detail: { message: '[DEV:aurelia] Fixture warning: check\nsecond line' },
      site: { url: 'http://localhost/src/app.ts', line: 90, column: 13 },
    });
    expect(s.snapshot().rows[0].stack).toContain('App.warnTwice');
  });

  it('raises the count of the same text and pushes the row again as an update', () => {
    const s = setup();
    s.record();
    s.warn('[DEV:aurelia] x');
    s.warn('[DEV:aurelia] other');
    s.tick(5);
    s.warn('[DEV:aurelia] x');
    const rows = s.snapshot().rows;
    expect(rows.map((r) => [r.title, r.count])).toEqual([['other', 1], ['x', 2]]);
    expect(rows[1]).toMatchObject({ id: 'tl-1', seq: 3, t: 1005 });
    expect(s.trace).toHaveBeenCalledTimes(2);
    const pushed = s.emit.mock.calls.filter(([kind]) => kind === 'timeline').map(([, row]) => (row as TimelineRow).id);
    expect(pushed).toEqual(['tl-1', 'tl-2', 'tl-1']);
  });

  it('moves a repeat in a full 5000-row buffer to the end without scanning the buffer', () => {
    const s = setup();
    s.timeline.configure({ recording: true, layers: ['warnings', 'errors'], bufferSize: 5000 });
    s.warn('[DEV:aurelia] x');
    for (let i = 0; i < 4999; i++) s.timeline.recordError({ id: i, t: 0, message: `e${i}`, source: 'error' });
    const indexOf = spyOn(Array.prototype, 'indexOf');
    const splice = spyOn(Array.prototype, 'splice');
    try {
      s.warn('[DEV:aurelia] x');
      expect(indexOf).not.toHaveBeenCalled();
      expect(splice).not.toHaveBeenCalled();
    } finally {
      indexOf.mockRestore();
      splice.mockRestore();
    }
    const rows = s.snapshot().rows;
    expect(rows).toHaveLength(5000);
    expect([rows.at(-1)?.title, rows.at(-1)?.count]).toEqual(['x', 2]);
  });

  it('starts a trimmed warning again at count 1', () => {
    const s = setup();
    s.timeline.configure({ recording: true, layers: ['warnings', 'errors'], bufferSize: 50 });
    s.warn('[DEV:aurelia] x');
    for (let i = 0; i < 50; i++) s.timeline.recordError({ id: i, t: 0, message: `e${i}`, source: 'error' });
    s.warn('[DEV:aurelia] x');
    const rows = s.snapshot().rows;
    expect(rows).toHaveLength(50);
    expect(rows.filter((r) => r.layer === 'warnings').map((r) => r.count)).toEqual([1]);
  });

  it('keeps at most 200 distinct warnings and counts the rest as dropped', () => {
    const s = setup();
    s.record();
    for (let i = 0; i < 201; i++) s.warn(`[DEV:aurelia] w${i}`);
    expect(s.snapshot().rows).toHaveLength(200);
    expect(s.snapshot().dropped).toBe(1);
    s.warn('[DEV:aurelia] w0');
    expect(s.snapshot().rows.find((r) => r.title === 'w0')?.count).toBe(2);
  });

  it('starts counting again after Clear', () => {
    const s = setup();
    s.record();
    s.warn('[DEV:aurelia] x');
    s.timeline.clear();
    s.warn('[DEV:aurelia] x');
    expect(s.snapshot().rows.map((r) => r.count)).toEqual([1]);
  });

  it('keeps the warnings layer on Aurelia 1', () => {
    const s = setup(1);
    expect(s.timeline.configure({ recording: true, layers: ['events', 'event-bus', 'navigation', 'errors', 'warnings'], bufferSize: 500 })).toMatchObject({
      layers: ['events', 'event-bus', 'navigation', 'errors', 'warnings'],
    });
    s.warn('WARN [fixture] Fixture warning');
    expect(s.snapshot().rows[0]).toMatchObject({ layer: 'warnings', title: 'WARN [fixture] Fixture warning' });
  });
});

describe('aurelia warnings: installed hook', () => {
  it('wraps console.warn only while the warnings layer records', () => {
    const warn = console.warn;
    try {
      const { hooks } = install(undefined as any);
      expect(console.warn === warn).toBe(true);
      hooks.configureTimeline({ recording: true, layers: ['warnings'], bufferSize: 500 });
      expect(console.warn === warn).toBe(false);
      hooks.configureTimeline({ recording: true, layers: ['events'] });
      expect(console.warn === warn).toBe(true);
      hooks.configureTimeline({ recording: true, layers: ['warnings'] });
      window.dispatchEvent(new MessageEvent('message', { data: { source: 'aurelia-devtools-content', type: 'devtools-closed' }, source: window }));
      expect(console.warn === warn).toBe(true);
    } finally {
      console.warn = warn;
    }
  });

  it('builds no warning text while the warnings layer is not recording', () => {
    const warn = console.warn;
    try {
      const { hooks } = install(undefined as any);
      const read = mock(() => [] as string[]);
      const arg = new Proxy({}, { ownKeys: read });
      console.warn('[DEV:aurelia] x', arg);
      expect(read).not.toHaveBeenCalled();
      hooks.configureTimeline({ recording: true, layers: ['warnings'], bufferSize: 500 });
      console.warn('[DEV:aurelia] x', arg);
      expect(read).toHaveBeenCalled();
    } finally {
      console.warn = warn;
    }
  });
});
