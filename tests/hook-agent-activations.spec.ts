import { describe, it, expect, mock, spyOn } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { CustomElement, IPlatform, PLATFORM, Registration } from 'aurelia';
import { install } from '@/hook/install';

// One installed hook for the file: only the first one patches the activations of the framework
describe('agent calls on the installed hook', () => {
  it('takes the times of pending activations from the first call on until DevTools closes, and asks for versions again when an app starts before that', async () => {
    document.body.innerHTML = '';
    const log = spyOn(console, 'log').mockImplementation(() => {});
    const hooks: any = install({}).hooks;
    let settle = () => {};
    const SlowPanel = CustomElement.define({ name: 'slow-panel', template: 'slow' }, class { binding = () => new Promise<void>((resolve) => (settle = resolve)); });
    const fixture = createFixture('<slow-panel if.bind="show"></slow-panel>', class { show = false; }, [Registration.instance(IPlatform, PLATFORM), SlowPanel]);
    await fixture.startPromise;
    (fixture.appHost as any).$aurelia = { root: { controller: (fixture.appHost as any).$au['au:resource:custom-element'] }, container: fixture.container };
    const closeDevtools = () => window.dispatchEvent(new MessageEvent('message', { data: { source: 'aurelia-devtools-content', type: 'devtools-closed' }, source: window }));
    const start = () => document.dispatchEvent(new CustomEvent('au-started'));
    start();
    const respondWith = mock((_group: any) => {});
    window.dispatchEvent(Object.assign(new Event('devtoolstooldiscovery'), { respondWith }));
    const run = (name: string) => respondWith.mock.calls.at(-1)![0].tools.find((t: any) => t.name === name).execute();
    const all = (nodes: any[]): any[] => nodes.flatMap((n) => [n, ...all(n.children)]);
    const panel = () => all(hooks.getComponentTreeV2().apps).find((n) => n.name === 'slow-panel');
    const show = async (on: boolean) => {
      (fixture.component as any).show = on;
      await tasksSettled();
      await new Promise((resolve) => setTimeout(resolve, 550));
    };

    await show(true);
    expect(panel()).toMatchObject({ pending: true });
    expect(panel().pendingSince).toBeUndefined();
    settle();
    await show(false);

    run('aurelia_component_tree');
    hooks.setStreaming(true);
    hooks.setStreaming(false);
    await show(true);
    expect(Date.now() - panel().pendingSince).toBeGreaterThanOrEqual(500);
    closeDevtools();
    expect(panel().pendingSince).toBeUndefined();

    const post = spyOn(window, 'postMessage').mockImplementation(() => {});
    const asked = () => post.mock.calls.filter(([batch]: any[]) => batch?.events?.some((event: any) => event.kind === 'agents-wanted')).length;
    start();
    expect(asked()).toBe(0);
    void run('aurelia_issues');
    expect(asked()).toBe(1);
    start();
    expect(asked()).toBe(2);
    closeDevtools();
    start();
    expect(asked()).toBe(2);
    post.mockRestore();

    settle();
    await tasksSettled();
    log.mockRestore();
    await fixture.stop(true);
  });
});
