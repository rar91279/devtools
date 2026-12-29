import { afterAll, beforeAll, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { CustomElement, IPlatform, PLATFORM, Registration } from 'aurelia';
import { installAgentTools, type AgentToolDeps } from '@/hook/agent-tools';
import { install } from '@/hook/install';
import { agentTools } from '@/hook-plugins/agent';
import { KIT_HELPERS } from './plugin-kit';

const OFF = { error: 'Not allowed. The user can turn on “Let AI agents change the app” in the Aurelia DevTools settings.' };

function actor(overrides: Record<string, any> = {}, deps: Partial<AgentToolDeps> = {}) {
  const force = { kind: 'if', choices: ['Show', 'Hide'], forced: 0 };
  const hooks: Record<string, any> = {
    forceBranch: mock(() => ({ ok: true, force })),
    restoreBranch: mock(() => ({ ok: true, force: { ...force, forced: null } })),
    getMessagingSnapshot: () => ({ apps: [{ channels: [{ name: 'counter:changed', framework: false }, { name: 'au:router:navigation-end', framework: true }] }] }),
    publishMessage: mock(() => ({ ok: true })),
    getStoreSnapshot: () => ({ actionNames: ['setFilter'] }),
    storeDispatch: mock(() => ({ ok: true })),
    getPlugins: () => [{ id: 'au:validation' }, { id: 'au:i18n' }],
    validationSnapshot: () => null,
    validationRun: mock((id: string) => (id === 'aui-2:validation' ? true : { error: 'This controller is no longer on the page.' })),
    i18nSnapshot: () => ({ locales: ['en', 'de'], loaded: ['en'] }),
    i18nSetLocale: mock(() => true),
    ...overrides,
  };
  Object.assign(hooks, agentTools(hooks, KIT_HELPERS));
  const target = new EventTarget();
  const api = installAgentTools(target, { hooks, pageHook: () => hooks, followActivations: () => {}, ...deps } as unknown as AgentToolDeps);
  let group: any;
  target.dispatchEvent(Object.assign(new Event('devtoolstooldiscovery'), { respondWith: (g: unknown) => (group = g) }));
  const act = (args: object) => group.tools.find((t: any) => t.name === 'aurelia_act').execute(args);
  return { api, act, hooks };
}

const ACTIONS = [
  { action: 'force', id: 'aui-1', choice: 'Show' },
  { action: 'publish', channel: 'counter:changed', payload: { value: 1 } },
  { action: 'dispatch', store: 'default', payload: { type: 'add' } },
  { action: 'validate', id: 'aui-2:validation' },
  { action: 'locale', locale: 'de' },
];

describe('aurelia_act', () => {
  it('does nothing but restore until the user allows it, and again once they turn it off', async () => {
    const { api, act, hooks } = actor();
    const refused = async () => {
      for (const args of ACTIONS) expect(await act(args)).toEqual(OFF);
      for (const call of ['forceBranch', 'publishMessage', 'storeDispatch', 'validationRun', 'i18nSetLocale']) expect(hooks[call]).not.toHaveBeenCalled();
      expect(await act({ action: 'restore', id: 'aui-1' })).toMatchObject({ ok: true, force: { forced: null } });
    };
    await refused();
    api.allowAgentActions(true);
    expect(await act(ACTIONS[0])).toMatchObject({ ok: true });
    hooks.forceBranch.mockClear();
    api.allowAgentActions(false);
    await refused();
  });

  it('takes a missing payload as none, except for an Aurelia 2 action', async () => {
    const { api, act, hooks } = actor();
    api.allowAgentActions(true);
    await act({ action: 'publish', channel: 'counter:changed' });
    expect(hooks.publishMessage).toHaveBeenCalledWith(0, 'counter:changed', 'null', undefined, 'agent');
    await act({ action: 'dispatch', store: 'default', name: 'setFilter' });
    expect(hooks.storeDispatch).toHaveBeenCalledWith('default', '[]', 'setFilter', 'agent');
    hooks.getStoreSnapshot = () => ({});
    await act({ action: 'dispatch', store: 'default' });
    expect(hooks.storeDispatch).toHaveBeenLastCalledWith('default', undefined, undefined, 'agent');
  });

  it('runs each action, marks its records and names the call that shows the effect', async () => {
    const { api, act, hooks } = actor();
    api.allowAgentActions(true);
    const answers = [];
    for (const args of ACTIONS) answers.push(await act(args));
    expect(answers.map(({ ok, next }) => [ok, next])).toEqual([
      [true, { tool: 'aurelia_component_tree', args: { rootId: 'aui-1' } }],
      [true, { tool: 'aurelia_read', args: { area: 'messages', id: 'counter:changed' } }],
      [true, { tool: 'aurelia_read', args: { area: 'store', id: 'default' } }],
      [true, { tool: 'aurelia_read', args: { area: 'forms', id: 'aui-2' } }],
      [true, { tool: 'aurelia_read', args: { area: 'i18n' } }],
    ]);
    expect(hooks.forceBranch).toHaveBeenCalledWith('aui-1', 'Show', true);
    expect(hooks.publishMessage).toHaveBeenCalledWith(0, 'counter:changed', '{"value":1}', undefined, 'agent');
    expect(hooks.storeDispatch).toHaveBeenCalledWith('default', '{"type":"add"}', undefined, 'agent');
    expect(hooks.validationRun).toHaveBeenCalledWith('aui-2:validation', 'validate');
    expect(hooks.i18nSetLocale).toHaveBeenCalledWith('de');
  });

  it('gives an error with the known names for a wrong one and runs nothing', async () => {
    const { api, act, hooks } = actor({ storeDispatch: () => ({ error: 'Unknown action "nope"' }) });
    api.allowAgentActions(true);
    expect(await act({ action: 'publish', channel: 'counter:chnged', payload: 1 })).toEqual({ error: 'Unknown channel. See channels.', channels: ['counter:changed'] });
    expect(hooks.publishMessage).not.toHaveBeenCalled();
    expect(await act({ action: 'dispatch', store: 'default', name: 'nope', payload: [] })).toEqual({ error: 'Unknown action "nope"', actionNames: ['setFilter'] });
    expect(await act({ action: 'validate', id: 'aui-9:x' })).toEqual({ error: 'This controller is no longer on the page.' });
    expect(await act({ action: 'locale', locale: 'fr' })).toEqual({ error: 'Unknown locale. See locales.', locales: ['en', 'de'] });
    expect(hooks.i18nSetLocale).not.toHaveBeenCalled();
    expect(act({ action: 'reload' }).error).toBe('action must be force, restore, publish, dispatch, validate, locale');
  });

  it('says when the app has no such plugin, and checks the setting again after loading its script', async () => {
    const none = actor({ getPlugins: () => [] });
    none.api.allowAgentActions(true);
    expect(await none.act(ACTIONS[3])).toEqual({ error: 'This app does not use the Aurelia validation plugin.' });
    expect(await none.act(ACTIONS[4])).toEqual({ error: 'This app does not use the Aurelia i18n plugin.' });
    const late: ReturnType<typeof actor> = actor({}, {
      ask: async () => {
        Object.assign(late.hooks, agentTools(late.hooks, KIT_HELPERS));
        late.api.allowAgentActions(false);
        return null;
      },
    });
    delete late.hooks.agentChange;
    late.api.allowAgentActions(true);
    expect(await late.act(ACTIONS[4])).toEqual(OFF);
    expect(late.hooks.i18nSetLocale).not.toHaveBeenCalled();
  });
});

describe('aurelia_act on the installed hook', () => {
  let hooks: any;
  let fixture: any;
  let act: (args: object) => any;
  let branch: string;
  let post: ReturnType<typeof spyOn>;
  const shown = () => !!fixture.appHost.querySelector('.panel');
  const settle = async () => {
    await tasksSettled();
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  const closeDevtools = () => window.dispatchEvent(new MessageEvent('message', { data: { source: 'aurelia-devtools-content', type: 'devtools-closed' }, source: window }));

  beforeAll(async () => {
    document.body.innerHTML = '';
    post = spyOn(window, 'postMessage').mockImplementation(() => {});
    hooks = install({}).hooks;
    // pageHook() is the hook on the window
    (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = Object.assign(hooks, agentTools(hooks, KIT_HELPERS));
    fixture = createFixture('<toggled-panel if.bind="open"></toggled-panel>', class { open = false; }, [Registration.instance(IPlatform, PLATFORM), CustomElement.define({ name: 'toggled-panel', template: '<p class="panel"></p>' }, class {})]);
    await fixture.startPromise;
    fixture.appHost.$aurelia = { root: { controller: fixture.appHost.$au['au:resource:custom-element'] }, container: fixture.container };
    let group: any;
    window.dispatchEvent(Object.assign(new Event('devtoolstooldiscovery'), { respondWith: (g: unknown) => (group = g) }));
    act = (args) => group.tools.find((t: any) => t.name === 'aurelia_act').execute(args);
    branch = hooks.getComponentTreeV2().apps[0].children.find((n: any) => n.name === 'if').componentId;
  });

  beforeEach(() => hooks.allowAgentActions(true));

  afterAll(async () => {
    closeDevtools();
    delete (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    post.mockRestore();
    await fixture.stop(true);
  });

  it('forces the if to Show, and restore still works once the setting is off', async () => {
    expect(await act({ action: 'force', id: branch, choice: 'Open' })).toEqual({ error: 'Unknown choice. Use Show, Hide.', choices: ['Show', 'Hide'] });
    await settle();
    expect(shown()).toBe(false);
    expect(await act({ action: 'force', id: branch, choice: 'Show' })).toMatchObject({ ok: true, force: { forced: 0 } });
    await settle();
    expect(shown()).toBe(true);
    hooks.allowAgentActions(false);
    expect(act({ action: 'force', id: branch, choice: 'Hide' })).toEqual(OFF);
    expect(await act({ action: 'restore', id: branch })).toMatchObject({ ok: true });
    await settle();
    expect(shown()).toBe(false);
  });

  it('is off and has every branch restored once DevTools closes', async () => {
    await act({ action: 'force', id: branch, choice: 'Show' });
    await settle();
    closeDevtools();
    await settle();
    expect(shown()).toBe(false);
    expect(act({ action: 'force', id: branch, choice: 'Show' })).toEqual(OFF);
  });
});
