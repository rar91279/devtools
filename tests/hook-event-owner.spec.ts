import { describe, it, expect } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { CustomElement, IPlatform, PLATFORM, Registration } from 'aurelia';
import { install } from '@/hook/install';
import { endEarlierHooks } from './helpers';
import { methodOwner } from '@/hook/patch';

const SaveBox = CustomElement.define({ name: 'save-box', template: '<button class="own" click.trigger="save()"></button><au-slot></au-slot>' }, class { save() {} });

class App {
  shown = true;
  items = [1];
  save() {}
}

const TEMPLATE = `
  <button class="plain" click.trigger="save()"></button>
  <button class="nested" if.bind="shown" click.trigger="save()"></button>
  <save-box class="host" click.capture="save()">
    <button class="projected" click.trigger="save()"></button>
    <button class="projected-if" if.bind="shown" click.trigger="save()"></button>
    <button class="projected-repeat" repeat.for="item of items" click.trigger="save()"></button>
  </save-box>`;

/** The panel opens a handler in the component of its row, so a row may only name the component whose template holds the binding */
describe('component of an event row', () => {
  it('is the one whose template holds the binding, and never a component that only shows projected content', async () => {
    endEarlierHooks();
    const { hooks } = install({});
    const { appHost, stop, startPromise } = createFixture(TEMPLATE, App, [SaveBox, Registration.instance(IPlatform, PLATFORM)]);
    await startPromise;
    // only the first hook patches the listeners of the framework, so they are put back for the files after it
    const listener: any = methodOwner((appHost as any).$au['au:resource:custom-element'].bindings.find((binding: any) => 'targetEvent' in binding), 'handleEvent');
    const { handleEvent } = listener;
    const app = (appHost as any).$au['au:resource:custom-element'].definition.name;
    hooks.configureTimeline({ recording: true });
    const ownersOf = (selector: string) => {
      hooks.clearTimeline();
      (appHost.querySelector(selector) as HTMLElement).click();
      const { rows } = hooks.getTimeline(0) as { rows: Array<{ componentName?: string; componentId?: string; detail?: { handler?: string } }> };
      return rows.map((row) => [row.componentName, row.detail?.handler, !!row.componentId && typeof hooks.getMemberSource(row.componentId, 'save') === 'function']);
    };
    expect(ownersOf('.plain')).toEqual([[app, 'save()', true]]);
    expect(ownersOf('.nested')).toEqual([[app, 'save()', true]]);
    expect(ownersOf('.own')).toEqual([[app, 'save()', true], ['save-box', 'save()', true]]);
    for (const projected of ['.projected', '.projected-if', '.projected-repeat']) {
      const [host, row] = ownersOf(projected);
      expect([projected, host, row[0] !== 'save-box', row[2]]).toEqual([projected, [app, 'save()', true], true, false]);
    }
    hooks.configureTimeline({ recording: false });
    listener.handleEvent = handleEvent;
    listener[Symbol.for('au-devtools:timeline')]?.delete('handleEvent');
    await stop(true);
  });
});
