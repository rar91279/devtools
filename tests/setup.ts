import { beforeEach, afterEach, mock, spyOn, jest, type Mock } from 'bun:test';
/* globals, mocks, and helpers for bun test */
let warnSpy: Mock<any> | undefined;
let errorSpy: Mock<any> | undefined;

beforeEach(() => {
  warnSpy = spyOn(console, 'warn').mockImplementation(() => {});
  errorSpy = spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  warnSpy?.mockRestore();
  errorSpy?.mockRestore();
  // bun shares globals across spec files (jest isolated them), so never leak a removed chrome mock
  ChromeTest.restoreChrome();
});

// Settings scans the JetBrains ports; a unit test must never reach a real IDE on this machine
const unguardedFetch = globalThis.fetch;
globalThis.fetch = Object.assign((input: RequestInfo | URL, init?: RequestInit) =>
  /^https?:\/\/(localhost|127\.0\.0\.1):633(4[2-9]|5[0-2])\//.test(String(input)) ? Promise.reject(new TypeError('Failed to fetch')) : unguardedFetch(input, init), unguardedFetch);

// Vite defines the hook build stamp at build time; tests use a fixed one
(globalThis as any).__HOOK_BUILD__ = 'testbld0';

/** Simple event hub for chrome.* style addListener APIs */
type Listener = (...args: any[]) => void;
const mkEvent = () => {
  const listeners: Listener[] = [];
  return {
    addListener: (fn: Listener) => listeners.push(fn),
    removeListener: (fn: Listener) => {
      const i = listeners.indexOf(fn);
      if (i > -1) listeners.splice(i, 1);
    },
    hasListeners: () => listeners.length > 0,
    _trigger: (...args: any[]) => listeners.forEach(l => l(...args)),
    _clear: () => listeners.splice(0, listeners.length)
  } as any;
};

const onMessage = mkEvent();
const onSelectionChanged = mkEvent();
const onNavigated = mkEvent();
const onConnect = mkEvent();

type EvalImpl = (expression: string, a?: any, b?: any) => unknown;

/** Chrome 151 eval answers a callback, or without one a promise of { result, exceptionInfo }; spec implementations stay callback-shaped */
export const answerBothForms = (impl: EvalImpl): EvalImpl => (expression, a, b) => {
  if (typeof a === 'function' || typeof b === 'function') return impl(expression, a, b);
  return new Promise((resolve) => {
    const done = (result: unknown, exceptionInfo?: unknown) => resolve({ result, exceptionInfo });
    if (a === undefined) impl(expression, done);
    else impl(expression, a, done);
  });
};

const inspectedWindowEval = mock(answerBothForms(() => {}));

const createChromeMock = () => ({
  runtime: {
    id: 'test-extension-id',
    onMessage,
    onConnect,
    sendMessage: mock(),
    connect: mock(() => ({ postMessage: mock(), onMessage: mkEvent(), disconnect: mock() }))
  },
  devtools: {
    inspectedWindow: {
      eval: inspectedWindowEval
    },
    panels: {
      elements: {
        onSelectionChanged
      },
      create: mock(),
      themeName: 'dark'
    },
    network: {
      onNavigated
    }
  },
  tabs: {
    sendMessage: mock()
  },
  action: {
    setIcon: mock(),
    setTitle: mock(),
    setPopup: mock()
  }
});

/** Global chrome mock */
// @ts-ignore
global.chrome = createChromeMock();

/** Utilities to interact with mocks in tests */
export const ChromeTest = {
  triggerRuntimeMessage: (message: any, sender: any = {}, sendResponse: any = () => {}) => {
    onMessage._trigger(message, sender, sendResponse);
  },
  triggerSelectionChanged: () => onSelectionChanged._trigger(),
  triggerNavigated: (url: string = 'http://localhost/') => onNavigated._trigger(url),
  triggerConnect: (port: any) => onConnect._trigger(port),
  mkEvent,
  setEvalImplementation: (impl: (expression: string, callback: (result: any, exception?: any) => void) => void) => {
    if ((global as any).chrome?.devtools?.inspectedWindow?.eval) {
      (global as any).chrome.devtools.inspectedWindow.eval.mockImplementation(answerBothForms(impl));
    }
  },
  setEvalToReturn: (values: { result?: any; exception?: any }[]) => {
    if (!(global as any).chrome?.devtools?.inspectedWindow?.eval) {
      return;
    }
    const queue = values.slice();
    (global as any).chrome.devtools.inspectedWindow.eval.mockImplementation(answerBothForms((_expr: string, a?: unknown, b?: unknown) => {
      const cb = typeof a === 'function' ? a : b;
      const next = queue.length ? queue.shift()! : { result: undefined, exception: undefined };
      if (typeof cb === 'function') {
        cb(next.result, next.exception);
      }
    }));
  },
  reset: () => {
    jest.clearAllMocks();
    onMessage._clear();
    onSelectionChanged._clear();
    onNavigated._clear();
    onConnect._clear();
    if ((global as any).chrome?.devtools?.inspectedWindow?.eval?.mockReset) {
      (global as any).chrome.devtools.inspectedWindow.eval.mockReset();
      (global as any).chrome.devtools.inspectedWindow.eval.mockImplementation(answerBothForms(() => {}));
    }
  },
  removeChrome: () => {
    (global as any).chrome = undefined;
  },
  restoreChrome: () => {
    if (!(global as any).chrome) {
      (global as any).chrome = createChromeMock();
    }
  }
};
