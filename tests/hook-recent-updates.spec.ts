import { describe, it, expect, spyOn } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { CustomElement, IEventAggregator, IPlatform, PLATFORM, Registration } from 'aurelia';
import { install } from '@/hook/install';
import { endEarlierHooks } from './helpers';

const UserCard = CustomElement.define({ name: 'user-card', template: '', bindables: ['label'] }, class {});

async function setup(more = '', state: object = {}) {
  endEarlierHooks();
  document.body.innerHTML = '';
  const log = spyOn(console, 'log').mockImplementation(() => {});
  const hooks: any = install({}).hooks;
  const fixture = createFixture('<button class="save" click.trigger="save()"></button><span>${count}</span>' + more, class { constructor() { Object.assign(this, state); } count = 0; onSave = () => {}; save() { this.count++; this.onSave(); } }, [UserCard, Registration.instance(IPlatform, PLATFORM)]);
  await fixture.startPromise;
  (fixture.appHost as any).$aurelia = { root: { controller: (fixture.appHost as any).$au['au:resource:custom-element'] }, container: fixture.container };
  const appId = hooks.getComponentTreeV2().apps[0].componentId;
  const save = async () => {
    fixture.appHost.querySelector<HTMLButtonElement>('.save')!.click();
    await tasksSettled();
    return hooks.getRecentUpdates(appId).updates[0];
  };
  const stop = async () => {
    hooks.enableUpdateHighlight(false);
    log.mockRestore();
    await fixture.stop(true);
  };
  // the hook finds only what the container already holds
  const bus = fixture.container.get(IEventAggregator);
  const publishing = async (act: () => void) => {
    const vm = fixture.component as any;
    vm.onSave = () => bus.publish('saved');
    act();
    vm.onSave = () => {};
    // a cause ends with its task
    await new Promise((resolve) => setTimeout(resolve, 5));
  };
  return { hooks, appId, bus, publishing, button: fixture.appHost.querySelector('.save')!, save, stop };
}

describe('hook getRecentUpdates', () => {
  it('returns the updates, or an error for a component that is gone', async () => {
    const { hooks, appId, stop } = await setup();
    expect(hooks.getRecentUpdates(appId)).toEqual({ updates: [] });
    expect(hooks.getRecentUpdates('aui-999999')).toEqual({ error: 'gone' });
    await stop();
  });

  it('names the click behind an update without a Timeline recording, stores no row, and follows none after DevTools closed', async () => {
    // one hook: the first one to wrap a binding class keeps it
    const { hooks, appId, button, save, stop } = await setup();
    hooks.enableUpdateHighlight(true, false);
    expect(await save()).toMatchObject({ target: 'text', expression: 'count', cause: { label: 'click button.save', event: 'click → save()', componentId: appId, componentName: 'app' } });
    expect(hooks.getTimeline().rows).toEqual([]);

    hooks.configureTimeline({ recording: true });
    const recorded = await save();
    expect(recorded.cause).toEqual({ rowId: hooks.getTimeline().rows.at(-1).id, label: 'click button.save', event: 'click → save()', componentId: appId, componentName: 'app' });
    hooks.configureTimeline({ recording: false });

    // naming a cause reads the element's id
    let reads = 0;
    Object.defineProperty(button, 'id', { get: () => (reads++, '') });
    await save();
    expect(reads).toBeGreaterThan(0);
    window.dispatchEvent(new MessageEvent('message', { data: { source: 'aurelia-devtools-content', type: 'devtools-closed' }, source: window as any }));
    reads = 0;
    await save();
    expect(reads).toBe(0);
    await stop();
  });
});

describe('the cause of a message while nothing records and Track updates is off', () => {
  it('names the click, its handler and its component, and nothing after DevTools closed', async () => {
    const { hooks, appId, publishing, button, stop } = await setup();
    hooks.configureMessageLog({ recording: true });
    await publishing(() => button.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(hooks.getMessageLog().entries.map((entry: any) => [entry.name, entry.cause])).toEqual([['saved', { label: 'click button.save', event: 'click → save()', componentId: appId, componentName: 'app' }]]);
    expect(hooks.getTimeline().rows).toEqual([]);
    window.dispatchEvent(new MessageEvent('message', { data: { source: 'aurelia-devtools-content', type: 'devtools-closed' }, source: window as any }));
    hooks.configureMessageLog({ recording: true });
    await publishing(() => button.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(hooks.getMessageLog().entries.map((entry: any) => !!entry.cause)).toEqual([true, false]);
    hooks.setStreaming(true);
    await publishing(() => button.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(hooks.getMessageLog().entries.map((entry: any) => !!entry.cause)).toEqual([true, false, true]);
    hooks.configureMessageLog({ recording: false });
    await stop();
  });
});

describe('the cause of a message published from a timer', () => {
  it('is never the message before it', async () => {
    const { hooks, bus, stop } = await setup();
    hooks.configureMessageLog({ recording: true });
    await new Promise((resolve) => setTimeout(resolve, 5));
    for (const name of ['a', 'b', 'c']) bus.publish(name);
    expect(hooks.getMessageLog().entries.map((entry: any) => [entry.name, entry.cause?.label])).toEqual([['a', undefined], ['b', undefined], ['c', undefined]]);
    hooks.configureMessageLog({ recording: false });
    await stop();
  });
});

describe('the first update after tracking started', () => {
  it('has the old value the real bindings of Aurelia 2 left in the page', async () => {
    const { hooks, appId, save, stop } = await setup('<b title="Doubled: ${count}"></b><input value.bind="count"><i id="hidden" hidden.bind="count % 2"></i><u disabled.class="count"></u><user-card label.bind="count"></user-card>');
    hooks.enableUpdateHighlight(true, false);
    await save();
    const shown = hooks.getRecentUpdates(appId).updates.map(({ target, previous, value }: any) => [target, previous, value]);
    expect(shown).toContainEqual(['text', '0', '1']);
    expect(shown).toContainEqual(['b.title', '"Doubled: 0"', '"Doubled: 1"']);
    expect(shown).toContainEqual(['input.value', '0', '1']);
    expect(shown).toContainEqual(['user-card.label', '0', '1']);
    expect(shown).toContainEqual(['u.disabled', undefined, '1']);
    await stop();
  });
});

describe('the first update after the user typed or ticked a box', () => {
  it('has no old value for the field, which already holds the new one, but for the text', async () => {
    const { hooks, appId, stop } = await setup('<input class="name" value.bind="name"><input class="on" type="checkbox" checked.bind="on"><i>${name}</i><b>${on}</b>', { name: 'old', on: false });
    hooks.enableUpdateHighlight(true, false);
    const field = document.querySelector<HTMLInputElement>('.name')!;
    field.value = 'typed';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    const box = document.querySelector<HTMLInputElement>('.on')!;
    box.checked = true;
    box.dispatchEvent(new Event('change', { bubbles: true }));
    await tasksSettled();
    const shown = hooks.getRecentUpdates(appId).updates.map(({ target, expression, previous, value }: any) => [target, expression, previous, value]);
    expect(shown).toContainEqual(['input.value', 'name', undefined, '"typed"']);
    expect(shown).toContainEqual(['input.checked', 'on', undefined, 'true']);
    expect(shown).toContainEqual(['text', 'name', '"old"', '"typed"']);
    expect(shown).toContainEqual(['text', 'on', 'false', 'true']);
    await stop();
  });
});

describe('a number field that the user clears', () => {
  it('has no old value for the field, which holds NaN already, but for the text', async () => {
    const { hooks, appId, stop } = await setup('<input class="amount" type="number" value-as-number.bind="amount"><i>${amount}</i>', { amount: 3 });
    hooks.enableUpdateHighlight(true, false);
    const field = document.querySelector<HTMLInputElement>('.amount')!;
    field.value = '';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));
    await tasksSettled();
    const shown = hooks.getRecentUpdates(appId).updates.map(({ target, previous, value }: any) => [target, previous, value]);
    expect(shown).toContainEqual(['input.valueAsNumber', undefined, 'NaN']);
    expect(shown).toContainEqual(['text', '3', 'NaN']);
    await stop();
  });
});

describe('the result of an attribute with text around its value', () => {
  it('is what the real binding of Aurelia 2 left on the element', async () => {
    const { hooks, appId, save, stop } = await setup('<b title="Doubled: ${count}"></b><input value="No. ${count}"><i class="row r${count}"></i><user-card label="Hi ${count}"></user-card>');
    hooks.enableUpdateHighlight(true, false);
    await save();
    await save();
    const { updates } = hooks.getRecentUpdates(appId);
    const newest = (target: string) => updates.find((update: { target: string }) => update.target === target);
    expect(newest('b.title')).toMatchObject({ expression: 'Doubled: ${count}', value: '"Doubled: 2"', previous: '"Doubled: 1"' });
    expect(newest('input.value')).toMatchObject({ value: '"No. 2"', previous: '"No. 1"' });
    expect(newest('i.class')).toMatchObject({ value: '"row r2"', previous: '"row r1"' });
    expect(newest('user-card.label')).toMatchObject({ value: '"Hi 2"', previous: '"Hi 1"' });
    await stop();
  });
});
