import { describe, it, expect, mock, beforeEach, afterEach, spyOn } from 'bun:test';
import { createUpdateHighlighter } from '@/hook/updates';
import { createBindingOwners } from '@/hook/binding-owners';
import { walkControllers } from '@/hook/tree';
import { createProfiler } from '@/hook/profiler';
import type { ProfileSnapshotV3, UpdateCause } from '@/shared/types';

// Fresh mangled-shaped classes per test: patches stay on prototypes for good
function classes() {
  class C {
    children: C[] = [];
    bindings: object[] = [];
    viewModel: any = {};
    state = 2;
    definition: { name: string; isTemplateController?: boolean };
    constructor(public vmKind: string, name: string, public parent: C | null = null, isTemplateController = false) {
      this.definition = { name, isTemplateController };
      parent?.children.push(this);
    }
  }
  class Base {
    writes: unknown[] = [];
    updateTarget(value: unknown) {
      this.writes.push(value);
      return 'written';
    }
  }
  class Mid extends Base {}
  class B extends Mid {
    constructor(public o: C) {
      super();
    }
  }
  return { C, Base, B };
}

function clock() {
  let t = 0;
  let timers: Array<{ at: number; fn: () => void; id: number }> = [];
  let frames: Array<{ fn: () => void; id: number }> = [];
  let nextId = 1;
  return {
    now: () => t,
    setTimeout: (fn: () => void, ms: number) => {
      const id = nextId++;
      timers.push({ at: t + ms, fn, id });
      return id;
    },
    clearTimeout: (id: number) => {
      timers = timers.filter((x) => x.id !== id);
    },
    raf: mock((fn: () => void) => {
      const id = nextId++;
      frames.push({ fn, id });
      return id;
    }),
    cancelRaf: (id: number) => {
      frames = frames.filter((f) => f.id !== id);
    },
    frame() {
      const run = frames;
      frames = [];
      run.forEach((f) => f.fn());
    },
    advance(ms: number) {
      const end = t + ms;
      for (;;) {
        const due = timers.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0];
        if (!due) break;
        timers = timers.filter((x) => x !== due);
        t = due.at;
        due.fn();
      }
      t = end;
    },
    pendingFrames: () => frames.length,
  };
}

const RECT = { x: 10, y: 20, width: 200, height: 50, left: 10, top: 20, right: 210, bottom: 70 } as DOMRect;

function setup(opts: { noBindings?: boolean; rectOf?: (c: any) => DOMRect | null; live?: (id: string) => boolean; cause?: () => UpdateCause | undefined; track?: { on: boolean; now(): number; span: (...args: any[]) => void }; secret?: () => RegExp | null } = {}) {
  const { C, Base, B } = classes();
  const app = new C('customElement', 'app');
  const ifAttr = new C('customAttribute', 'if', app, true);
  const view = new C('synthetic', '', ifAttr);
  ifAttr.viewModel = { view };
  const counter = new C('customElement', 'counter', app);
  const counterBinding = new B(counter);
  const viewBinding = new B(view);
  if (!opts.noBindings) {
    counter.bindings = [counterBinding];
    view.bindings = [viewBinding];
  }
  const ids = new Map<unknown, string>();
  const getInstanceId = (c: unknown) => {
    if (!ids.has(c)) ids.set(c, `aui-${ids.size + 1}`);
    return ids.get(c)!;
  };
  const owners = createBindingOwners({ walk: walkControllers });
  const ownerOf = mock(owners.ownerOf);
  const index = mock(owners.index);
  const c = clock();
  const emit = mock((_kind: string, _payload: unknown) => {});
  const rectOf = mock(opts.rectOf ?? (() => RECT));
  const hl = createUpdateHighlighter({
    owners: { ...owners, ownerOf, index },
    getRoots: () => [app],
    getInstanceId,
    emit,
    raf: c.raf,
    cancelRaf: c.cancelRaf,
    now: c.now,
    setTimeout: c.setTimeout,
    clearTimeout: c.clearTimeout,
    rectOf,
    isV1: () => false,
    stamp: () => 1000 + c.now(),
    unparse: (ast: any) => ast?.text,
    isLive: opts.live,
    cause: opts.cause,
    track: opts.track,
    secret: opts.secret,
  });
  return { C, Base, B, app, view, counter, counterBinding, viewBinding, getInstanceId, ownerOf, index, c, emit, rectOf, hl };
}

const hostEl = () => document.querySelector('au-devtools-updates');

afterEach(() => {
  hostEl()?.remove();
});

describe('update highlighter', () => {
  describe('over a modal dialog', () => {
    const proto = HTMLElement.prototype as any;
    let shows: number;
    let modals: Element[];

    beforeEach(() => {
      shows = 0;
      modals = [];
      proto.showPopover = () => shows++;
      proto.hidePopover = () => {};
      const queryAll = document.querySelectorAll;
      (document as any).querySelectorAll = (selector: string) => (selector === 'dialog:modal' ? modals : queryAll.call(document, selector));
    });

    afterEach(() => {
      delete (document as any).querySelectorAll;
      delete proto.showPopover;
      delete proto.hidePopover;
    });

    const update = (s: ReturnType<typeof setup>) => {
      s.counterBinding.updateTarget(1);
      s.c.frame();
      return shows;
    };

    it('shows the host again once per newly opened dialog and leaves it under html', () => {
      const s = setup();
      s.hl.enable(true);
      expect([update(s), update(s)]).toEqual([1, 1]);
      modals = [document.createElement('dialog')];
      expect([update(s), update(s)]).toEqual([2, 2]);
      modals = [...modals, document.createElement('dialog')];
      expect(update(s)).toBe(3);
      modals = [modals[0]];
      expect(update(s)).toBe(3);
      expect(hostEl()!.parentElement!.localName).toBe('html');
      s.hl.enable(false);
    });

    it('leaves a host the page removed alone until the next box', () => {
      let rect: DOMRect | null = RECT;
      const s = setup({ rectOf: () => rect });
      s.hl.enable(true);
      update(s);
      hostEl()!.remove();
      modals = [document.createElement('dialog')];
      rect = null;
      expect(update(s)).toBe(1);
      s.hl.enable(false);
    });

    it('draws as before on a page without popovers', () => {
      delete proto.showPopover;
      const s = setup();
      s.hl.enable(true);
      update(s);
      expect(s.hl.flashes().length).toBe(1);
      expect([shows, hostEl()!.hasAttribute('popover')]).toEqual([0, false]);
      s.hl.enable(false);
    });
  });

  it('does only a flag check while off', () => {
    const s = setup();
    s.hl.enable(true);
    s.hl.enable(false);
    for (let i = 0; i < 1000; i++) s.counterBinding.updateTarget(i);
    expect(s.counterBinding.writes.length).toBe(1000);
    expect(s.c.raf).not.toHaveBeenCalled();
    expect(s.ownerOf).not.toHaveBeenCalled();
    expect(s.hl.counts()).toEqual({});
  });

  it('patches the prototype that owns updateTarget once, found by walk', () => {
    const s = setup();
    const original = s.Base.prototype.updateTarget;
    expect(s.hl.enable(true)).toEqual({ enabled: true, status: 'ok' });
    const patched = s.Base.prototype.updateTarget;
    expect(patched).not.toBe(original);
    s.hl.enable(false);
    s.hl.enable(true);
    expect(s.Base.prototype.updateTarget).toBe(patched);
    expect(Object.prototype.hasOwnProperty.call(s.B.prototype, 'updateTarget')).toBe(false);
    expect(s.counterBinding.updateTarget(1)).toBe('written');
  });

  it('is pending until bindings exist, then patches on a tree change', () => {
    const s = setup({ noBindings: true });
    const original = s.Base.prototype.updateTarget;
    expect(s.hl.enable(true)).toEqual({ enabled: true, status: 'pending' });
    expect(s.Base.prototype.updateTarget).toBe(original);
    s.counter.bindings = [s.counterBinding];
    s.hl.onTreeChanged();
    expect(s.Base.prototype.updateTarget).not.toBe(original);
    s.counterBinding.updateTarget(1);
    expect(s.hl.counts()).toEqual({ [s.getInstanceId(s.counter)]: 1 });
  });

  it('patches only the added controllers when a tree change lists them, without indexing the app', () => {
    const s = setup({ noBindings: true });
    s.hl.enable(true);
    const late = new s.C('customElement', 'late', s.app);
    const binding = new s.B(late);
    late.bindings = [binding];
    const original = s.Base.prototype.updateTarget;
    s.index.mockClear();
    s.hl.onTreeChanged([late]);

    expect(s.index).not.toHaveBeenCalled();
    expect(s.Base.prototype.updateTarget).not.toBe(original);
    binding.updateTarget(1);
    expect(s.hl.counts()).toEqual({ [s.getInstanceId(late)]: 1 });
  });

  it('skips owners that are still activating', () => {
    const s = setup();
    s.hl.enable(true);
    s.counter.state = 1;
    s.counterBinding.updateTarget(1);
    expect(s.hl.counts()).toEqual({});
    expect(s.c.raf).not.toHaveBeenCalled();
  });

  it('does not count a binding that feeds a template controller (if.bind, repeat.for)', () => {
    const s = setup();
    s.hl.enable(true);
    const ifAttr = s.app.children[0];
    const ifBinding: any = new s.B(s.app);
    ifBinding.target = { $controller: ifAttr };
    ifBinding.updateTarget(false);
    expect(s.hl.counts()).toEqual({});
    const childBinding: any = new s.B(s.app);
    childBinding.target = { $controller: s.counter };
    childBinding.updateTarget(1);
    expect(s.hl.counts()).toEqual({ [s.getInstanceId(s.app)]: 1 });
  });

  it('counts a synthetic view on its custom element', () => {
    const s = setup();
    s.hl.enable(true);
    s.viewBinding.updateTarget('x');
    expect(s.hl.counts()).toEqual({ [s.getInstanceId(s.app)]: 1 });
  });

  it('uses the fallback owner for a binding created after the walk', () => {
    const s = setup();
    s.hl.enable(true);
    const late = new s.B(s.counter);
    late.updateTarget(1);
    expect(s.hl.counts()).toEqual({ [s.getInstanceId(s.counter)]: 1 });
  });

  it('coalesces one frame into one box without reading rects in updateTarget', () => {
    const s = setup();
    s.hl.enable(true);
    for (let i = 0; i < 100; i++) s.counterBinding.updateTarget(i);
    expect(s.rectOf).not.toHaveBeenCalled();
    expect(s.c.raf).toHaveBeenCalledTimes(1);
    s.c.frame();
    const flashes = s.hl.flashes();
    expect(flashes).toEqual([{ componentId: s.getInstanceId(s.counter), name: 'counter', count: 100, className: 'box hotter', rect: { x: 10, y: 20, width: 200, height: 50 } }]);
  });

  it('restarts the box timer instead of stacking', () => {
    const s = setup();
    s.hl.enable(true);
    s.counterBinding.updateTarget(1);
    s.c.frame();
    s.c.advance(400);
    s.counterBinding.updateTarget(2);
    s.c.frame();
    expect(s.hl.flashes().length).toBe(1);
    expect(s.hl.flashes()[0].count).toBe(2);
    s.c.advance(500);
    expect(s.hl.flashes().length).toBe(1);
    s.c.advance(200);
    expect(s.hl.flashes()).toEqual([]);
  });

  it('draws at most 50 boxes, highest counts first, and keeps every count', () => {
    const s = setup();
    s.hl.enable(true);
    const bindings = Array.from({ length: 60 }, (_, i) => {
      const owner = new s.C('customElement', `c${i}`, s.app);
      return { owner, binding: new s.B(owner) };
    });
    bindings.forEach(({ binding }, i) => {
      for (let n = 0; n <= i; n++) binding.updateTarget(n);
    });
    s.c.frame();
    const flashes = s.hl.flashes();
    expect(flashes.length).toBe(50);
    expect(Math.min(...flashes.map((f) => f.count))).toBe(11);
    expect(Object.keys(s.hl.counts()).length).toBe(60);
  });

  it('skips zero-size rects', () => {
    const s = setup({ rectOf: () => ({ ...RECT, width: 0, height: 0 }) as DOMRect });
    s.hl.enable(true);
    s.counterBinding.updateTarget(1);
    s.c.frame();
    expect(s.hl.flashes()).toEqual([]);
    expect(s.hl.counts()).toEqual({ [s.getInstanceId(s.counter)]: 1 });
  });

  it('labels only boxes of at least 40x20', () => {
    const s = setup({ rectOf: (c) => (c.definition.name === 'app' ? RECT : ({ ...RECT, width: 30, height: 10 }) as DOMRect) });
    s.hl.enable(true);
    s.viewBinding.updateTarget(1);
    s.counterBinding.updateTarget(1);
    s.c.frame();
    const labels = Array.from(s.hl.root()!.querySelectorAll('.label')).map((l) => l.textContent);
    expect(labels).toEqual(['app ×1']);
    expect(s.hl.root()!.querySelectorAll('.box').length).toBe(2);
  });

  it('strengthens the box with the updates inside its lifetime', () => {
    const s = setup();
    s.hl.enable(true);
    s.viewBinding.updateTarget(1);
    for (let i = 0; i < 12; i++) s.counterBinding.updateTarget(i);
    s.c.frame();
    const classesOf = () => Array.from(s.hl.root()!.querySelectorAll('.box')).map((b) => `${b.className} ${b.textContent}`);
    expect(classesOf()).toEqual(['box hotter counter ×12', 'box app ×1']);
    s.c.advance(1000);
    for (let i = 0; i < 5; i++) s.counterBinding.updateTarget(i);
    s.c.frame();
    expect(classesOf()).toEqual(['box hot counter ×17']);
  });

  it('pushes one update-counts event with totals per frame', () => {
    const s = setup();
    s.hl.enable(true);
    s.counterBinding.updateTarget(1);
    s.counterBinding.updateTarget(2);
    s.counterBinding.updateTarget(3);
    s.c.frame();
    const id = s.getInstanceId(s.counter);
    expect(s.emit.mock.calls).toEqual([['update-counts', { counts: { [id]: 3 }, last: { [id]: { target: '?', expression: '?', value: '3', previous: '2' } } }]]);
    expect(s.hl.counts()).toEqual({ [id]: 3 });
  });

  it('clears counts', () => {
    const s = setup();
    s.hl.enable(true);
    s.counterBinding.updateTarget(1);
    expect(s.hl.clear()).toBe(true);
    expect(s.hl.counts()).toEqual({});
  });

  it('drops counts of removed components', () => {
    const s = setup();
    s.hl.enable(true);
    s.counterBinding.updateTarget(1);
    s.hl.drop([s.getInstanceId(s.counter)]);
    expect(s.hl.counts()).toEqual({});
  });

  it('draws on its own host and removes it with the counts on disable', () => {
    const s = setup();
    s.hl.enable(true);
    s.counterBinding.updateTarget(1);
    s.c.frame();
    const host = hostEl()!;
    expect(host.getAttribute('aria-hidden')).toBe('true');
    expect(host.getAttribute('style')).toContain('pointer-events:none');
    expect(host.getAttribute('style')).toContain('z-index:2147483646');
    expect(host.parentNode).toBe(document.documentElement);
    s.counterBinding.updateTarget(2);
    expect(s.hl.enable(false)).toEqual({ enabled: false, status: 'ok' });
    expect(hostEl()).toBeNull();
    expect(s.hl.counts()).toEqual({});
    expect(s.c.pendingFrames()).toBe(0);
  });

  it('disables when DevTools closes', () => {
    const s = setup();
    s.hl.enable(true);
    s.hl.onDevtoolsClosed();
    s.counterBinding.updateTarget(1);
    expect(s.hl.counts()).toEqual({});
    expect(s.c.raf).not.toHaveBeenCalled();
  });

  it('counts and lists updates with the outline off, without a host, a box or a rect read', () => {
    const s = setup();
    const id = s.getInstanceId(s.counter);
    s.hl.enable(true, false);
    for (let i = 0; i < 3; i++) {
      s.counterBinding.updateTarget(i);
      s.c.frame();
    }
    expect(s.hl.counts()).toEqual({ [id]: 3 });
    expect((s.hl.recent(id) as unknown[]).length).toBe(3);
    expect(s.emit).toHaveBeenCalledTimes(3);
    expect(s.hl.flashes()).toEqual([]);
    expect(s.rectOf).not.toHaveBeenCalled();
    expect(hostEl()).toBeNull();
  });

  it('removes the host and boxes when the outline is switched off and keeps the counts', () => {
    const s = setup();
    const id = s.getInstanceId(s.counter);
    s.hl.enable(true);
    s.counterBinding.updateTarget(1);
    s.c.frame();
    expect(hostEl()).not.toBeNull();
    s.hl.enable(true, false);
    expect(hostEl()).toBeNull();
    expect(s.hl.flashes()).toEqual([]);
    expect(s.hl.counts()).toEqual({ [id]: 1 });
    s.hl.enable(true);
    s.counterBinding.updateTarget(2);
    s.c.frame();
    expect(s.hl.flashes().length).toBe(1);
  });
});

describe('recent updates', () => {
  const textBinding = (s: ReturnType<typeof setup>, text = 'value') => {
    const b: any = new s.B(s.counter);
    b.target = document.createTextNode('');
    b.ast = { text };
    return b;
  };

  it('keeps the last 20 per component while enabled, newest first', () => {
    const s = setup();
    s.hl.enable(true);
    const b = textBinding(s);
    for (let i = 0; i < 25; i++) {
      b.ast = { text: `e${i}` };
      b.updateTarget(i);
      s.c.advance(1);
    }
    const list = s.hl.recent(s.getInstanceId(s.counter)) as any[];
    expect(list.length).toBe(20);
    expect(list[0]).toEqual({ t: 1024, target: 'text', expression: 'e24', value: '24', previous: '23' });
    expect(list[19].t).toBe(1005);
  });

  it('keeps nothing while off', () => {
    const s = setup();
    textBinding(s).updateTarget(1);
    expect(s.hl.recent(s.getInstanceId(s.counter))).toEqual([]);
  });

  it('discards entries on drop, clear and disable', () => {
    const s = setup();
    const id = s.getInstanceId(s.counter);
    s.hl.enable(true);
    const b = textBinding(s);
    b.updateTarget(1);
    s.hl.drop([id]);
    expect(s.hl.recent(id)).toEqual([]);
    b.updateTarget(1);
    s.hl.clear();
    expect(s.hl.recent(id)).toEqual([]);
    b.updateTarget(1);
    s.hl.enable(false);
    expect(s.hl.recent(id)).toEqual([]);
  });

  it('describes text, element property, element attribute and child bindable targets', () => {
    const s = setup();
    s.hl.enable(true);
    textBinding(s).updateTarget(1);
    const input: any = new s.B(s.counter);
    input.target = document.createElement('input');
    input.targetProperty = 'value';
    input.ast = { text: 'user.name' };
    input.updateTarget(1);
    const attr: any = new s.B(s.counter);
    attr.target = document.createElement('div');
    attr.targetAttribute = 'aria-label';
    attr.ast = { text: 'label' };
    attr.updateTarget(1);
    const child: any = new s.B(s.counter);
    child.target = { $controller: { definition: { name: 'user-card' } } };
    child.targetProperty = 'user';
    child.ast = { text: 'selected' };
    child.updateTarget(1);
    const list = (s.hl.recent(s.getInstanceId(s.counter)) as any[]).map(({ target, expression }) => `${target} ← ${expression}`);
    expect(list).toEqual(['user-card.user ← selected', 'div.aria-label ← label', 'input.value ← user.name', 'text ← value']);
  });

  it('gives ? when unparse fails and cuts long expressions to 120 characters', () => {
    const s = setup();
    s.hl.enable(true);
    textBinding(s, 'x'.repeat(200)).updateTarget(1);
    const b = textBinding(s);
    b.ast = {
      get text() {
        throw new Error('odd ast');
      },
    };
    b.updateTarget(2);
    const [failed, long] = s.hl.recent(s.getInstanceId(s.counter)) as any[];
    expect(failed.expression).toBe('?');
    expect(long.expression.length).toBe(120);
    expect(long.expression.endsWith('…')).toBe(true);
  });

  it('skips a ring entry whose binding was collected', () => {
    const realWeakRef = (globalThis as any).WeakRef;
    const dead = new Set<object>();
    (globalThis as any).WeakRef = class {
      constructor(private target: object) {}
      deref() { return dead.has(this.target) ? undefined : this.target; }
    };
    try {
      const s = setup();
      s.hl.enable(true);
      const gone = textBinding(s, 'gone');
      gone.updateTarget(1);
      textBinding(s, 'kept').updateTarget(2);
      dead.add(gone);
      expect((s.hl.recent(s.getInstanceId(s.counter)) as any[]).map((u) => u.expression)).toEqual(['kept']);
    } finally {
      (globalThis as any).WeakRef = realWeakRef;
    }
  });

  it('reports gone for an unknown id', () => {
    expect(setup({ live: () => false }).hl.recent('aui-9')).toEqual({ error: 'gone' });
  });

  it('adds the newest update of the reported ids only to update-counts', () => {
    const s = setup();
    s.hl.enable(true);
    s.viewBinding.updateTarget(1);
    s.c.frame();
    textBinding(s, 'count').updateTarget(1);
    textBinding(s, 'value').updateTarget(2);
    s.c.frame();
    const [, payload] = s.emit.mock.calls[1] as [string, any];
    expect(payload.last).toEqual({ [s.getInstanceId(s.counter)]: { target: 'text', expression: 'value', value: '2' } });
  });

  it('keeps the value a binding wrote and the one it wrote before', () => {
    const s = setup();
    s.hl.enable(true);
    const b = textBinding(s, 'count');
    b.updateTarget(null);
    expect((s.hl.recent(s.getInstanceId(s.counter)) as any[])[0].value).toBe('null');
    b.updateTarget(3);
    b.updateTarget(4);
    s.c.frame();
    const id = s.getInstanceId(s.counter);
    const [newest, older, first] = s.hl.recent(id) as any[];
    expect(newest).toMatchObject({ value: '4', previous: '3' });
    expect(older).toMatchObject({ value: '3', previous: 'null' });
    expect('previous' in first).toBe(false);
    expect((s.emit.mock.calls[0] as [string, any])[1].last[id]).toEqual({ target: 'text', expression: 'count', value: '4', previous: '3' });
  });

  it('keeps strings cut to 200 and shows 60 characters, and no value for a write without an argument', () => {
    const s = setup();
    s.hl.enable(true);
    const b = textBinding(s, 'label');
    const long = 'x'.repeat(500);
    b.updateTarget(long);
    b.updateTarget();
    const [none, cut] = s.hl.recent(s.getInstanceId(s.counter)) as any[];
    expect(cut.value).toBe(`"${'x'.repeat(58)}…`);
    expect(cut.value.length).toBe(60);
    expect('value' in none || 'previous' in none).toBe(false);
  });

  describe('the first write', () => {
    const first = (target: unknown, targetProperty: string | undefined, written: unknown, more: object = {}) => {
      const s = setup();
      s.hl.enable(true);
      const b: any = Object.assign(new s.B(s.counter), { target, targetProperty, ast: { text: 'x' } }, more);
      b.updateTarget(written);
      return (s.hl.recent(s.getInstanceId(s.counter)) as any[])[0];
    };
    const element = (tag: string, props: object = {}) => Object.assign(document.createElement(tag), props);

    it('reads the old value from a text node, alike for a text and a number', () => {
      expect(first(document.createTextNode('3'), undefined, 1)).toMatchObject({ value: '1', previous: '3' });
      expect(first(document.createTextNode('3'), undefined, '1')).toMatchObject({ value: '"1"', previous: '"3"' });
      expect(first(document.createTextNode('x'.repeat(500)), undefined, 1).previous).toBe(`${'x'.repeat(59)}…`);
    });

    it('reads a property of an element, not its older attribute', () => {
      const input = element('input') as HTMLInputElement;
      input.setAttribute('value', 'from the template');
      input.value = 'typed';
      expect(first(input, 'value', 'new')).toMatchObject({ value: '"new"', previous: '"typed"' });
      const button = element('button', { disabled: true });
      expect(first(button, 'disabled', false)).toMatchObject({ value: 'false', previous: 'true' });
      expect(first(element('input', { type: 'checkbox', checked: true }), 'checked', false)).toMatchObject({ value: 'false', previous: 'true' });
    });

    it('reads an attribute that is no property', () => {
      const div = element('div');
      div.setAttribute('aria-label', 'Old');
      expect(first(div, 'aria-label', 'New')).toMatchObject({ value: '"New"', previous: '"Old"' });
    });

    it('has none where it is not sure', () => {
      const none = (entry: any) => expect([entry.value !== undefined, 'previous' in entry]).toEqual([true, false]);
      none(first(document.createTextNode(''), undefined, 1));
      none(first(element('input', { type: 'radio', checked: true }), 'checked', 'red'));
      none(first(element('div'), 'data-id', 'a'));
      none(first(element('div'), 'style', { color: 'red' }));
      none(first(element('div'), 'hidden', true, { targetAttribute: 'class' }));
      none(first(undefined, undefined, 1));
      const run = mock(() => 'old');
      const card = document.createElement('x-card');
      Object.setPrototypeOf(card, Object.create(Object.getPrototypeOf(card), { label: { get: run } }));
      none(first(card, 'label', 'new'));
      expect(run).not.toHaveBeenCalled();
    });

    it('has none where the target already holds what is written, as after typing into a two-way field', () => {
      const none = (entry: any) => expect([entry.value !== undefined, 'previous' in entry]).toEqual([true, false]);
      none(first(element('input', { value: 'typed' }), 'value', 'typed'));
      none(first(element('input', { value: '5' }), 'value', 5));
      none(first(element('input', { value: '1.50' }), 'value', 1.5));
      none(first(element('input', { type: 'checkbox', checked: true }), 'checked', true));
      none(first(Object.assign(element('div'), { amount: NaN }), 'amount', NaN));
      none(first(document.createTextNode('NaN'), undefined, NaN));
      none(first(document.createTextNode('true'), undefined, true));
      none(first({ $controller: { definition: { name: 'user-card' } }, count: 3 }, 'count', 3));
    });

    it('has none for an object, whose text in the page says nothing, and runs no code of it', () => {
      const run = mock(() => 'Red');
      const entry = first(element('input', { value: 'Red' }), 'value', { toString: run, valueOf: run });
      expect([entry.value !== undefined, 'previous' in entry]).toEqual([true, false]);
      expect(run).not.toHaveBeenCalled();
    });

    it('reads a bindable without a getter of the app', () => {
      const $controller = { definition: { name: 'user-card' } };
      expect(first({ $controller, count: 3 }, 'count', 1)).toMatchObject({ target: 'user-card.count', value: '1', previous: '3' });
      expect(first({ $controller, count: undefined }, 'count', 1)).toMatchObject({ value: '1', previous: 'undefined' });
      expect(first({ $controller, label: '3' }, 'label', 1)).toMatchObject({ previous: '"3"' });
      const run = mock(() => 3);
      expect('previous' in first(Object.defineProperty({ $controller }, 'count', { get: run }), 'count', 1)).toBe(false);
      expect(run).not.toHaveBeenCalled();
    });

    it('takes the old value of an @observable, of a property that Aurelia 1 observes and of a default on the prototype', () => {
      const $controller = { definition: { name: 'user-card' } };
      const run = mock(() => 'from a getter');
      const v2 = Object.defineProperty({}, 'count', { get: Object.assign(run, { getObserver: run }), set() {} });
      const v1 = Object.defineProperties({}, { _count: { value: undefined }, count: { get: Object.assign(mock(run), { dependencies: ['_count'] }), set() {} } });
      const hidden = Object.defineProperty(Object.assign(Object.create(v1), { $controller }), '_count', { value: 3 });
      const observed = Object.defineProperty({ $controller, __observers__: { count: { currentValue: 3 } } }, 'count', { get: run });
      expect(first(Object.assign(Object.create(v2), { $controller, $observers: { count: { getValue: () => 3 } } }), 'count', 1)).toMatchObject({ value: '1', previous: '3' });
      expect(first(hidden, 'count', 1)).toMatchObject({ value: '1', previous: '3' });
      expect(first(observed, 'count', 1)).toMatchObject({ value: '1', previous: '3' });
      expect(first(Object.assign(Object.create({ count: 3 }), { $controller }), 'count', 1)).toMatchObject({ value: '1', previous: '3' });
      for (const proto of [v2, v1]) expect('previous' in first(Object.assign(Object.create(proto), { $controller }), 'count', 1)).toBe(false);
      expect(run).not.toHaveBeenCalled();
    });

    it('reads what an attribute interpolation left before', () => {
      const span = element('span', { title: 'Doubled: 2' });
      const s = setup();
      s.hl.enable(true);
      const b: any = Object.assign(new s.B(s.counter), { target: span, targetProperty: 'title', partBindings: [{}], ast: { text: 'x' }, writes: { push: () => (span.title = 'Doubled: 4') } });
      b.updateTarget();
      expect((s.hl.recent(s.getInstanceId(s.counter)) as any[])[0]).toMatchObject({ value: '"Doubled: 4"', previous: '"Doubled: 2"' });
    });
  });

  describe('a write without an argument', () => {
    const interpolation = (s: ReturnType<typeof setup>, target: object, name: string, write: (count: number) => void) => {
      const b: any = new s.B(s.counter);
      let count = 0;
      Object.assign(b, { target, targetProperty: name, partBindings: [{}], ast: { text: 'Doubled: ${doubled}' }, writes: { push: () => write((count += 2)) } });
      s.hl.enable(true);
      return { write: () => b.updateTarget(), newest: () => (s.hl.recent(s.getInstanceId(s.counter)) as any[])[0] };
    };

    it('keeps what the attribute interpolation left on the element, with the one before', () => {
      const s = setup();
      const span = document.createElement('span');
      span.title = 'Doubled: 0';
      const b = interpolation(s, span, 'title', (n) => (span.title = `Doubled: ${n}`));
      b.write();
      expect(b.newest()).toEqual({ t: 1000, target: 'span.title', expression: 'Doubled: ${doubled}', value: '"Doubled: 2"', previous: '"Doubled: 0"' });
      b.write();
      expect(b.newest()).toMatchObject({ value: '"Doubled: 4"', previous: '"Doubled: 2"' });
      expect(s.hl.counts()).toEqual({ [s.getInstanceId(s.counter)]: 2 });
    });

    it('reads a property that has no attribute, and a class through its attribute', () => {
      const s = setup();
      const input = document.createElement('input');
      const b = interpolation(s, input, 'value', (n) => (input.value = `v${n}`));
      b.write();
      expect(b.newest().value).toBe('"v2"');
      const div = document.createElement('div');
      const c = interpolation(s, div, 'class', (n) => (div.className = `row r${n}`));
      c.write();
      expect(c.newest().value).toBe('"row r2"');
    });

    it('reads the value of a bindable that Aurelia observes, and runs no getter of the app', () => {
      const s = setup();
      const $controller = { definition: { name: 'user-card' } };
      let stored: unknown;
      const observed = Object.defineProperty({ $controller, $observers: { label: { getValue: () => stored } } }, 'label', { get: Object.assign(() => stored, { getObserver() {} }), configurable: true });
      const b = interpolation(s, observed, 'label', (n) => (stored = `Hi ${n}`));
      b.write();
      expect(b.newest()).toMatchObject({ target: 'user-card.label', value: '"Hi 2"' });

      const reads: string[] = [];
      const getter = (name: string) => () => reads.push(name);
      const computed = Object.defineProperty({ $controller, $observers: { label: { $get: getter('$get'), getValue: getter('getValue'), handleChange() {} } } }, 'label', { get: Object.assign(getter('computed'), { getObserver: getter('getObserver') }) });
      const own = Object.defineProperty({ $controller }, 'label', { get: getter('own') });
      const inherited = Object.assign(Object.create(Object.defineProperty({}, 'label', { get: getter('inherited') })), { $controller });
      const webComponent = Object.assign(document.createElement('x-card'));
      Object.setPrototypeOf(webComponent, Object.create(Object.getPrototypeOf(webComponent), { label: { get: getter('web component') } }));
      for (const target of [computed, own, inherited, webComponent]) {
        const other = interpolation(s, target, 'label', () => {});
        other.write();
        expect('value' in other.newest()).toBe(false);
      }
      expect(reads).toEqual([]);
    });

    it('keeps the page\'s write when the read fails, and keeps each result when one write makes another', () => {
      const s = setup();
      const span = document.createElement('span');
      const broken = interpolation(s, span, 'title', () => (span.getAttribute = () => { throw new Error('odd element'); }));
      expect(() => broken.write()).not.toThrow();
      expect('value' in broken.newest()).toBe(false);

      const inner = document.createElement('i');
      const outer = document.createElement('b');
      const child = interpolation(s, inner, 'title', () => (inner.title = 'inner'));
      const parent = interpolation(s, outer, 'title', () => (child.write(), (outer.title = 'outer')));
      parent.write();
      const [first, second] = s.hl.recent(s.getInstanceId(s.counter)) as any[];
      expect([first.target, first.value, second.target, second.value]).toEqual(['i.title', '"inner"', 'b.title', '"outer"']);
    });
  });

  it('gives the updates of one cause the time of its first write', () => {
    let held: UpdateCause | undefined = { label: 'click button.save' };
    const s = setup({ cause: () => held });
    s.hl.enable(true);
    const b = textBinding(s, 'value');
    const write = () => (b.updateTarget(1), s.c.advance(1));
    write();
    write();
    held = { label: 'click button.save' };
    write();
    held = undefined;
    write();
    write();
    expect((s.hl.recent(s.getInstanceId(s.counter)) as any[]).map((u) => u.t)).toEqual([1004, 1003, 1002, 1000, 1000]);
  });

  function withDying(run: (dead: Set<object>) => void) {
    const realWeakRef = (globalThis as any).WeakRef;
    const dead = new Set<object>();
    (globalThis as any).WeakRef = class {
      constructor(private target: object) {}
      deref() { return dead.has(this.target) ? undefined : this.target; }
    };
    try {
      run(dead);
    } finally {
      (globalThis as any).WeakRef = realWeakRef;
    }
  }

  it('previews a collected object as (gone)', () => {
    withDying((dead) => {
      const s = setup();
      s.hl.enable(true);
      const user = { name: 'Ann' };
      textBinding(s, 'user').updateTarget(user);
      const id = s.getInstanceId(s.counter);
      expect((s.hl.recent(id) as any[])[0].value).toBe('{name: "Ann"}');
      dead.add(user);
      expect((s.hl.recent(id) as any[])[0].value).toBe('(gone)');
    });
  });

  it('leaves out an old object that was collected, in the list, the push and the Performance track', () => {
    withDying((dead) => {
      const track = { on: true, now: () => 7, span: mock((..._args: any[]) => {}) };
      const s = setup({ track });
      s.hl.enable(true);
      const id = s.getInstanceId(s.counter);
      const b = textBinding(s, 'user');
      const user = { name: 'Ann' };
      b.updateTarget(user);
      b.updateTarget('x');
      expect((s.hl.recent(id) as any[])[0].previous).toBe('{name: "Ann"}');
      dead.add(user);
      s.c.frame();
      expect((s.hl.recent(id) as any[])[0]).toEqual({ t: 1000, target: 'text', expression: 'user', value: '"x"' });
      expect((s.emit.mock.calls[0] as [string, any])[1].last[id]).toEqual({ target: 'text', expression: 'user', value: '"x"' });
      expect(track.span.mock.calls[0][4].properties).toMatchObject({ '1. user in text': '(gone)', '2. user in text': '"x"' });
    });
  });

  it('leaves out an old value that is the written one, and keeps one that only looks like it', () => {
    const s = setup();
    s.hl.enable(true);
    const id = s.getInstanceId(s.counter);
    const b = textBinding(s, 'count');
    const list = [1, 2, 3];
    const shown = (...written: unknown[]) => {
      s.hl.clear();
      written.forEach((value) => b.updateTarget(value));
      const { value, previous } = (s.hl.recent(id) as any[])[0];
      return [previous, value];
    };
    expect(shown(NaN, NaN)).toEqual([undefined, 'NaN']);
    expect(shown(3, NaN)).toEqual(['3', 'NaN']);
    expect(shown(NaN, 3)).toEqual(['NaN', '3']);
    expect(shown(0, -0)).toEqual([undefined, '0']);
    expect(shown(list, list)).toEqual([undefined, expect.stringMatching(/^Array\(3\)/)]);
    expect(shown(list, [...list])).toEqual([expect.stringMatching(/^Array\(3\)/), expect.stringMatching(/^Array\(3\)/)]);
    expect(shown('1', 1)).toEqual(['"1"', '1']);
    expect(shown(undefined, 1)).toEqual(['undefined', '1']);
  });

  it('forgets the previous value on clear and disable', () => {
    const s = setup();
    s.hl.enable(true);
    const b = textBinding(s, 'count');
    const id = s.getInstanceId(s.counter);
    b.updateTarget(1);
    s.hl.clear();
    b.updateTarget(2);
    expect('previous' in (s.hl.recent(id) as any[])[0]).toBe(false);
    s.hl.enable(false);
    s.hl.enable(true);
    b.updateTarget(3);
    expect('previous' in (s.hl.recent(id) as any[])[0]).toBe(false);
  });

  it('keeps the cause held at the write in recent updates and in update-counts last', () => {
    let held: UpdateCause | undefined = { rowId: 'tl-4', label: 'click button.save' };
    const s = setup({ cause: () => held });
    s.hl.enable(true);
    const id = s.getInstanceId(s.counter);
    textBinding(s, 'value').updateTarget(1);
    held = undefined;
    textBinding(s, 'count').updateTarget(2);
    held = { rowId: 'tl-4', label: 'click button.save' };
    textBinding(s, 'label').updateTarget(3);
    s.c.frame();
    const [newest, plain, caused] = s.hl.recent(id) as any[];
    expect(caused.cause).toEqual({ rowId: 'tl-4', label: 'click button.save' });
    expect('cause' in plain).toBe(false);
    expect(newest.cause).toEqual(held);
    expect((s.emit.mock.calls[0] as [string, any])[1].last[id]).toEqual({ target: 'text', expression: 'label', value: '3', cause: held });
  });
});

describe('update timing for the profiler', () => {
  function profiled() {
    const s = setup();
    const profiler = createProfiler({
      now: s.c.now,
      setTimeout: () => 0,
      isV1: () => false,
      getInstanceId: s.getInstanceId,
      componentOf: s.hl.ownerComponent,
      onChange: (on) => s.hl.profile(on ? profiler : null),
    });
    return { ...s, profiler };
  }

  it('adds count and time to the owning component while profiling', () => {
    const s = profiled();
    s.profiler.start();
    s.counterBinding.updateTarget(1);
    s.viewBinding.updateTarget(2);
    s.counterBinding.updateTarget(3);
    const updates = (s.profiler.stop() as ProfileSnapshotV3).activities[0].spans;
    expect(updates.map((u) => [u.kind, u.name, u.count])).toEqual([['update', 'counter', 2], ['update', 'app', 1]]);
    expect(updates.every((u) => u.end >= u.start)).toBe(true);
    expect(s.counterBinding.writes).toEqual([1, 3]);
  });

  it('does no timing and draws nothing once profiling stops', () => {
    const s = profiled();
    s.profiler.start();
    s.profiler.stop();
    const begin = spyOn(s.profiler, 'begin');
    for (let i = 0; i < 1000; i++) s.counterBinding.updateTarget(i);
    expect(begin).not.toHaveBeenCalled();
    expect(s.c.raf).not.toHaveBeenCalled();
  });
});

describe('updates on the Performance track', () => {
  const trackSpy = (on = true) => ({ on, now: () => 7, span: mock((..._args: any[]) => {}) });
  const entries = (track: ReturnType<typeof trackSpy>) => track.span.mock.calls.filter((c) => c[0] === 'Updates').map((c) => ({ name: c[1], start: c[2], end: c[3], ...c[4] }));

  it('emits one entry per updated component with old and new values', () => {
    const track = trackSpy();
    const s = setup({ track, cause: () => ({ rowId: 'tl-1', label: 'click button.increment' }) });
    (s.counterBinding as any).ast = { text: 'count' };
    s.hl.enable(true);
    s.counterBinding.updateTarget(1);
    s.c.frame();
    s.counterBinding.updateTarget(2);
    s.c.frame();
    const last = entries(track).at(-1)!;
    expect(last.name).toBe('counter ×1');
    expect([last.start, last.end]).toEqual([7, 7]);
    expect(last.tooltip).toBe('counter ×1');
    expect(last.properties).toEqual({ component: 'counter', id: s.getInstanceId(s.counter), cause: 'click button.increment', '1. count in ?': '1 → 2' });
  });

  it('emits nothing while the Performance setting is off or Track updates is off', () => {
    const track = trackSpy(false);
    const s = setup({ track });
    s.hl.enable(true);
    s.counterBinding.updateTarget(1);
    s.c.frame();
    track.on = true;
    s.hl.enable(false);
    s.counterBinding.updateTarget(2);
    s.c.frame();
    expect(track.span).not.toHaveBeenCalled();
  });

  it('lists the last 10 writes of the frame, numbered, newest last', () => {
    const track = trackSpy();
    const s = setup({ track });
    s.hl.enable(true);
    for (let i = 1; i <= 15; i++) s.counterBinding.updateTarget(i);
    s.c.frame();
    const [entry] = entries(track);
    expect(entry.name).toBe('counter ×15');
    expect(Object.keys(entry.properties).slice(2)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `${n}. ? in ?`));
    expect(Object.values(entry.properties).slice(2)).toEqual([5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((n) => `${n} → ${n + 1}`));
  });

  it('hides the values of a write whose expression or target names a Hide values key', () => {
    const track = trackSpy();
    const s = setup({ track, secret: () => /password/i });
    (s.counterBinding as any).ast = { text: 'user.password' };
    s.hl.enable(true);
    s.counterBinding.updateTarget('abc');
    s.c.frame();
    const [entry] = entries(track);
    expect(entry.properties['1. user.password in ?']).toBe('[hidden]');
    expect(JSON.stringify(entry)).not.toContain('abc');
    (s.counterBinding as any).ast = { text: `${'x'.repeat(130)}.password` };
    s.counterBinding.updateTarget('abc');
    s.c.frame();
    expect(JSON.stringify(entries(track).at(-1))).not.toContain('abc');
  });
});

describe('write time on outlines', () => {
  function timed(record: boolean, took = [0.3, 0.2]) {
    const s = setup();
    const profiler = createProfiler({ now: s.c.now, setTimeout: () => 0, isV1: () => false, getInstanceId: s.getInstanceId, componentOf: s.hl.ownerComponent, onChange: (on) => s.hl.profile(on ? profiler : null) });
    (s.counterBinding as any).writes = { push: () => s.c.advance(took.shift() ?? 0) };
    s.hl.enable(true);
    if (record) profiler.start();
    s.counterBinding.updateTarget(1);
    s.counterBinding.updateTarget(2);
    s.c.frame();
    const labels = Array.from(s.hl.root()!.querySelectorAll('.label')).map((l) => l.textContent);
    profiler.stop();
    return labels;
  }

  it('adds the summed write time while the Profiler records', () => {
    expect(timed(true)).toEqual(['counter ×2 · 0.5 ms']);
  });

  it('hides a write time that rounds to 0.0 ms', () => {
    expect(timed(true, [0.01, 0.02])).toEqual(['counter ×2']);
  });

  it('keeps the label without a recording', () => {
    expect(timed(false)).toEqual(['counter ×2']);
  });
});
