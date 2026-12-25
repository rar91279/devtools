import { describe, it, expect, mock } from 'bun:test';
import './setup';
import { installAgentTools, type AgentToolDeps } from '@/hook/agent-tools';
import { installAgents } from '@/hook-agents/index';
import { appFrame } from '@/shared/stack';
import { diffStates } from '@/shared/state-diff';

const STACK = 'at Ea.publish (http://x/node_modules/@aurelia/kernel.js:1:1)\nat Counter.increment (http://x/src/counter.ts:23:13)';

function reader(hooks: Record<string, any>) {
  const target = new EventTarget();
  const api = installAgentTools(target, { hooks, followActivations: () => {}, parts: { appFrame, diffStates } } as unknown as AgentToolDeps);
  installAgents({ __AURELIA_DEVTOOLS_GLOBAL_HOOK__: api });
  let group: any;
  target.dispatchEvent(Object.assign(new Event('devtoolstooldiscovery'), { respondWith: (g: unknown) => (group = g) }));
  return (area: string, id?: string) => group.tools.find((t: any) => t.name === 'aurelia_read').execute({ area, id });
}

describe('messages area', () => {
  const entry = (name: string, more: object = {}) => ({ name, framework: false, preview: '{n: 1}', payload: { n: 1 }, delivered: [], ...more });
  const setup = (entries: object[], recording = true) => {
    const getMessageLog = mock((_since: number, _all: boolean) => ({ entries, recording, dropped: 0 }));
    return { getMessageLog, read: reader({ getMessageLog }) };
  };

  it('lists who sent what and who received it, newest last, without framework messages', async () => {
    const cause = { rowId: 'r1', label: 'click button.increment' };
    const delivered = [{ label: 'onChanged', ownerId: 'aui-4', ownerName: 'about-page', site: 'about-page.ts:11' }];
    const { read, getMessageLog } = setup([entry('au:router:navigation-end', { framework: true }), entry('saved', { origin: 'messaging-tab' }), entry('counter:changed', { stack: STACK, cause, delivered, owner: 'form' })]);
    expect(await read('messages')).toEqual({
      recording: true,
      messages: [
        { name: 'saved', preview: '{n: 1}', receivers: [], from: 'messaging-tab' },
        { name: 'counter:changed', preview: '{n: 1}', receivers: [{ name: 'about-page', componentId: 'aui-4', callback: 'onChanged', subscribedAt: 'about-page.ts:11' }], aggregator: 'form', from: 'Counter.increment (http://x/src/counter.ts:23:13)', cause },
      ],
    });
    expect(getMessageLog).toHaveBeenCalledWith(0, true);
  });

  it('gives the messages of one name with payloads, hidden keys hidden', async () => {
    const { read } = setup([entry('a'), entry('b', { payload: { token: 'x', user: 'ann' }, preview: '{token: "x", user: "ann"}' })]);
    expect((await read('messages', 'b')).messages).toEqual([{ name: 'b', preview: '{token: [hidden], user: "ann"}', payload: { token: '[hidden]', user: 'ann' }, receivers: [] }]);
  });

  it('hides a plain payload under a hidden name, and finds that name as it is listed', async () => {
    const { read } = setup([entry('session:expired', { payload: 'abc', preview: '"abc"' })]);
    const [{ name, preview }] = (await read('messages')).messages;
    expect([name, preview]).toEqual(['session:[hidden]', '[hidden]']);
    for (const id of [name, 'session:expired']) expect((await read('messages', id)).messages).toMatchObject([{ payload: '[hidden]' }]);
    const list = setup([entry('session:tokens', { payload: ['abc'], preview: '["abc"]' })]);
    expect((await list.read('messages', 'session:tokens')).messages).toMatchObject([{ preview: '[hidden]', payload: '[hidden]' }]);
  });

  it('keeps the last 100 and the newest payloads, and says what is left out', async () => {
    const { read } = setup(Array.from({ length: 130 }, (_, n) => entry('a', { payload: { n, text: 'x'.repeat(4000) }, delivered: Array.from({ length: 25 }, () => ({ label: 'f' })) })));
    const { messages, more, truncated } = await read('messages', 'a');
    expect([messages.length, more, truncated, messages[0].payload, messages.at(-1).payload.n]).toEqual([100, 30, true, undefined, 129]);
    expect(messages.filter((m: any) => m.payload)).toHaveLength(5);
    expect([messages[0].receivers.length, messages[0].moreReceivers]).toEqual([20, 5]);
  });

  it('says when messages are not recorded', async () => {
    expect(await setup([], false).read('messages')).toEqual({ recording: false, messages: [], note: 'Messages are not recorded now. Start it with aurelia_timeline.' });
  });
});

describe('store area', () => {
  const states: Record<number, any> = {
    0: { count: 0, account: { token: 'a' }, items: [], error: 'none' },
    1: { count: 1, account: { token: 'b' }, items: ['x'], error: 'none' },
  };
  const cause = { rowId: 'r1', label: 'click button' };
  const actions = [
    { store: 'main', index: 0, action: { type: '@attached' }, state: states[0] },
    { store: 'main', index: 1, prev: 0, changes: 3, action: { type: 'add', token: 't' }, state: states[1], stack: STACK, cause },
  ];
  const setup = (more: object = {}, roots = states) => {
    const getStoreSnapshot = mock((name?: string) => (name === 'nope' ? { error: 'No store named "nope"' } : { status: 'ok', store: 'main', stores: [{ name: 'main', source: 'state' }], state: roots[1], actions, currentIndex: 1, timeTravel: false, ...more }));
    return { getStoreSnapshot, read: reader({ getStoreSnapshot, storeRoot: (_name: string, index: number) => (roots[index] ? { root: roots[index] } : { error: 'not-found' }) }) };
  };

  it('gives the state once and the actions without theirs', async () => {
    expect(await setup().read('store')).toEqual({
      store: 'main',
      stores: ['main'],
      state: { count: 1, account: { token: '[hidden]' }, items: ['x'], error: 'none' },
      actions: [{ index: 0, action: { type: '@attached' } }, { index: 1, action: { type: 'add', token: '[hidden]' }, changes: 3, cause }],
    });
  });

  it('gives what one action changed, where it came from and its cause', async () => {
    const { read, getStoreSnapshot } = setup();
    expect(await read('store', 'main#1')).toEqual({
      store: 'main',
      index: 1,
      action: { type: 'add', token: '[hidden]' },
      changes: 3,
      changed: [{ path: 'count', before: 0, after: 1 }, { path: 'account.token', before: '[hidden]', after: '[hidden]' }, { path: 'items[0]', after: 'x' }],
      from: 'Counter.increment (http://x/src/counter.ts:23:13)',
      cause,
    });
    expect(getStoreSnapshot).toHaveBeenCalledWith('main');
  });

  it('still names the action when a state is no longer kept', async () => {
    const answer = await setup({}, { 1: states[1] }).read('store', 'main#1');
    expect(answer).toMatchObject({ action: { type: 'add' }, changes: 3, cause, from: expect.stringContaining('counter.ts') });
    expect(answer.note).toContain('no longer kept');
    expect('changed' in answer).toBe(false);
  });

  it('says why the first action and a very large state have no changes', async () => {
    expect((await setup().read('store', '#0')).note).toContain('Recording began');
    expect((await setup({ actions: [{ ...actions[1], tooLarge: true }] }).read('store', 'main#1')).note).toBe('The state is too large to compare.');
  });

  it('cuts a large state and names its first keys', async () => {
    const { state, truncated, keys, actions: list } = await setup({ state: { token: 'leak', big: 'x'.repeat(30_000) }, actions: [{ index: 0, action: { type: 'load', rows: 'y'.repeat(900) } }] }).read('store');
    expect([truncated, keys]).toEqual([true, ['token', 'big']]);
    expect(state.length).toBeWithin(19_900, 20_001);
    expect(state).not.toContain('leak');
    expect(list[0].action).toHaveLength(501);
    expect(list[0].action).toEndWith('y…');
  });

  it('marks a long value and a long action as cut', async () => {
    const text = 'x'.repeat(600);
    const { changed, action } = await setup({ actions: [{ ...actions[1], action: { type: 'load', rows: 'y'.repeat(30_000) } }] }, { 0: { text: text + 'a' }, 1: { text: text + 'b' } }).read('store', 'main#1');
    for (const value of [changed[0].before, changed[0].after]) expect([value.length, value.at(-1)]).toEqual([501, '…']);
    expect([action.length, action.at(-1)]).toEqual([20_001, '…']);
  });

  it('keeps the last 50 actions and the first 50 changes', async () => {
    expect(await setup({ actions: Array.from({ length: 60 }, (_, index) => ({ index, action: {} })) }).read('store')).toMatchObject({ more: 10, actions: { length: 50 } });
    const wide = { 0: {}, 1: Object.fromEntries(Array.from({ length: 70 }, (_, i) => [`k${i}`, i])) };
    expect(await setup({}, wide).read('store', 'main#1')).toMatchObject({ more: 20, changed: { length: 50 } });
  });

  it('says when actions are not recorded, and names an unknown action or store', async () => {
    expect((await setup({ paused: true }).read('store')).note).toContain('not recorded now');
    expect(await setup().read('store', 'main#9')).toEqual({ error: 'No action 9 in this store. Read the area store for the indexes.' });
    expect(await setup().read('store', 'nope')).toEqual({ error: 'No store named "nope"' });
  });
});
