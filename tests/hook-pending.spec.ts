import { describe, it, expect, mock } from 'bun:test';
import { createPendingActivations } from '@/hook/pending';
import { walkControllers } from '@/hook/tree';
import type { ComponentNode } from '@/shared/types';

class C {
  children: C[] = [];
  viewModel = {};
  state = 2;
  definition: { name: string };
  constructor(public vmKind: string, name: string, public parent: C | null = null) {
    this.definition = { name };
    parent?.children.push(this);
  }
}

function setup() {
  let t = 1000;
  let interval: { fn: () => void; ms: number } | null = null;
  const app = new C('customElement', 'app');
  const shell = new C('customElement', 'shell', app);
  const slow = new C('customElement', 'slow-panel', shell);
  const ids = new Map<unknown, string>([[app, 'aui-1'], [shell, 'aui-2'], [slow, 'aui-3']]);
  const emit = mock((_kind: string, _payload: unknown) => undefined);
  const clearInterval = mock(() => (interval = null));
  const pending = createPendingActivations({
    getInstanceId: (c) => ids.get(c) ?? 'aui-?',
    walkControllers,
    emit,
    now: () => t,
    setInterval: (fn, ms) => ((interval = { fn, ms }), 1),
    clearInterval,
  });
  // Moves the clock and fires the interval once per elapsed period, as the browser would
  const advance = (ms: number) => {
    const end = t + ms;
    while (interval && t + interval.ms <= end) {
      t += interval.ms;
      interval.fn();
    }
    t = end;
  };
  return { pending, emit, clearInterval, advance, app, shell, slow, hasTimer: () => interval !== null };
}

const node = (): ComponentNode => ({ componentId: 'x', name: 'x', kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children: [] });

describe('pending activations', () => {
  it('records nothing while off', () => {
    const s = setup();
    s.pending.start(s.slow);
    s.advance(2000);
    expect(s.emit).not.toHaveBeenCalled();
    expect(s.hasTimer()).toBe(false);
  });

  it('reports a slow activation once after 500 ms and its settle time', () => {
    const s = setup();
    s.pending.setOn(true);
    s.pending.start(s.slow);
    s.advance(400);
    expect(s.emit).not.toHaveBeenCalled();
    s.advance(800);
    expect(s.emit.mock.calls).toEqual([['activations-pending', { items: [{ componentId: 'aui-3', since: 1000 }] }]]);
    s.pending.end(s.slow);
    expect(s.emit.mock.calls[1]).toEqual(['activation-settled', { componentId: 'aui-3', after: 1200 }]);
    expect(s.hasTimer()).toBe(false);
  });

  it('emits nothing for a fast activation and stops the timer', () => {
    const s = setup();
    s.pending.setOn(true);
    s.pending.start(s.slow);
    s.advance(100);
    s.pending.end(s.slow);
    s.advance(2000);
    expect(s.emit).not.toHaveBeenCalled();
    expect(s.hasTimer()).toBe(false);
  });

  it('clears the map and the timer when turned off', () => {
    const s = setup();
    s.pending.setOn(true);
    s.pending.start(s.slow);
    s.pending.setOn(false);
    expect(s.hasTimer()).toBe(false);
    s.pending.setOn(true);
    s.pending.end(s.slow);
    expect(s.emit).not.toHaveBeenCalled();
    expect(s.pending.get(s.slow)).toBe(false);
  });

  it('annotates pendingSince after 500 ms and pending for an untracked activating element', () => {
    const s = setup();
    s.pending.setOn(true);
    s.pending.start(s.slow);
    const young = node();
    s.pending.annotate(s.slow, young);
    expect(young.pendingSince).toBeUndefined();
    s.advance(600);
    const old = node();
    s.pending.annotate(s.slow, old);
    expect(old.pendingSince).toBe(1000);
    s.shell.state = 1;
    const untracked = node();
    s.pending.annotate(s.shell, untracked);
    expect(untracked).toMatchObject({ pending: true });
    expect(untracked.pendingSince).toBeUndefined();
    const idle = node();
    s.pending.annotate(s.app, idle);
    expect(idle.pending).toBeUndefined();
  });

  it('names the deepest pending descendant', () => {
    const s = setup();
    s.pending.setOn(true);
    s.pending.start(s.app);
    s.pending.start(s.shell);
    s.pending.start(s.slow);
    s.advance(600);
    expect(s.pending.get(s.app)).toEqual({ since: 1000, waitingFor: { componentId: 'aui-3', name: 'slow-panel' } });
    expect(s.pending.get(s.slow)).toEqual({ since: 1000 });
    s.pending.end(s.slow);
    expect(s.pending.get(s.slow)).toBe(false);
  });
});
