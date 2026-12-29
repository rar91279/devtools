import { describe, it, expect, mock } from 'bun:test';
import { getByName } from '@/hook/di';
import { walkControllers } from '@/hook/tree';
import { createBindingOwners } from '@/hook/binding-owners';
import { createConsoleRefs } from '@/hook/console-refs';
import { dispatchSignal, publishMessage, messagingList, messagingSource, readMessagingListeners, readMessagingSnapshot, type MessagingDeps } from '@/hook/messaging';
import type { AppRecord } from '@/hook/apps';
import type { MessagingApp, MessagingSnapshot } from '@/shared/types';

const iface = (friendlyName: string) => ({ $isInterface: true, friendlyName });
const IContainer = iface('IContainer');
const IEventAggregator = iface('IEventAggregator');
const ISignaler = iface('ISignaler');

function container(entries: Array<[unknown, unknown]>) {
  const c: any = { parent: null };
  const map = new Map<unknown, any>([[IContainer, { $isResolver: true, _strategy: 0, _state: c }]]);
  for (const [key, value] of entries) map.set(key, { $isResolver: true, _strategy: 0, _state: value });
  c.Xr = map;
  c.get = (key: unknown) => map.get(key)?._state;
  return c;
}

// Production builds rename the classes; only the public fields survive
class Lm {
  eventLookup: Record<string, Function[]> = {};
  messageHandlers: Array<{ type: Function; cb: Function }> = [];
  publish(channel: string) {
    for (const fn of [...(this.eventLookup[channel] ?? [])]) fn();
  }
  subscribeOnce(channel: string, cb: Function) {
    const list = (this.eventLookup[channel] ??= []);
    const wrapper = Object.defineProperty(() => {
      list.splice(list.indexOf(wrapper), 1);
      cb();
    }, 'name', { value: '' });
    list.push(wrapper);
  }
}
class Tv {
  signals: Record<string, Set<unknown>> = {};
  dispatched: string[] = [];
  dispatchSignal(name: string) {
    this.dispatched.push(name);
  }
}
class Ctl {
  children: Ctl[] = [];
  bindings: object[] = [];
  viewModel = {};
  vmKind = 'customElement';
  definition: { name: string };
  constructor(name: string, public parent: Ctl | null = null) {
    this.definition = { name };
    parent?.children.push(this);
  }
}

const ids = new Map<unknown, string>();
const deps = (): MessagingDeps => ({
  getByName,
  unparse: (ast: any) => ast?.text,
  owners: createBindingOwners({ walk: walkControllers }),
  getInstanceId: (controller) => {
    if (!ids.has(controller)) ids.set(controller, `aui-${ids.size + 1}`);
    return ids.get(controller)!;
  },
});

const record = (c: any, root: Ctl | null = null, version: 1 | 2 = 2): AppRecord => ({ aurelia: { root: { controller: root } }, container: c, host: null, version });

function onUserSaved() {}
function handleSave() {}
class CounterChanged {}
const minified = Object.defineProperty(class {}, 'name', { value: 'Qx' });
function onChanged() {}

function fixture() {
  const ea = new Lm();
  ea.eventLookup['user:saved'] = [onUserSaved, handleSave.bind(null), () => {}];
  ea.eventLookup['counter:changed'] = [() => {}];
  ea.eventLookup['au:router:navigation-end'] = [() => {}, () => {}];
  ea.eventLookup['i18n:locale:changed'] = [() => {}];
  ea.eventLookup['wizard:gone'] = [];
  ea.messageHandlers = [{ type: CounterChanged, cb: onChanged }, { type: minified, cb: onChanged }];
  const signaler = new Tv();
  const app = new Ctl('app');
  const card = new Ctl('user-card', app);
  const text = { ast: { $kind: 'BindingBehavior', text: "tick() & signal:'refresh'" }, P: card };
  const interpolation = { partBindings: [] as object[], Y: card };
  const part = { ast: { $kind: 'BindingBehavior', text: "msg & signal:'refresh'" }, owner: interpolation };
  interpolation.partBindings.push(part);
  const flush = { handleChange() {} };
  const vc = { ast: { $kind: 'ValueConverter', text: 'msg | probeLocale' }, P: card };
  const orphan = { ast: { $kind: 'BindingBehavior', text: 'x & signal:\'orphan\'' } };
  card.bindings = [text, interpolation];
  signaler.signals.refresh = new Set([text, part, flush]);
  signaler.signals.locale = new Set([vc]);
  signaler.signals.orphan = new Set([orphan]);
  const c = container([[IEventAggregator, ea], [ISignaler, signaler]]);
  return { ea, signaler, app, card, text, part, flush, vc, records: [record(c, app)] };
}

// aurelia-dependency-injection: a public `_resolvers` Map of StrategyResolver {strategy, state}; aurelia-event-aggregator Handler {messageType, callback}
function v1Fixture() {
  const ea = { eventLookup: { 'counter:changed': [onUserSaved], 'router:navigation:complete': [() => {}] }, messageHandlers: [{ messageType: CounterChanged, callback: onChanged }], publish() {}, subscribe() {} };
  const signaler = { signals: { refresh: [{ sourceExpression: { toString: () => 'now' } }, {}] }, signalled: [] as string[], signal(name: string) { this.signalled.push(name); } };
  const parent = { _resolvers: new Map<unknown, any>([[class EventAggregator {}, { strategy: 0, state: ea }]]), parent: null };
  const child = { _resolvers: new Map<unknown, any>([[class BindingSignaler {}, { strategy: 0, state: signaler }], ['lazy', { strategy: 1, state: class {} }]]), parent };
  return { ea, signaler, records: [record(child, null, 1)] };
}

const appOf = (result: MessagingSnapshot | { error: string }, n = 0): MessagingApp => (result as MessagingSnapshot).apps[n];

describe('readMessagingSnapshot', () => {
  it('lists sorted channels, types and signals with counts and no functions', () => {
    const { records } = fixture();
    const result = readMessagingSnapshot(records, deps());
    const app = appOf(result);

    expect(app.appIndex).toBe(0);
    expect(app.version).toBe(2);
    expect(app.channels).toEqual([
      { name: 'au:router:navigation-end', count: 2, framework: true, opaque: true },
      { name: 'counter:changed', count: 1, framework: false, opaque: false },
      { name: 'i18n:locale:changed', count: 1, framework: true, opaque: false },
      { name: 'user:saved', count: 3, framework: false, opaque: false },
      { name: 'wizard:gone', count: 0, framework: false, opaque: false },
    ]);
    expect(app.types).toEqual([{ name: 'CounterChanged', count: 1 }, { name: 'Qx', count: 1 }]);
    expect(app.signals).toEqual([{ name: 'locale', count: 1 }, { name: 'orphan', count: 1 }, { name: 'refresh', count: 3 }]);
    expect(JSON.parse(JSON.stringify(result))).toEqual(result);
  });

  it('reads each app from its own root container', () => {
    const a = new Lm();
    a.eventLookup.a = [onUserSaved];
    const b = new Lm();
    b.eventLookup.b = [onUserSaved, onUserSaved];
    const result = readMessagingSnapshot([record(container([[IEventAggregator, a]])), record(container([[IEventAggregator, b]]))], deps()) as MessagingSnapshot;

    expect(result.apps.map((app) => [app.appIndex, app.channels])).toEqual([
      [0, [{ name: 'a', count: 1, framework: false, opaque: false }]],
      [1, [{ name: 'b', count: 2, framework: false, opaque: false }]],
    ]);
  });

  it('reports an absent signaler or event aggregator as null, not an error', () => {
    const ea = new Lm();
    expect(appOf(readMessagingSnapshot([record(container([[IEventAggregator, ea]]))], deps())).signals).toBeNull();
    const none = appOf(readMessagingSnapshot([record(container([[ISignaler, new Tv()]]))], deps()));
    expect(none.channels).toBeNull();
    expect(none.types).toBeNull();
    expect(none.signals).toEqual([]);
  });

  it('marks a missing eventLookup unavailable and still lists types', () => {
    const ea: any = { messageHandlers: [{ type: CounterChanged, cb: onChanged }] };
    const app = appOf(readMessagingSnapshot([record(container([[IEventAggregator, ea]]))], deps()));
    expect(app.channels).toBe('unavailable');
    expect(app.types).toEqual([{ name: 'CounterChanged', count: 1 }]);
  });

  it('turns a throwing reader into an error for that part only', () => {
    const ea = new Lm();
    ea.eventLookup.a = [];
    const signaler = {};
    Object.defineProperty(signaler, 'signals', { get() { throw new Error('boom'); } });
    const app = appOf(readMessagingSnapshot([record(container([[IEventAggregator, ea], [ISignaler, signaler]]))], deps()));
    expect(app.signals).toEqual({ error: 'boom' });
    expect(app.channels).toEqual([{ name: 'a', count: 0, framework: false, opaque: false }]);
  });

  it('reads an Aurelia 1 event aggregator and signaler by shape from the v1 container', () => {
    const { records } = v1Fixture();
    const app = appOf(readMessagingSnapshot(records, deps()));
    expect(app.version).toBe(1);
    expect(app.channels).toEqual([
      { name: 'counter:changed', count: 1, framework: false, opaque: false },
      { name: 'router:navigation:complete', count: 1, framework: true, opaque: true },
    ]);
    expect(app.types).toEqual([{ name: 'CounterChanged', count: 1 }]);
    expect(app.signals).toEqual([{ name: 'refresh', count: 2 }]);
  });
});

describe('readMessagingListeners', () => {
  it('lists channel subscribers in subscription order with bound and anonymous labels', () => {
    const { records } = fixture();
    expect(readMessagingListeners(records, deps(), 0, 'channel', 'user:saved')).toEqual({
      opaque: false,
      rows: [{ label: 'onUserSaved' }, { label: 'handleSave', bound: true }, { label: 'anonymous' }],
    });
  });

  it('shows subscribeOnce as a plain anonymous row that disappears after one publish', () => {
    const { ea, records } = fixture();
    ea.subscribeOnce('wizard:step', onUserSaved);
    expect(readMessagingListeners(records, deps(), 0, 'channel', 'wizard:step')).toEqual({ opaque: false, rows: [{ label: 'anonymous' }] });
    ea.publish('wizard:step');
    const channels = appOf(readMessagingSnapshot(records, deps())).channels as Array<{ name: string; count: number }>;
    expect(channels.find((c) => c.name === 'wizard:step')!.count).toBe(0);
  });

  it('labels a type row with the callback name, also for a minified type', () => {
    const { records } = fixture();
    expect(readMessagingListeners(records, deps(), 0, 'type', 'Qx')).toEqual({ opaque: false, rows: [{ label: 'onChanged' }] });
  });

  it('returns no rows for an opaque router channel', () => {
    const { records } = fixture();
    expect(readMessagingListeners(records, deps(), 0, 'channel', 'au:router:navigation-end')).toEqual({ opaque: true, rows: [] });
  });

  it('lists signal listeners with kind, expression and owner', () => {
    const { records, card } = fixture();
    const d = deps();
    const result = readMessagingListeners(records, d, 0, 'signal', 'refresh');
    const ownerId = d.getInstanceId(card);
    expect(result).toEqual({
      opaque: false,
      rows: [
        { label: "tick() & signal:'refresh'", kind: 'text', ownerId, ownerName: 'user-card' },
        { label: "msg & signal:'refresh'", kind: 'interp', ownerId, ownerName: 'user-card' },
        { label: 'debounce/throttle flush', kind: 'flush' },
      ],
    });
    expect(readMessagingListeners(records, d, 0, 'signal', 'locale')).toEqual({
      opaque: false,
      rows: [{ label: 'msg | probeLocale', kind: 'vc', ownerId, ownerName: 'user-card' }],
    });
  });

  it('leaves out owner fields when the owner cannot be resolved', () => {
    const { records } = fixture();
    expect(readMessagingListeners(records, deps(), 0, 'signal', 'orphan')).toEqual({ opaque: false, rows: [{ label: "x & signal:'orphan'", kind: 'text' }] });
  });

  it('returns no listeners for a name nobody subscribes to, such as a publish-only channel', () => {
    const { records } = fixture();
    const none = { opaque: false, rows: [] };
    expect(readMessagingListeners(records, deps(), 0, 'channel', 'nope')).toEqual(none);
    expect(readMessagingListeners(records, deps(), 0, 'type', 'Nope')).toEqual(none);
    expect(readMessagingListeners(records, deps(), 0, 'signal', 'nope')).toEqual(none);
  });

  it('returns gone for an app that no longer exists', () => {
    const { records } = fixture();
    expect(readMessagingListeners(records, deps(), 9, 'channel', 'nope')).toEqual({ error: 'gone' });
  });

  it('returns the error of a list that cannot be read', () => {
    const { records } = fixture();
    const broken = { ...deps(), owners: { index() { throw new Error('boom'); } } } as unknown as Parameters<typeof readMessagingListeners>[1];
    expect(readMessagingListeners(records, broken, 0, 'signal', 'nope')).toEqual({ error: 'boom' });
  });

  it('names Aurelia 1 type handlers and signal bindings', () => {
    const { records } = v1Fixture();
    expect(readMessagingListeners(records, deps(), 0, 'type', 'CounterChanged')).toEqual({ opaque: false, rows: [{ label: 'onChanged' }] });
    expect(readMessagingListeners(records, deps(), 0, 'signal', 'refresh')).toEqual({ opaque: false, rows: [{ label: 'now', kind: 'text' }, { label: 'debounce/throttle flush', kind: 'flush' }] });
  });

  // aurelia-templating-binding: a one-part interpolation is a ChildInterpolationBinding on its target, a longer one an InterpolationBinding whose parts point to it as parent
  it('gives Aurelia 1 signal rows their kind and the component whose template holds them', () => {
    const expr = (text: string, extra: object = {}) => ({ toString: () => text, ...extra });
    const vcNode = { expression: expr('msg'), name: 'probeLocale', args: [], allArgs: [] };
    const text = { sourceExpression: expr("tick() & signal:'refresh'"), targetProperty: 'textContent', left: '', right: '' };
    const title = { sourceExpression: expr("msg & signal:'refresh'"), targetProperty: 'title', left: 't ', right: '' };
    const multi: any = { parts: ['a', null, 'b', null, ''] };
    const part = { sourceExpression: expr("n & signal:'refresh'"), parent: multi, left: undefined, right: undefined };
    multi.childBinding1 = part;
    const vc = { sourceExpression: expr("msg | probeLocale & signal:'locale'", { expression: vcNode, name: 'signal', args: [], bind() {} }), targetProperty: 'textContent', left: '', right: '' };
    const orphan = { sourceExpression: expr('gone'), targetProperty: 'textContent', left: '', right: '' };
    const home: any = { behavior: { elementName: 'home-page' }, view: { controllers: [], bindings: [text, title, multi, vc] } };
    home.view.controller = home;
    const app = { behavior: { elementName: 'app' }, view: { controllers: [home], bindings: [] } };
    const signaler = { signals: { refresh: [text, title, part], locale: [vc], orphan: [orphan] }, signal() {} };
    const c = { _resolvers: new Map<unknown, any>([[class BindingSignaler {}, { strategy: 0, state: signaler }]]), parent: null };
    const records: AppRecord[] = [{ aurelia: { root: app }, container: c, host: null, version: 1 } as AppRecord];
    const d = deps();
    const homeId = d.getInstanceId(home);
    const owner = { ownerId: homeId, ownerName: 'home-page' };

    expect(readMessagingListeners(records, d, 0, 'signal', 'refresh')).toEqual({ opaque: false, rows: [
      { label: "tick() & signal:'refresh'", kind: 'text', ...owner },
      { label: "msg & signal:'refresh'", kind: 'interp', ...owner },
      { label: "n & signal:'refresh'", kind: 'interp', ...owner },
    ] });
    expect(readMessagingListeners(records, d, 0, 'signal', 'locale')).toEqual({ opaque: false, rows: [{ label: "msg | probeLocale & signal:'locale'", kind: 'vc', ...owner }] });
    expect(readMessagingListeners(records, d, 0, 'signal', 'orphan')).toEqual({ opaque: false, rows: [{ label: 'gone', kind: 'text' }] });
  });

  it('dispatches an Aurelia 1 signal through signal()', () => {
    const { records, signaler } = v1Fixture();
    expect(dispatchSignal(records, deps(), 0, 'refresh')).toEqual({ ok: true });
    expect(signaler.signalled).toEqual(['refresh']);
  });
});

describe('dispatchSignal', () => {
  it('dispatches on the signaler', () => {
    const { records, signaler } = fixture();
    expect(dispatchSignal(records, deps(), 0, 'refresh')).toEqual({ ok: true });
    expect(signaler.dispatched).toEqual(['refresh']);
  });

  it('returns an error without a signaler', () => {
    expect(dispatchSignal([record(container([]))], deps(), 0, 'refresh')).toEqual({ error: expect.any(String) });
  });
});

describe('publishMessage', () => {
  it('publishes the parsed payload on the root event aggregator', () => {
    const { records, ea } = fixture();
    const publish = mock();
    ea.publish = publish;
    expect(publishMessage(records, deps(), 0, 'counter:changed', '{"value": 42}')).toEqual({ ok: true });
    expect(publish.mock.calls).toEqual([['counter:changed', { value: 42 }]]);
  });

  it('rejects invalid JSON without publishing', () => {
    const { records, ea } = fixture();
    const publish = mock();
    ea.publish = publish;
    expect(publishMessage(records, deps(), 0, 'counter:changed', '{value')).toEqual({ error: expect.stringMatching(/^Invalid JSON: /) });
    expect(publish).not.toHaveBeenCalled();
  });

  it('publishes on an Aurelia 1 event aggregator', () => {
    const { records, ea } = v1Fixture();
    const publish = mock();
    ea.publish = publish;
    expect(publishMessage(records, deps(), 0, 'counter:changed', '[1]')).toEqual({ ok: true });
    expect(publish.mock.calls).toEqual([['counter:changed', [1]]]);
  });

  it('returns the error of a publish that throws', () => {
    const { records, ea } = v1Fixture();
    ea.publish = () => { throw new Error('boom'); };
    expect(publishMessage(records, deps(), 0, 'counter:changed', '1')).toEqual({ error: 'boom' });
  });

  it('returns an error without an event aggregator', () => {
    expect(publishMessage([record(container([]))], deps(), 0, 'x', '{}')).toEqual({ error: 'No event aggregator in this app' });
  });
});

describe('messagingSource', () => {
  it('returns the subscriber function for channel and type rows', () => {
    const { records } = fixture();
    expect(messagingSource(records, deps(), 0, 'channel', 'user:saved', 0)).toBe(onUserSaved);
    expect(messagingSource(records, deps(), 0, 'type', 'CounterChanged', 0)).toBe(onChanged);
  });

  it('refuses opaque channels and signals', () => {
    const { records } = fixture();
    expect(messagingSource(records, deps(), 0, 'channel', 'au:router:navigation-end', 0)).toBe(false);
    expect(messagingSource(records, deps(), 0, 'signal', 'refresh', 0)).toBe(false);
  });
});

describe('logging a listener', () => {
  const setup = () => {
    const { records, text } = fixture();
    const pageLog = mock();
    const refs = createConsoleRefs({
      win: {},
      getController: () => null,
      pageLog,
      nearest: () => null,
      findByViewModel: () => null,
      findController: () => null,
      getInstanceId: () => "",
      postInspect: () => {},
      resolveRoot: (target) => (target.kind === 'listener' ? messagingList(records, deps(), target.appIndex, target.group, target.name) : { error: 'not-found' }),
    });
    return { refs, pageLog, text };
  };

  it('logs the subscriber function or the signal binding', () => {
    const { refs, pageLog, text } = setup();
    expect(refs.log({ kind: 'listener', appIndex: 0, group: 'channel', name: 'user:saved', index: 0 }, [], 'user:saved onUserSaved')).toEqual({ ok: true, found: true });
    expect(refs.log({ kind: 'listener', appIndex: 0, group: 'signal', name: 'refresh', index: 0 }, [], 'refresh')).toEqual({ ok: true, found: true });
    expect(pageLog.mock.calls).toEqual([['user:saved onUserSaved', onUserSaved], ['refresh', text]]);
  });

  it('reports found: false for a stale index', () => {
    const { refs } = setup();
    expect(refs.log({ kind: 'listener', appIndex: 0, group: 'channel', name: 'user:saved', index: 9 }, [], 'l')).toEqual({ ok: true, found: false });
  });
});

describe('child event aggregators', () => {
  function onScopePing() {}
  class PingType {}
  function onPingType() {}
  const childSetup = () => {
    const { records, ea } = fixture();
    const child = new Lm();
    child.eventLookup['scope:ping'] = [onScopePing];
    child.messageHandlers = [{ type: PingType, cb: onPingType }];
    const children = [
      { appIndex: 0, containerId: 'aui-7', owner: 'service-scope', instance: child },
      // the root aggregator registered again in a component container is not a child
      { appIndex: 0, containerId: 'aui-8', owner: 'reuse-root', instance: ea },
    ];
    const childDeps: MessagingDeps = {
      ...deps(),
      childAggregators: () => children,
      childAggregator: (containerId) => children.find((c) => c.containerId === containerId)?.instance ?? null,
    };
    return { records, ea, child, childDeps };
  };

  it('lists an instantiated child aggregator with its owner, channels and types', () => {
    const { records, childDeps } = childSetup();
    const app = appOf(readMessagingSnapshot(records, childDeps));
    expect(app.aggregators).toEqual([
      { containerId: 'aui-7', owner: 'service-scope', channels: [{ name: 'scope:ping', count: 1, framework: false, opaque: false }], types: [{ name: 'PingType', count: 1 }] },
    ]);
    expect((app.channels as any[]).some((c) => c.name === 'scope:ping')).toBe(false);
  });

  it('leaves the field out when no component container holds an aggregator', () => {
    const { records } = fixture();
    expect('aggregators' in appOf(readMessagingSnapshot(records, { ...deps(), childAggregators: () => [] }))).toBe(false);
  });

  it('reads listeners, sources and console roots of the child aggregator by containerId', () => {
    const { records, childDeps } = childSetup();
    expect(messagingList(records, childDeps, 0, 'channel', 'scope:ping', 'aui-7')).toEqual({ root: [onScopePing], opaque: false });
    expect(messagingList(records, childDeps, 0, 'channel', 'scope:ping')).toEqual({ root: [], opaque: false });
    expect(readMessagingListeners(records, childDeps, 0, 'channel', 'scope:ping', 'aui-7')).toEqual({ opaque: false, rows: [{ label: 'onScopePing' }] });
    expect(readMessagingListeners(records, childDeps, 0, 'type', 'PingType', 'aui-7')).toEqual({ opaque: false, rows: [{ label: 'onPingType' }] });
    expect(messagingSource(records, childDeps, 0, 'channel', 'scope:ping', 0, 'aui-7')).toBe(onScopePing);
  });

  it('answers an error for a container whose aggregator is gone', () => {
    const { records, childDeps } = childSetup();
    expect(messagingList(records, childDeps, 0, 'channel', 'scope:ping', 'aui-99')).toEqual({ error: 'This event aggregator is no longer there.' });
    expect(publishMessage(records, childDeps, 0, 'scope:ping', '{}', 'aui-99')).toEqual({ error: 'This event aggregator is no longer there.' });
  });

  it('publishes on the chosen child aggregator and not on the root', () => {
    const { records, ea, child, childDeps } = childSetup();
    const root = mock();
    const own = mock();
    ea.publish = root;
    child.publish = own;
    expect(publishMessage(records, childDeps, 0, 'scope:ping', '{}', 'aui-7')).toEqual({ ok: true });
    expect(own.mock.calls).toEqual([['scope:ping', {}]]);
    expect(root).not.toHaveBeenCalled();
  });
});
