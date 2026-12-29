import { describe, it, expect, mock, afterEach } from 'bun:test';
import { createUpdateHighlighter } from '@/hook/updates';
import { createProfiler } from '@/hook/profiler';
import type { ProfileSnapshotV3 } from '@/shared/types';
import { createBindingOwners } from '@/hook/binding-owners';
import { walkControllers } from '@/hook/tree';

// Aurelia 1 shapes (aurelia-templating Controller and View, aurelia-binding Binding) under mangled class names
function fakes() {
  class q {
    isAttached = true;
    view: any = null;
    boundProperties: any[] = [];
    container: any = {};
    viewModel: any = {};
    constructor(public behavior: any) {}
  }
  class w {
    controller: any = null;
    isAttached = true;
    constructor(
      public bindings: any[] = [],
      public controllers: any[] = [],
    ) {}
  }
  class e {
    writes: unknown[] = [];
    updateTarget(value: unknown) {
      this.writes.push(value);
    }
  }
  class r extends e {
    constructor(
      public target: any,
      public targetProperty: string,
      public sourceExpression: any,
    ) {
      super();
    }
    call() {
      this.updateTarget(this.sourceExpression.value);
    }
  }
  const expr = (text: string) => ({ value: 1, toString: () => text });
  const element = (name: string) => new q({ elementName: name });

  const app = element('app');
  const counter = element('counter');
  const userList = element('user-list');
  const badge = element('counter-badge');
  const repeat = new q({ attributeName: 'repeat', liftsContent: true });

  const text = document.createTextNode('');
  const countBinding = new r(text, 'textContent', expr('count'));
  const badgeBinding = new r(badge.viewModel, 'count', expr('value'));
  badge.boundProperties = [{ observer: {}, binding: badgeBinding }];
  counter.view = new w([countBinding], [badge]);
  badge.view = new w();

  const itemBinding = new r(document.createElement('li'), 'title', expr('user.name'));
  repeat.container = { viewSlot: { children: [new w([itemBinding])] } };
  userList.view = new w([], [repeat]);
  app.view = new w([], [counter, userList]);

  const ids = new Map<unknown, string>();
  const getInstanceId = (c: unknown) => {
    if (!ids.has(c)) ids.set(c, `aui-${ids.size + 1}`);
    return ids.get(c)!;
  };
  const raf = mock((_fn: () => void) => 1);
  const timers: Array<() => void> = [];
  const getV1Roots = mock(() => [app]);
  const hl = createUpdateHighlighter({
    owners: createBindingOwners({ walk: walkControllers }),
    getRoots: () => [],
    getV1Roots,
    getInstanceId,
    emit: () => {},
    raf,
    cancelRaf: () => {},
    now: () => 0,
    setTimeout: (fn: () => void) => timers.push(fn),
    clearTimeout: () => {},
    rectOf: () => null,
    isV1: () => true,
    stamp: () => 1000,
    unparse: () => undefined,
  });
  return { w, q, e, r, expr, app, counter, userList, badge, repeat, countBinding, badgeBinding, itemBinding, getInstanceId, raf, timers, getV1Roots, hl };
}

afterEach(() => document.querySelector('au-devtools-updates')?.remove());

describe('update highlighter on Aurelia 1', () => {
  it('patches the prototype that owns updateTarget once, found by shape', () => {
    const s = fakes();
    const original = s.e.prototype.updateTarget;
    expect(s.hl.enable(true)).toEqual({ enabled: true, status: 'ok' });
    const patched = s.e.prototype.updateTarget;
    expect(patched).not.toBe(original);
    s.hl.enable(false);
    s.hl.enable(true);
    expect(s.e.prototype.updateTarget).toBe(patched);
    expect(Object.prototype.hasOwnProperty.call(s.r.prototype, 'updateTarget')).toBe(false);
  });

  it('counts only while the owner is attached', () => {
    const s = fakes();
    s.hl.enable(true);
    s.counter.isAttached = false;
    s.countBinding.updateTarget(1);
    expect(s.hl.counts()).toEqual({});
    s.counter.isAttached = true;
    s.countBinding.updateTarget(2);
    expect(s.hl.counts()).toEqual({ [s.getInstanceId(s.counter)]: 1 });
  });

  it('does not count a cached if view binding again while its owner is attached', () => {
    const s = fakes();
    const shown = new s.r(document.createTextNode(''), 'textContent', s.expr('name'));
    const tag = new s.q({ elementName: 'name-tag' });
    tag.view = new s.w();
    const tagBinding = new s.r(tag.viewModel, 'name', s.expr('name'));
    tag.boundProperties = [{ observer: {}, binding: tagBinding }];
    const ifView = new s.w([shown], [tag]);
    const ifAttribute = new s.q({ attributeName: 'if', liftsContent: true });
    ifAttribute.container = { viewSlot: { children: [ifView] } };
    s.counter.view.controllers.push(ifAttribute);
    s.hl.enable(true);
    ifView.isAttached = false;
    shown.updateTarget('Ann');
    tagBinding.updateTarget('Ann');
    expect(s.hl.counts()).toEqual({});
    ifView.isAttached = true;
    shown.updateTarget('Bob');
    tagBinding.updateTarget('Bob');
    expect(s.hl.counts()).toEqual({ [s.getInstanceId(s.counter)]: 2 });
  });

  it('counts a call that reaches updateTarget once', () => {
    const s = fakes();
    s.hl.enable(true);
    s.countBinding.call();
    expect(s.hl.counts()).toEqual({ [s.getInstanceId(s.counter)]: 1 });
  });

  it('counts a binding in a repeat view on the custom element around it', () => {
    const s = fakes();
    s.hl.enable(true);
    s.itemBinding.updateTarget('Ann');
    expect(s.hl.counts()).toEqual({ [s.getInstanceId(s.userList)]: 1 });
  });

  it('counts a child bindable write on the template that binds it', () => {
    const s = fakes();
    s.hl.enable(true);
    s.badgeBinding.updateTarget(3);
    expect(s.hl.counts()).toEqual({ [s.getInstanceId(s.counter)]: 1 });
  });

  it('counts a part of a multi-part interpolation on its parent binding owner', () => {
    const s = fakes();
    const parent: any = { parts: ['Doubled: ', 'doubled', ''], target: document.createElement('span'), targetProperty: 'title' };
    const part: any = new s.r(undefined, undefined as any, s.expr('doubled'));
    part.parent = parent;
    parent.childBinding1 = part;
    s.counter.view.bindings.push(parent);
    s.hl.enable(true);
    part.updateTarget(4);
    expect(s.hl.counts()).toEqual({ [s.getInstanceId(s.counter)]: 1 });
    expect(s.hl.recent(s.getInstanceId(s.counter))).toEqual([{ t: 1000, target: 'span.title', expression: 'doubled', value: '4' }]);
  });

  it('does not count an unknown binding until the next tree change re-indexes', () => {
    const s = fakes();
    s.hl.enable(true);
    const late = new s.r(document.createTextNode(''), 'textContent', s.expr('late'));
    late.updateTarget(1);
    expect(s.hl.counts()).toEqual({});
    s.counter.view.bindings.push(late);
    s.hl.onTreeChanged();
    late.updateTarget(2);
    expect(s.hl.counts()).toEqual({ [s.getInstanceId(s.counter)]: 1 });
  });

  it('re-indexes once per task on a miss, so plain repeat rows added without a tree change count', () => {
    const s = fakes();
    s.hl.enable(true);
    const rows = [1, 2, 3].map((i) => new s.r(document.createElement('li'), 'textContent', s.expr(`row ${i}`)));
    s.repeat.container.viewSlot.children.push(...rows.map((row) => new s.w([row])));
    const orphan = new s.r(document.createTextNode(''), 'textContent', s.expr('orphan'));
    s.getV1Roots.mockClear();
    rows.forEach((row) => row.updateTarget('before insert'));
    expect(s.getV1Roots).not.toHaveBeenCalled();
    document.body.append(...rows.map((row) => row.target), orphan.target);
    orphan.updateTarget('first');
    rows.forEach((row) => row.updateTarget('first'));
    expect(s.hl.counts()).toEqual({ [s.getInstanceId(s.userList)]: 3 });
    expect(s.getV1Roots).toHaveBeenCalledTimes(1);
    s.timers.splice(0).forEach((fn) => fn());
    orphan.updateTarget('second');
    expect(s.getV1Roots).toHaveBeenCalledTimes(1);
    expect(s.hl.counts()).toEqual({ [s.getInstanceId(s.userList)]: 3 });
    rows.forEach((row) => row.target.remove());
    orphan.target.remove();
  });

  it('does only a flag check while off', () => {
    const s = fakes();
    s.hl.enable(true);
    s.hl.enable(false);
    for (let i = 0; i < 100; i++) s.countBinding.updateTarget(i);
    expect(s.countBinding.writes.length).toBe(100);
    expect(s.raf).not.toHaveBeenCalled();
    expect(s.hl.counts()).toEqual({});
  });

  it('describes a text interpolation from targetProperty and sourceExpression', () => {
    const s = fakes();
    s.hl.enable(true);
    s.countBinding.updateTarget(2);
    expect(s.hl.recent(s.getInstanceId(s.counter))).toEqual([{ t: 1000, target: 'text', expression: 'count', value: '2' }]);
  });

  it('names the child component for its bindable, plain or interpolated, and an attribute by its name', () => {
    const s = fakes();
    const parent: any = { parts: ['No. ', 'value', '!'], target: s.badge.viewModel, targetProperty: 'label' };
    const part: any = Object.assign(new s.r(undefined, undefined as any, s.expr('value')), { parent });
    parent.childBinding1 = part;
    s.badge.boundProperties.push({ observer: {}, binding: parent });
    const tooltip = new s.q({ attributeName: 'tooltip' });
    const tooltipBinding = new s.r(tooltip.viewModel, 'value', s.expr('hint'));
    tooltip.boundProperties = [{ observer: {}, binding: tooltipBinding }];
    s.counter.view.controllers.push(tooltip);
    s.hl.enable(true);
    s.badgeBinding.updateTarget(1);
    part.updateTarget('2');
    tooltipBinding.updateTarget('x');
    expect((s.hl.recent(s.getInstanceId(s.counter)) as any[]).map(({ target }) => target)).toEqual(['tooltip.value', 'counter-badge.label', 'counter-badge.count']);
    expect(s.hl.describeBinding(s.badgeBinding)).toEqual({ expression: 'value', target: 'counter-badge.count' });
  });

  describe('the first write', () => {
    const newest = (s: ReturnType<typeof fakes>) => (s.hl.recent(s.getInstanceId(s.counter)) as any[])[0];

    it('takes the old value of an interpolation without the text around it', () => {
      const s = fakes();
      s.countBinding.target.data = 'Count: 3';
      Object.assign(s.countBinding, { value: '3' });
      s.hl.enable(true);
      s.countBinding.updateTarget(1);
      expect(newest(s)).toMatchObject({ target: 'text', value: '1', previous: '3' });
    });

    it('takes the old value of one part of an interpolation', () => {
      const s = fakes();
      const parent: any = { parts: ['', 'a', '-', 'b', ''], target: document.createTextNode('x-y'), targetProperty: 'textContent' };
      const part: any = Object.assign(new s.r(undefined, undefined as any, s.expr('b')), { parent, value: 'y' });
      parent.childBinding3 = part;
      s.counter.view.bindings.push(parent);
      s.hl.enable(true);
      part.updateTarget('z');
      expect(newest(s)).toMatchObject({ target: 'text', value: '"z"', previous: '"y"' });
    });

    it('has none for NaN, which Aurelia 1 writes again on every flush', () => {
      const s = fakes();
      s.countBinding.target.data = 'Count: NaN';
      Object.assign(s.countBinding, { value: 'NaN' });
      s.hl.enable(true);
      for (let write = 0; write < 2; write++) {
        s.countBinding.updateTarget(NaN);
        expect(newest(s)).toEqual({ t: 1000, target: 'text', expression: 'count', value: 'NaN' });
      }
    });

    it('reads a bindable from the observer of Aurelia, not through a getter', () => {
      const s = fakes();
      const run = mock(() => 3);
      Object.setPrototypeOf(s.badge.viewModel, Object.defineProperty({}, 'count', { get: run }));
      s.hl.enable(true);
      s.badgeBinding.updateTarget(1);
      expect('previous' in newest(s)).toBe(false);
      s.hl.clear();
      s.badge.viewModel.__observers__ = { count: { currentValue: 3 } };
      s.badgeBinding.updateTarget(1);
      expect(newest(s)).toMatchObject({ value: '1', previous: '3' });
      expect(run).not.toHaveBeenCalled();
    });
  });

  it('counts and lists updates with the outline off', () => {
    const s = fakes();
    s.hl.enable(true, false);
    s.countBinding.updateTarget(1);
    s.raf.mock.calls.forEach(([fn]) => fn());
    expect(s.hl.counts()).toEqual({ [s.getInstanceId(s.counter)]: 1 });
    expect(s.hl.recent(s.getInstanceId(s.counter))).toEqual([{ t: 1000, target: 'text', expression: 'count', value: '1' }]);
    expect(document.querySelector('au-devtools-updates')).toBeNull();
  });
});

describe('update timing for the profiler on Aurelia 1', () => {
  function profiled() {
    const s = fakes();
    let t = 0;
    const profiler = createProfiler({
      now: () => (t += 1),
      setTimeout: () => 0,
      isV1: () => true,
      getInstanceId: s.getInstanceId,
      componentOf: s.hl.ownerComponent,
      describeBinding: s.hl.describeBinding,
      onChange: (on) => s.hl.profile(on ? profiler : null),
    });
    return { ...s, profiler, stop: () => profiler.stop() as ProfileSnapshotV3 };
  }

  it('records an update span for counter in an activity named Updates', () => {
    const s = profiled();
    s.profiler.start();
    s.countBinding.updateTarget(1);
    const [activity] = s.stop().activities;
    expect(activity.trigger).toEqual({ kind: 'updates', text: 'Updates' });
    expect(activity.spans.map((u) => [u.kind, u.name, u.count, u.componentId])).toEqual([['update', 'counter', 1, s.getInstanceId(s.counter)]]);
  });

  it('lists the interpolation binding with its expression in the update span', () => {
    const s = profiled();
    s.profiler.start();
    s.countBinding.updateTarget(1);
    s.countBinding.updateTarget(2);
    const [span] = s.stop().activities[0].spans;
    expect(span.bindings).toEqual([{ expression: 'count', target: 'text', count: 2, time: 2 }]);
    expect(span.moreBindings).toBeUndefined();
  });

  it('does not count a binding that feeds a template controller', () => {
    const s = profiled();
    const feed = new s.r({}, 'items', s.expr('users'));
    s.repeat.boundProperties = [{ observer: {}, binding: feed }];
    s.profiler.start();
    feed.updateTarget([]);
    expect(s.stop().activities.flatMap((a) => a.spans)).toEqual([]);
  });

  it('names a binding the index learns only after the update', () => {
    const s = profiled();
    const late = new s.r(document.createTextNode(''), 'textContent', s.expr('late'));
    s.profiler.start();
    late.updateTarget(1);
    s.counter.view.bindings.push(late);
    expect(s.stop().activities[0].spans.map((u) => u.name)).toEqual(['counter']);
  });

  it('wraps nothing on a tree change while neither tracking nor profiling', () => {
    const s = profiled();
    const original = s.e.prototype.updateTarget;
    s.hl.onTreeChanged();
    expect(s.e.prototype.updateTarget).toBe(original);
  });
});
