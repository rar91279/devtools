import { describe, it, expect, mock, spyOn } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { installAgentTools, type AgentToolDeps } from '@/hook/agent-tools';
import { install } from '@/hook/install';

const node = (componentId: string, name: string, children: any[] = []) => ({ componentId, name, kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children });

function discover(deps: Partial<AgentToolDeps>) {
  const target = new EventTarget();
  const { setHideKeys } = installAgentTools(target, { tree: () => ({ version: 2, apps: [], generatedAt: 0 }), state: () => null, timeline: () => ({ error: 'none' }), set: () => ({ ok: true }), raw: () => undefined, ...deps } as AgentToolDeps);
  const respondWith = mock((_group: any) => {});
  const event = Object.assign(new Event('devtoolstooldiscovery'), { respondWith });
  target.dispatchEvent(event);
  const group = respondWith.mock.calls[0]?.[0];
  const run = (name: string, args: Record<string, unknown> = {}) => group.tools.find((t: any) => t.name === name).execute(args);
  return { respondWith, group, run, setHideKeys };
}

describe('agent tools', () => {
  it('answers discovery with one Aurelia DevTools group of four draft-07 tools', () => {
    const { respondWith, group } = discover({});
    expect(respondWith).toHaveBeenCalledTimes(1);
    expect(group.name).toBe('Aurelia DevTools');
    expect(group.tools.map((t: any) => t.name)).toEqual(['aurelia_component_tree', 'aurelia_component_state', 'aurelia_timeline_rows', 'aurelia_set_property']);
    for (const tool of group.tools) {
      expect(tool.inputSchema.$schema).toBe('http://json-schema.org/draft-07/schema#');
      expect(tool.inputSchema.type).toBe('object');
      expect(typeof tool.description).toBe('string');
    }
  });

  it('returns the tree trimmed to ids, names, kinds and children for both versions', () => {
    for (const version of [1, 2] as const) {
      const { run } = discover({ tree: () => ({ version, apps: [node('aui-1', 'app', [node('aui-2', 'child')])], generatedAt: 1 }) as any });
      expect(run('aurelia_component_tree')).toEqual({
        version,
        components: [{ id: 'aui-1', name: 'app', kind: 'custom-element', children: [{ id: 'aui-2', name: 'child', kind: 'custom-element', children: [] }] }],
      });
    }
  });

  it('stops at 2000 nodes and says so', () => {
    const apps = Array.from({ length: 2100 }, (_, i) => node(`aui-${i}`, 'x'));
    const result = discover({ tree: () => ({ version: 2, apps, generatedAt: 0 }) as any }).run('aurelia_component_tree');
    expect(result.components.length).toBe(2000);
    expect(result.truncated).toBe(true);
    const exact = discover({ tree: () => ({ version: 2, apps: apps.slice(0, 2000), generatedAt: 0 }) as any }).run('aurelia_component_tree');
    expect(exact.truncated).toBeUndefined();
  });

  it('is answered by the installed hook with ids from the panel tree', async () => {
    document.body.innerHTML = '';
    const log = spyOn(console, 'log').mockImplementation(() => {});
    const hooks: any = install({}).hooks;
    const fixture = createFixture('<span>${password}</span>', class { password = 'p4ss'; label = 'x'; user = { name: 'a', token: 'x' }; deep = new Map([['k', { session: 's' }]]); plain = { name: 'a' }; }, [Registration.instance(IPlatform, PLATFORM)]);
    await fixture.startPromise;
    (fixture.appHost as any).$aurelia = { root: { controller: (fixture.appHost as any).$au['au:resource:custom-element'] }, container: fixture.container };
    const respondWith = mock((_group: any) => {});
    window.dispatchEvent(Object.assign(new Event('devtoolstooldiscovery'), { respondWith }));
    const group = respondWith.mock.calls.at(-1)![0];
    const run = (name: string, args = {}) => group.tools.find((t: any) => t.name === name).execute(args);
    const appId = hooks.getComponentTreeV2().apps[0].componentId;

    expect(run('aurelia_component_tree').components[0].id).toBe(appId);
    const state = run('aurelia_component_state', { id: appId });
    expect(state.properties.find((p: any) => p.name === 'password').value).toBe('[hidden]');
    expect(state.properties.find((p: any) => p.name === 'label').value).toBe('x');
    const value = (name: string) => run('aurelia_component_state', { id: appId }).properties.find((p: any) => p.name === name).value;
    expect(value('user')).toBe('[hidden]');
    expect(value('deep')).toBe('[hidden]');
    expect(value('plain')).toContain('name');
    expect(run('aurelia_set_property', { id: appId, name: 'user', value: {} })).toEqual({ error: 'user is hidden by Hide values.' });
    expect(run('aurelia_set_property', { id: appId, name: 'deep', value: {} })).toEqual({ error: 'deep is hidden by Hide values.' });
    expect(run('aurelia_timeline_rows').recording).toBe(false);
    expect(run('aurelia_set_property', { id: appId, name: 'label', value: 'y' })).toEqual({ ok: true });
    expect(run('aurelia_component_state', { id: appId }).properties.find((p: any) => p.name === 'label').value).toBe('y');
    hooks.setHideKeys('label');
    expect(run('aurelia_component_state', { id: appId }).properties.find((p: any) => p.name === 'label').value).toBe('[hidden]');

    log.mockRestore();
    await fixture.stop(true);
  });

  it('returns a tree read error as an error object', () => {
    expect(discover({ tree: () => ({ error: 'boom' }) }).run('aurelia_component_tree')).toEqual({ error: 'boom' });
    expect(discover({ tree: () => { throw new Error('bad'); } }).run('aurelia_component_tree')).toEqual({ error: 'bad' });
  });

  it('returns bindables and properties with secret keys hidden', () => {
    const state = mock((id: string) => (id === 'aui-3' ? {
      componentKey: id,
      bindables: [{ name: 'label', value: 'Hi', type: 'string' }],
      properties: [{ name: 'password', value: 'p4ss', type: 'string' }, { name: 'user', value: { name: 'A', token: 't' }, type: 'object' }],
      timestamp: 0,
    } : null));
    const { run } = discover({ state: state as any, raw: (_id, name) => (name === 'user' ? { name: 'A', token: 't' } : undefined) });
    expect(run('aurelia_component_state', { id: 'aui-3' })).toEqual({
      id: 'aui-3',
      bindables: [{ name: 'label', value: 'Hi' }],
      properties: [{ name: 'password', value: '[hidden]' }, { name: 'user', value: '[hidden]' }],
    });
  });

  it('names the id and the tree tool for an unknown id', () => {
    expect(discover({}).run('aurelia_component_state', { id: 'aui-9' })).toEqual({ error: 'No component with id aui-9. Call aurelia_component_tree for ids.' });
  });

  const rows = Array.from({ length: 5 }, (_, i) => ({ id: `r${i}`, seq: i, t: i, layer: 'store', title: `row ${i}`, componentName: 'app', payload: { secret: 's', n: i }, stack: 'at x' }));
  const snapshot = (recording: boolean) => () => ({ rows, dropped: 0, timeOrigin: 0, config: { recording, layers: [], bufferSize: 500 } }) as any;

  it('returns the last rows up to the limit with payload secrets hidden', () => {
    const result = discover({ timeline: snapshot(true) }).run('aurelia_timeline_rows', { limit: 2 });
    expect(result.recording).toBe(true);
    expect(result.note).toBeUndefined();
    expect(result.rows).toEqual([
      { id: 'r3', t: 3, layer: 'store', title: 'row 3', componentName: 'app', payload: { secret: '[hidden]', n: 3 } },
      { id: 'r4', t: 4, layer: 'store', title: 'row 4', componentName: 'app', payload: { secret: '[hidden]', n: 4 } },
    ]);
  });

  it('says when the Timeline is not recording', () => {
    const result = discover({ timeline: snapshot(false) }).run('aurelia_timeline_rows', {});
    expect(result.recording).toBe(false);
    expect(result.rows.length).toBe(5);
    expect(result.note).toBe('The Timeline is not recording. Start it in the Aurelia panel.');
  });

  it('masks with the pattern from setHideKeys, masks nothing for an empty one and keeps the last valid one', () => {
    const state = () => ({ componentKey: 'aui-1', bindables: [], properties: [{ name: 'email', value: 'a@b', type: 'string' }, { name: 'password', value: 'p', type: 'string' }], timestamp: 0 }) as any;
    const { run, setHideKeys } = discover({ state, timeline: snapshot(true) });
    const values = () => run('aurelia_component_state', { id: 'aui-1' }).properties.map((p: any) => p.value);
    setHideKeys('email');
    expect(values()).toEqual(['[hidden]', 'p']);
    setHideKeys('token(');
    expect(values()).toEqual(['[hidden]', 'p']);
    setHideKeys('');
    expect(values()).toEqual(['a@b', 'p']);
    expect(run('aurelia_timeline_rows', { limit: 1 }).rows[0].payload).toEqual({ secret: 's', n: 4 });
  });

  describe('aurelia_set_property', () => {
    const state = (id: string) => (id === 'aui-3' ? {
      componentKey: id,
      bindables: [{ name: 'label', value: 'Hi', type: 'string' }],
      properties: [{ name: 'password', value: 'p4ss', type: 'string' }, { name: 'user', value: '{name: "a", token: "x"}', type: 'object' }],
      timestamp: 0,
    } : null) as any;
    const raw = (_id: string, name: string) => (name === 'user' ? { name: 'a', token: 'x' } : undefined);
    const setUp = () => {
      const set = mock((_id: string, _name: string, _value: unknown) => ({ ok: true }) as const);
      return { set, ...discover({ state, set, raw }) };
    };

    it('writes a listed bindable through set', () => {
      const { run, set } = setUp();
      expect(run('aurelia_set_property', { id: 'aui-3', name: 'label', value: 42 })).toEqual({ ok: true });
      expect(set.mock.calls).toEqual([['aui-3', 'label', 42]]);
    });

    it('refuses an unknown id, an unknown name, a hidden name and a value holding a hidden key', () => {
      const { run, set } = setUp();
      const put = (id: string, name: string) => run('aurelia_set_property', { id, name, value: 'y' });
      expect(put('aui-9', 'label')).toEqual({ error: 'No component with id aui-9. Call aurelia_component_tree for ids.' });
      expect(put('aui-3', 'increment')).toEqual({ error: 'No property increment on aui-3. See aurelia_component_state.' });
      expect(put('aui-3', 'password')).toEqual({ error: 'password is hidden by Hide values.' });
      expect(put('aui-3', 'user')).toEqual({ error: 'user is hidden by Hide values.' });
      expect(set).not.toHaveBeenCalled();
    });

    it('writes hidden keys when hiding is off', () => {
      const { run, set, setHideKeys } = setUp();
      setHideKeys('');
      expect(run('aurelia_set_property', { id: 'aui-3', name: 'password', value: 'y' })).toEqual({ ok: true });
      expect(run('aurelia_set_property', { id: 'aui-3', name: 'user', value: {} })).toEqual({ ok: true });
      expect(set).toHaveBeenCalledTimes(2);
    });
  });
});
