import { describe, it, expect, beforeEach, afterEach, jest } from 'bun:test';
import { install } from '@/hook/install';
import { RECORD_ON_START_KEY } from '@/shared/types';

const w = window as any;

function tracedPre() {
  const state = { reads: [] as string[], fail: false };
  const pre = {
    get apps() {
      state.reads.push('apps');
      if (state.fail) throw new Error('app records broke');
      return [];
    },
    get pageLoad() {
      state.reads.push('pageLoad');
      return undefined;
    },
  };
  return { pre, state };
}

describe('hook app events', () => {
  let pageErrors: unknown[];
  const onError = (event: ErrorEvent) => pageErrors.push(event.error);

  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '';
    pageErrors = [];
    window.addEventListener('error', onError);
  });

  afterEach(() => {
    window.removeEventListener('error', onError);
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  for (const type of ['au-started', 'aurelia-composed']) {
    it(`taps the routers before sending the page load on ${type}`, () => {
      const { pre, state } = tracedPre();
      install({}, pre);
      state.reads.length = 0;

      document.dispatchEvent(new CustomEvent(type, { bubbles: true }));

      expect(state.reads[0]).toBe('apps');
      expect(state.reads).toContain('pageLoad');
      expect(state.reads.indexOf('pageLoad')).toBeGreaterThan(0);
    });

    it(`keeps a throw in one of its own ${type} handlers away from the page and runs the next one`, () => {
      const { pre, state } = tracedPre();
      install({}, pre);
      state.reads.length = 0;
      state.fail = true;

      try {
        expect(() => document.dispatchEvent(new CustomEvent(type, { bubbles: true }))).not.toThrow();
      } finally {
        state.fail = false;
      }

      expect(state.reads).toContain('pageLoad');
      expect(pageErrors).toEqual([]);
    });
  }

  it('adopts an Aurelia 1 root on aurelia-composed when profiling from a reload', () => {
    class V1Controller {
      viewModel = {};
      behavior = {};
      bind() {}
      attached() {}
      detached() {}
      unbind() {}
    }
    const bind = V1Controller.prototype.bind;
    w[RECORD_ON_START_KEY] = { profile: true };
    const { hooks } = install({}, { apps: [] });
    try {
      (document.body as any).aurelia = { root: new V1Controller() };

      document.dispatchEvent(new CustomEvent('aurelia-composed', { bubbles: true }));

      expect(V1Controller.prototype.bind).not.toBe(bind);
    } finally {
      // A profiling hook left running would patch the next test's event aggregator first
      hooks.stopProfiling?.();
      delete w[RECORD_ON_START_KEY];
      delete (document.body as any).aurelia;
    }
  });
  function fakeAureliaFramework() {
    class Controller {
      constructor(public behavior: any, public viewModel: any, public view: any) {}
      bind() {}
      attached() {}
      detached() {}
      unbind() {}
    }
    class ViewFactory {
      create() {
        return {};
      }
    }
    class ViewCompiler {
      bindingLanguage = {};
      compile(_source: unknown, _resources: unknown) {
        return new ViewFactory();
      }
    }
    class HtmlBehaviorResource {
      liftsContent = false;
      constructor(public elementName: string, public viewFactory: ViewFactory | null = null) {}
      create() {
        return new Controller(this, {}, this.viewFactory?.create());
      }
    }
    const compiler = new ViewCompiler();
    const container = { parent: null, _resolvers: new Map<unknown, unknown>([[ViewCompiler, { strategy: 0, state: compiler }]]) };
    const aurelia = { container, resources: { elements: { compose: new HtmlBehaviorResource('compose'), counter: new HtmlBehaviorResource('counter', new ViewFactory()) } } };
    // aurelia-framework's setRoot: _configureHost sets host.aurelia, then the engine compiles, creates, binds and attaches the root
    const setRoot = (host: any) => {
      host.aurelia = aurelia;
      const factory = compiler.compile({}, { viewUrl: 'app.html' });
      const root = new HtmlBehaviorResource('app', factory).create();
      root.bind();
      root.attached();
    };
    return { aurelia, setRoot, Controller };
  }

  it('profiles an Aurelia 1 app from its start when armed', () => {
    const fake = fakeAureliaFramework();
    w[RECORD_ON_START_KEY] = { profile: true };
    const { hooks } = install({}, { apps: [] });
    const host = document.createElement('div') as any;
    try {
      fake.setRoot(host);
      const snap = hooks.stopProfiling!() as any;
      const spans = snap.activities.flatMap((act: any) => act.spans);
      expect(spans.some((span: any) => span.kind === 'activate' && span.name === 'app')).toBe(true);
      expect(spans.some((span: any) => span.kind === 'compile' && span.label === 'app template compiled')).toBe(true);
      expect(host.aurelia === fake.aurelia).toBe(true);
      expect(Object.getOwnPropertyDescriptor(Node.prototype, 'aurelia')).toBeUndefined();
    } finally {
      hooks.stopProfiling?.();
      delete w[RECORD_ON_START_KEY];
    }
  });

  it('installs no Aurelia 1 start-up trap without the profile flag', () => {
    w[RECORD_ON_START_KEY] = { layers: ['lifecycle'] };
    const { hooks } = install({}, { apps: [] });
    try {
      expect(Object.getOwnPropertyDescriptor(Node.prototype, 'aurelia')).toBeUndefined();
    } finally {
      hooks.configureTimeline({ recording: false });
      hooks.configureMessageLog({ recording: false });
      delete w[RECORD_ON_START_KEY];
    }
  });

  it('leaves a page-defined Node.prototype.aurelia alone and adopts on aurelia-composed instead', () => {
    const fake = fakeAureliaFramework();
    Object.defineProperty(Node.prototype, 'aurelia', { configurable: true, writable: true, value: undefined });
    const bind = fake.Controller.prototype.bind;
    w[RECORD_ON_START_KEY] = { profile: true };
    const { hooks } = install({}, { apps: [] });
    try {
      expect(Object.getOwnPropertyDescriptor(Node.prototype, 'aurelia')?.writable).toBe(true);
      (document.body as any).aurelia = { root: new fake.Controller({}, {}, {}) };
      document.dispatchEvent(new CustomEvent('aurelia-composed', { bubbles: true }));
      expect(fake.Controller.prototype.bind).not.toBe(bind);
    } finally {
      hooks.stopProfiling?.();
      delete w[RECORD_ON_START_KEY];
      delete (document.body as any).aurelia;
      delete (Node.prototype as any).aurelia;
    }
  });
});
