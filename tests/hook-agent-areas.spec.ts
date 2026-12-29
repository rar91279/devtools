import { describe, it, expect, mock, spyOn } from 'bun:test';
import './setup';
import { installAgentTools, lineOf, type AgentToolDeps } from '@/hook/agent-tools';
import { installAgents } from '@/hook-agents/index';
import { installPlugins } from '@/hook-plugins/index';
import { appFrame } from '@/shared/stack';
import { diffStates } from '@/shared/state-diff';
import { hidesPreview, namesSecret } from '@/shared/hide-secrets';
import { reasonText } from '@/shared/leak-text';
import { writtenBinding } from '@/shared/written-binding';
import { importFresh } from './helpers';

const PARTS = { appFrame, diffStates, hidesPreview, lineOf, namesSecret, reasonText, writtenBinding };
const STACK = 'at Ea.publish (http://x/node_modules/@aurelia/kernel.js:1:1)\nat Counter.increment (http://x/src/counter.ts:23:13)';

function reader(hooks: Record<string, any>, deps: Partial<AgentToolDeps> = {}, hide?: string) {
  const target = new EventTarget();
  const api = installAgentTools(target, { hooks, pageHook: () => hooks, followActivations: () => {}, parts: PARTS, ...deps } as unknown as AgentToolDeps);
  installAgents({ __AURELIA_DEVTOOLS_GLOBAL_HOOK__: api });
  if (hide) api.setHideKeys(hide);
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
    return { getStoreSnapshot, read: reader({ getStoreSnapshot }, { parts: { ...PARTS, storeRoot: (_name: string, index?: number) => (roots[index!] ? { root: roots[index!] } : { error: 'not-found' }) } }) };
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

describe('template area', () => {
  const binding = (type: string, expression: string, target: string, value: unknown = 1) => ({ id: 'binding-0', type, expression, target, value, valueType: typeof value, isBound: true });
  const node = (componentId: string, name: string, kind: string, children: object[] = [], more: object = {}) => ({ componentId, name, kind, children, ...more });
  const setup = (bindings: object[] | null, children: object[] = []) =>
    reader({ getTemplateSnapshot: () => bindings && { bindings, controllers: [] } }, { tree: () => ({ apps: [node('aui-1', 'app', 'custom-element', [node('aui-2', 'counter', 'custom-element', children)])] }) as any });

  it('lists the bindings as the template writes them, a hidden one without its value', async () => {
    const read = setup([binding('listener', 'save()', 'click', null), binding('interpolation', 'total', 'text'), binding('property', 'user.password', 'value', 'pw'), binding('property', 'user', 'data', '{token: "x", id: 1}')]);
    expect(await read('template', 'aui-2')).toEqual({
      bindings: [{ binding: 'click.trigger="save()"' }, { binding: '${total}', value: 1 }, { binding: 'value.bind="user.password"', value: '[hidden]' }, { binding: 'data.bind="user"', value: '{token: [hidden], id: 1}' }],
      controllers: [],
    });
  });

  it('writes undefined as text', async () => {
    expect((await setup([{ ...binding('property', 'late', 'value'), value: undefined }])('template', 'aui-2')).bindings).toEqual([{ binding: 'value.bind="late"', value: 'undefined' }]);
  });

  it('lists the template controllers of this component only, also those in a view of another', async () => {
    const inner = node('aui-5', 'if', 'template-controller', [], { condition: 'busy' });
    const child = node('aui-6', 'user-card', 'custom-element', [node('aui-7', 'if', 'template-controller')]);
    const read = setup([], [node('aui-3', 'repeat', 'template-controller', [node('aui-4', 'view', 'synthetic', [inner, child])])]);
    expect((await read('template', 'aui-2')).controllers).toEqual([{ componentId: 'aui-3', name: 'repeat' }, { componentId: 'aui-5', name: 'if', condition: 'busy' }]);
  });

  it('keeps the first 100 bindings, and names an unknown id', async () => {
    const { bindings } = await setup(Array.from({ length: 130 }, () => binding('ref', 'x', 'ref')))('template', 'aui-2');
    expect([bindings.length, bindings.at(-1)]).toEqual([101, 'and 30 more']);
    expect(await setup(null)('template', 'aui-9')).toEqual({ error: 'No component with id aui-9. Call aurelia_component_tree for ids.' });
    expect(await setup([])('template')).toEqual({ error: 'template needs an id.' });
  });
});

describe('scope area', () => {
  it('gives the names of each frame with their values, nearest first', async () => {
    const getScopeChain = mock((_target: object, _agent: boolean): object => ({
      frames: [
        { kind: 'component', label: 'counter view-model', componentId: 'aui-2', boundary: true, beyondBoundary: false, rows: [{ name: 'value', value: 3, type: 'number' }, { name: 'late', value: undefined, type: 'undefined' }, { name: 'token', value: 'x', type: 'string' }], hidden: [] },
        { kind: 'component', label: 'app view-model', componentId: 'aui-1', boundary: true, beyondBoundary: true, rows: [{ name: 'value', value: 'a', type: 'string' }], hidden: ['value'] },
      ],
    }));
    const read = reader({ getScopeChain });
    expect(await read('scope', 'aui-2')).toEqual({
      frames: [
        { kind: 'component', label: 'counter view-model', componentId: 'aui-2', beyondBoundary: false, names: { value: 3, late: 'undefined', token: '[hidden]' }, hidden: [] },
        { kind: 'component', label: 'app view-model', componentId: 'aui-1', beyondBoundary: true, names: { value: 'a' }, hidden: ['value'] },
      ],
    });
    expect(getScopeChain).toHaveBeenCalledWith({ componentId: 'aui-2' }, true);
    getScopeChain.mockReturnValue({ error: 'Unknown component aui-9' });
    expect(await read('scope', 'aui-9')).toEqual({ error: 'No component with id aui-9. Call aurelia_component_tree for ids.' });
    getScopeChain.mockReturnValue({ error: 'This component has no scope yet.' });
    expect(await read('scope', 'aui-2')).toEqual({ error: 'This component has no scope yet.' });
  });
});

/** The devtools page's part: it evaluates a script when the hook asks for it */
function answerScripts(w: any) {
  const asked: unknown[] = [];
  const post = spyOn(window, 'postMessage').mockImplementation(((batch: any) => {
    for (const { kind, payload } of batch?.events ?? []) {
      if (kind === 'agents-wanted') queueMicrotask(() => installAgents(w));
      if (kind !== 'agents-ask') continue;
      asked.push(payload);
      queueMicrotask(() => {
        installPlugins(w);
        w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.provideAnswer(payload, null);
      });
    }
  }) as any);
  return { asked, post };
}

describe('answers of the plugins script', () => {
  const v2 = { vmKind: 'customElement', definition: { name: 'my-app' }, viewModel: {}, isActive: true, bindings: [], children: [] };
  const v1 = { behavior: { elementName: 'my-app', properties: [] }, viewModel: {}, view: { bindings: [], controllers: [], children: [] } };

  for (const [version, root] of [[1, v1], [2, { controller: v2 }]] as const) {
    it(`come with the first call that needs them on Aurelia ${version}`, async () => {
      const w = window as any;
      document.body.innerHTML = '<div id="app"></div>';
      const host = document.querySelector('#app') as any;
      host[version === 1 ? 'aurelia' : '$aurelia'] = { root, container: {} };
      const { asked, post } = answerScripts(w);
      try {
        await importFresh('@/hook/index.ts');
        let group: any;
        window.dispatchEvent(Object.assign(new Event('devtoolstooldiscovery'), { respondWith: (g: unknown) => (group = g) }));
        const run = (name: string, args: object = {}) => group.tools.find((tool: any) => tool.name === `aurelia_${name}`).execute(args);
        expect(asked).toEqual([]);
        const { components, ...rest } = await run('component_tree');
        expect(rest).toEqual({ version, truncated: undefined });
        expect(components).toEqual([{ id: expect.stringMatching(/^aui-/), name: 'my-app', kind: 'custom-element', children: [] }]);
        expect(await run('component_tree', { rootId: 'aui-999' })).toEqual({ error: 'No component with id aui-999. Call aurelia_component_tree for ids.' });
        expect(await run('timeline', { action: 'rows' })).toEqual({ recording: false, rows: [], note: 'The Timeline is not recording. Start it with aurelia_timeline or in the Aurelia panel.' });
        expect(await run('read', { area: 'updates', id: components[0].id })).toEqual({ trackUpdates: false, updates: [] });
        expect(asked).toEqual(['plugins']);
      } finally {
        post.mockRestore();
        window.dispatchEvent(new MessageEvent('message', { data: { source: 'aurelia-devtools-content', type: 'devtools-closed' }, source: window }));
        delete w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
        document.body.innerHTML = '';
      }
    });
  }
});

describe('forms and i18n areas', () => {
  const form = (componentId: string, more: object = {}) => ({
    id: `${componentId}:validation`, componentId, component: 'forms-page', property: 'validation', trigger: 'blur', renderers: [], fieldCount: 1,
    fields: [{ n: 0, property: 'name', element: 'input.name', trigger: 'blur', rules: 'required' }], objects: [],
    rules: [{ property: 'name', rule: 'required', sequence: 1, tag: '', when: false }],
    errors: [{ property: 'name', message: 'Name is required.', rule: 'required' }, { property: 'password', message: 'hunter2 is too short', rule: 'minLength' }],
    ...more,
  });
  const forms = (more: object = {}) => ({ version: 2, controllers: [form('aui-2'), form('aui-3')], more: 0, orphans: [], ...more });
  const plugins = [{ id: 'au:i18n' }, { id: 'au:validation' }];

  it('gives the value of an error as the Validation tab shows it, hidden by the name, a name in the path or a key in it', async () => {
    const previews = [['name', '"Al"'], ['city', '""'], ['total', undefined], ['password', '"hunter2"'], ['user.password', '"hunter2"'], ['password', undefined], ['login', '{user: "ann", password: "hunter2"}'], ['note', '"{password: x}"'], ['tags', 'Map(1) {"password" => "hunter2"}']];
    const errors = previews.map(([property, value]) => ({ property: property!, message: 'Wrong.', rule: 'custom', value }));
    const read = reader({ getPlugins: () => plugins, validationSnapshot: () => forms({ controllers: [form('aui-3', { errors })] }) }, {}, '^password$');
    const given = (await read('forms')).controllers[0].errors;
    // the mask of every answer hides inside a text too, which the tab leaves as typed
    expect(given.map((error: any) => error.value)).toEqual(['"Al"', '""', undefined, '[hidden]', '[hidden]', undefined, '[hidden]', expect.stringContaining('[hidden]'), '[hidden]']);
    expect(given.map((error: any) => error.message)).toEqual(previews.map(([property]) => (/password/.test(property!) ? '[hidden]' : 'Wrong.')));
    expect(JSON.stringify(given)).not.toContain('hunter2');
  });

  it('names the field, the rule and the message of each error, and hides the message of a hidden field', async () => {
    const validationSnapshot = mock((_agent: boolean) => forms({ orphans: [{ n: 4, element: 'input.city', component: 'app' }] }));
    const read = reader({ getPlugins: () => plugins, validationSnapshot });
    const { controllers, withoutController } = await read('forms', 'aui-3');
    expect(controllers).toEqual([{ ...form('aui-3'), fields: [{ property: 'name', element: 'input.name', trigger: 'blur', rules: 'required' }], errors: [{ property: 'name', message: 'Name is required.', rule: 'required' }, { property: 'password', message: '[hidden]', rule: 'minLength' }] }]);
    expect(withoutController).toBeUndefined();
    const all = await read('forms');
    expect([all.controllers.length, all.more, all.withoutController]).toEqual([2, undefined, [{ element: 'input.city', component: 'app' }]]);
    expect(validationSnapshot.mock.calls).toEqual([[true], [true]]);
  });

  it('hides the message of a nested field from an anchored pattern', async () => {
    const errors = ['user.password', 'user.name'].map((property) => ({ property, message: 'hunter2 bad', rule: 'custom' }));
    const read = reader({ getPlugins: () => plugins, validationSnapshot: () => forms({ controllers: [form('aui-2', { errors })] }) }, {}, '^password$');
    expect((await read('forms')).controllers[0].errors.map((error: any) => error.message)).toEqual(['[hidden]', 'hunter2 bad']);
  });

  it('says when fields without a controller or validation controllers are left out', async () => {
    const orphans = Array.from({ length: 130 }, (_, n) => ({ n, element: 'input', component: 'app' }));
    const { withoutController, more } = await reader({ getPlugins: () => plugins, validationSnapshot: () => forms({ orphans, more: 7 }) })('forms');
    expect([withoutController.length, withoutController.at(-1), more]).toEqual([101, 'and 30 more', 7]);
  });

  it('tells the keys without any text from those only the current locale lacks', async () => {
    const i18nSnapshot = mock((_query: object) => ({ locale: 'de', chain: ['de', 'en'], matched: 9000, keys: [{ key: 'a', ns: 'app', values: {} }, { key: 'b', ns: 'app', values: { en: 'B' } }, { key: 'c', ns: 'app', values: { en: 'C', de: 'C' } }] }));
    expect(await reader({ getPlugins: () => plugins, i18nSnapshot })('i18n', 'app')).toEqual({ locale: 'de', fallbacks: ['en'], missing: [{ key: 'a', ns: 'app' }], untranslated: [{ key: 'b', ns: 'app', locales: ['en'] }], truncated: true });
    expect(i18nSnapshot).toHaveBeenCalledWith({ filter: 'app' });
  });

  it('loads the plugins script only for an app that uses the plugin, and only once', async () => {
    const ask = mock(async (_what: string): Promise<any> => null);
    const none = reader({ getPlugins: () => [{ id: 'au:dialog' }] }, { ask });
    expect(await none('forms')).toEqual({ error: 'This app does not use the Aurelia validation plugin.' });
    expect(await none('i18n')).toEqual({ error: 'This app does not use the Aurelia i18n plugin.' });
    expect(ask).not.toHaveBeenCalled();
    const hooks: Record<string, any> = { getPlugins: () => plugins };
    const read = reader(hooks, { ask });
    expect((await read('forms')).error).toStartWith('The extension did not answer.');
    ask.mockImplementation(async () => void (hooks.validationSnapshot = () => forms()));
    expect((await read('forms')).controllers.length).toBe(2);
    await read('forms');
    expect(ask.mock.calls).toEqual([['plugins'], ['plugins']]);
  });

  it('reads both through the installed hook, which the plugins script extends', async () => {
    const w = window as any;
    const i18n = { getLocale: () => 'de', setLocale() {}, i18next: { language: 'de', languages: ['de'], options: { ns: ['app'] }, store: { data: { en: { app: { a: 'A' } }, de: { app: {} } } }, getResource: () => undefined, exists: () => false } };
    const resolvers = new Map<object, object>([[{ friendlyName: 'IContainer' }, { $isResolver: true }], [{ friendlyName: 'I18N' }, { $isResolver: true, _state: i18n }], [{ friendlyName: 'IValidator' }, { $isResolver: true }]]);
    const validation = { validate() {}, addObject() {}, results: [['name', 'Name is required.'], ['password', 'hunter2 is too short']].map(([propertyName, message]) => ({ valid: false, propertyName, message, object: { name: '', password: 'hunter2' }, rule: { messageKey: 'required' } })), bindings: new Map(), objects: new Map(), subscribers: new Set() };
    const controller = { vmKind: 'customElement', definition: { name: 'forms-page' }, viewModel: { validation }, isActive: true, bindings: [], children: [] };
    w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { __au_devtools_prehook__: 1, apps: [{ aurelia: { container: { resolvers }, root: { controller } }, host: null, startedAt: 1 }], buffer: [], dropped: 0, version: 2, emit() {}, redux: { connections: [], shim: null } };
    const { asked, post } = answerScripts(w);
    try {
      await importFresh('@/hook/index.ts');
      let group: any;
      window.dispatchEvent(Object.assign(new Event('devtoolstooldiscovery'), { respondWith: (g: unknown) => (group = g) }));
      const read = (area: string) => group.tools.find((tool: any) => tool.name === 'aurelia_read').execute({ area });
      expect((await read('forms')).controllers).toMatchObject([{ component: 'forms-page', errors: [{ property: 'name', rule: 'required', message: 'Name is required.', value: '""' }, { property: 'password', message: '[hidden]', value: '[hidden]' }] }]);
      expect(await read('i18n')).toMatchObject({ locale: 'de', untranslated: [{ key: 'a', ns: 'app', locales: ['en'] }] });
      expect(asked).toEqual(['plugins']);
    } finally {
      post.mockRestore();
      window.dispatchEvent(new MessageEvent('message', { data: { source: 'aurelia-devtools-content', type: 'devtools-closed' }, source: window }));
      delete w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    }
  });
});
