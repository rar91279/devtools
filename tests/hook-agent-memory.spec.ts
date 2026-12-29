import { afterEach, beforeEach, describe, it, expect, jest, mock, spyOn } from 'bun:test';
import './setup';
import { install } from '@/hook/install';
import { installAgents } from '@/hook-agents/index';
import { memory } from '@/hook-agents/memory';
import { LEAK_NEXT, finishLeaks } from '@/shared/leak-evals';
import { KEPT_TEXT, NO_LEAKS, STEP_TEXT, noReasonText, reasonText } from '@/shared/leak-text';
import type { AgentToolDeps } from '@/hook/agent-tools';

const KEEP = 'Until finish, do not call aurelia_component_state or aurelia_component_for_element on the view you check.';
const g = globalThis as any;

class Ctrl {
  vmKind = 'customElement';
  children: Ctrl[] = [];
  bindings: unknown[] = [];
  isActive = true;
  state = 0;
  host = document.createElement('div');
  viewModel: any = {};
  definition: any;
  constructor(name: string) {
    this.definition = { name, Type: class LeakyPanel {} };
    this.viewModel.$controller = this;
    (this.host as any).$au = { 'au:resource:custom-element': this };
  }
  deactivate() { this.isActive = false; }
  dispose() { this.state = 0b100000; }
}

describe('aurelia_memory on the installed hook', () => {
  let hooks: any;
  let root: Ctrl;
  let post: ReturnType<typeof spyOn>;
  let run: (action: string) => Promise<any>;
  let sent: Array<{ kind: string; payload: unknown }>;
  const evalIn = async (code: string) => (0, eval)(code);
  const closeDevtools = () => window.dispatchEvent(new MessageEvent('message', { data: { source: 'aurelia-devtools-content', type: 'devtools-closed' }, source: window }));

  beforeEach(() => {
    document.body.innerHTML = '';
    hooks = install({}).hooks;
    // the page's hook is another object with the same calls
    g.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { ...hooks, getMemoryCounts: hooks.getMemoryCounts };
    installAgents(g);
    root = new Ctrl('app');
    (root.host as any).$aurelia = { root: { controller: root } };
    document.body.append(root.host);
    const respondWith = mock((_group: any) => {});
    window.dispatchEvent(Object.assign(new Event('devtoolstooldiscovery'), { respondWith }));
    const tool = respondWith.mock.calls.at(-1)![0].tools.find((t: any) => t.name === 'aurelia_memory');
    run = (action) => tool.execute({ action });
    sent = [];
    // stands for the devtools page
    post = spyOn(window, 'postMessage').mockImplementation(((batch: any) => {
      for (const { kind, payload } of batch?.events ?? []) {
        if (!kind.startsWith('agents-leak')) continue;
        sent.push({ kind, payload });
        void (kind === 'agents-leak-next' ? evalIn(LEAK_NEXT) : finishLeaks(() => evalIn('globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.collectLeakGarbage()'), evalIn));
      }
    }) as any);
  });

  afterEach(() => {
    post.mockRestore();
    closeDevtools();
    delete g.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
  });

  const trip = (onShow = (_view: Ctrl) => {}) => {
    const view = new Ctrl('leaky-panel');
    root.children = [view];
    onShow(view);
    view.deactivate();
    view.dispose();
    root.children = [];
    return view;
  };

  it('walks start, next and finish and names what is still in memory, with the class to look for', async () => {
    expect(await run('start')).toEqual({ note: `${STEP_TEXT[2]} Then call next. ${KEEP}` });
    trip();
    expect(await run('next')).toEqual({ note: `${STEP_TEXT[3]} Then call finish. ${KEEP}` });
    const held = trip();
    const { leaked } = await run('finish');
    expect(leaked).toEqual([{ name: 'leaky-panel', className: 'LeakyPanel', count: 1, reasons: [noReasonText()] }]);
    expect(noReasonText()).not.toContain('LeakyPanel');
    expect(held.isActive).toBe(false);
    expect(sent).toEqual([{ kind: 'agents-leak-next', payload: null }, { kind: 'agents-leak-finish', payload: null }]);
    expect(hooks.getLeakCheckStatus().step).toBe('off');
  });

  it('says that nothing leaked', async () => {
    await run('start');
    await run('next');
    const result = await run('finish');
    expect(result.leaked).toEqual([]);
    expect(result.note).toContain(NO_LEAKS);
  });

  it('names the call that is due', async () => {
    for (const action of ['next', 'finish', 'cancel']) expect((await run(action)).error).toContain('aurelia_memory start');
    await run('start');
    expect((await run('finish')).error).toContain('aurelia_memory next');
    await run('next');
    expect((await run('next')).error).toContain('aurelia_memory finish');
    expect((await run('stop')).error).toContain('aurelia_memory finish');
    expect(hooks.getLeakCheckStatus()).toEqual({ step: 'second-trip', agent: true });
    expect(await run('cancel')).toEqual({ step: 'off' });
  });

  it('leaves the check of the user alone, and the panel the one of the agent', async () => {
    hooks.startLeakCheck();
    for (const action of ['start', 'next', 'finish', 'cancel']) expect((await run(action)).error).toContain('The user is checking for leaks');
    expect(hooks.getLeakCheckStatus()).toEqual({ step: 'first-trip' });
    expect(hooks.startLeakCheck()).toEqual({ step: 'first-trip' });
    hooks.cancelLeakCheck();
    await run('start');
    expect(hooks.startLeakCheck().error).toContain('An agent is checking for leaks');
    hooks.cancelLeakCheck();
    expect(hooks.getLeakCheckStatus()).toEqual({ step: 'first-trip', agent: true });
  });

  it('does not start while the user records creations', async () => {
    g.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getCreations = () => ({ on: true });
    expect((await run('start')).error).toContain('recording creations');
    expect(hooks.getLeakCheckStatus().step).toBe('off');
  });

  it('ends with DevTools and restores the page', async () => {
    const { addEventListener } = EventTarget.prototype;
    await run('start');
    closeDevtools();
    expect(hooks.getLeakCheckStatus()).toEqual({ step: 'off' });
    expect(EventTarget.prototype.addEventListener === addEventListener).toBe(true);
  });
});

describe('memory', () => {
  const counts = (extra: object = {}) => ({ components: 3, views: 1, bindings: 10, messageSubscribers: 9, signalSubscribers: 0, domNodes: 20, listeners: 4, ...extra });
  const deps = (step: string, result?: object) =>
    ({ hooks: { getLeakCheckStatus: () => ({ step, agent: true }) }, parts: { reasonText }, leakStep: (_step: string, done: (r: unknown) => void) => result && done(result) }) as unknown as AgentToolDeps;

  it('gives reasons, growth and what is kept in the words of the Memory tab', async () => {
    const reason = { kind: 'listener', target: 'window', type: 'resize', hook: 'attached' } as const;
    const report = { gc: 'none', leaked: [{ name: 'leaky-panel', count: 2, removedSecondsAgo: 3, reasons: [reason] }], kept: [{ name: 'user-list', count: 1 }], before: counts(), after: counts({ views: 2, listeners: 5 }) };
    expect(await memory(deps('second-trip', report), 'finish')).toEqual({
      leaked: [{ name: 'leaky-panel', className: undefined, count: 2, reasons: [reasonText(reason)] }],
      growth: ['Views: 1 → 2 on the second round trip.'],
      kept: [{ name: 'user-list', count: 1 }],
      note: `kept: ${KEPT_TEXT} Chrome ran no full garbage collection, so a listed component may still go.`,
    });
  });

  it('passes on an error, and gives nothing when the extension does not answer', async () => {
    expect(await memory(deps('first-trip', { error: 'boom' }), 'next')).toEqual({ error: 'boom' });
    jest.useFakeTimers();
    try {
      const waiting = memory(deps('first-trip'), 'next');
      jest.advanceTimersByTime(30_000);
      expect(await waiting).toBeUndefined();
    } finally {
      jest.useRealTimers();
    }
  });
});
