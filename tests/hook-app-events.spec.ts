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
});
