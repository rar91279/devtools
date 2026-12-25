import { describe, it, expect, mock } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { createForceBranches, FORCED_REJECTION } from '@/hook/force-branches';
import { parentBinding } from '@/hook/reactivity';
import { previewValue } from '@/shared/value-preview';

const TEMPLATE = `
  <p if.bind="show" class="guarded">shown</p>
  <div switch.bind="pick"><span case="first" class="first">1</span><span case.bind="['second', 'two']" class="second">2</span><span default-case class="other">x</span></div>
  <div promise.bind="load"><span pending class="pending">wait</span><span then class="done">done</span><span catch.from-view="err" class="failed">\${err.message}</span></div>`;

class App {
  show = false;
  pick = 'first';
  load = new Promise<string>(() => {});
}

const deps = { unparse: () => undefined, idOf: () => '', refs: () => undefined };
const bindingOf = (c: any, key: string) => parentBinding(c, key, deps)?.binding ?? null;

async function render() {
  const fixture = createFixture(TEMPLATE, App, [Registration.instance(IPlatform, PLATFORM)]);
  await fixture.startPromise;
  const app = (fixture.appHost as any).$au['au:resource:custom-element'];
  const byName = (name: string) => app.children.find((c: any) => c.definition?.name === name);
  const controllers: Record<string, any> = { if: byName('if'), switch: byName('switch'), promise: byName('promise') };
  const lookup = mock((id: string) => controllers[id] ?? null);
  const branches = createForceBranches({ getController: lookup, getStoredController: lookup, bindingOf, preview: previewValue });
  const has = (selector: string) => !!fixture.appHost.querySelector(selector);
  const settle = async () => {
    for (let i = 0; i < 3; i++) {
      await tasksSettled();
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  };
  return { fixture, vm: fixture.component as App, controllers, lookup, branches, has, settle };
}

describe('force branches (Aurelia 2)', () => {
  it('offers Show and Hide for if, and Restore reads the binding as it is now', async () => {
    const { fixture, vm, controllers, branches, has, settle } = await render();
    expect(branches.info(controllers.if)).toEqual({ kind: 'if', choices: ['Show', 'Hide'], forced: null });
    expect(branches.force('if', 0)).toEqual({ ok: true, force: { kind: 'if', choices: ['Show', 'Hide'], forced: 0 } });
    await settle();
    expect(has('.guarded')).toBe(true);

    branches.force('if', 1);
    await settle();
    expect(has('.guarded')).toBe(false);
    vm.show = true;
    await settle();
    expect(has('.guarded')).toBe(false);

    expect(branches.restore('if')).toEqual({ ok: true, force: { kind: 'if', choices: ['Show', 'Hide'], forced: null } });
    await settle();
    expect(has('.guarded')).toBe(true);
    vm.show = false;
    await settle();
    expect(has('.guarded')).toBe(false);
    await fixture.stop(true);
  });

  it('lists the switch cases and forces each', async () => {
    const { fixture, controllers, branches, has, settle } = await render();
    expect(branches.info(controllers.switch)?.choices).toEqual(['first', 'Array(2) ["second", "two"]', 'default']);
    branches.force('switch', 1);
    await settle();
    expect([has('.first'), has('.second'), has('.other')]).toEqual([false, true, false]);
    branches.force('switch', 2);
    await settle();
    expect([has('.first'), has('.second'), has('.other')]).toEqual([false, false, true]);
    branches.restore('switch');
    await settle();
    expect([has('.first'), has('.second'), has('.other')]).toEqual([true, false, false]);
    await fixture.stop(true);
  });

  it('forces by the word of a choice, and names the choices for a wrong one', async () => {
    const { fixture, controllers, branches, has, settle } = await render();
    expect(branches.force('if', 'Open', true)).toEqual({ error: 'Unknown choice. Use Show, Hide.', choices: ['Show', 'Hide'] });
    expect(branches.force('switch', '1', true)).toEqual({ error: 'Unknown choice. See choices.', choices: ['first', 'Array(2) ["second", "two"]', 'default'] });
    expect(branches.forcedIds().size).toBe(0);
    expect(branches.force('switch', 'default', true)).toMatchObject({ ok: true, force: { forced: 2 } });
    await settle();
    expect(has('.other')).toBe(true);
    branches.restore('switch');
    controllers.app = { vmKind: 'customElement', definition: { name: 'app' }, viewModel: {} };
    expect(branches.restore('app')).toEqual({ error: 'Only if, switch and promise branches can be forced.' });
    await fixture.stop(true);
  });

  it('forces a promise pending, resolved and rejected without an unhandled rejection', async () => {
    const { fixture, controllers, branches, has, settle } = await render();
    const unhandled = mock(() => {});
    window.addEventListener('unhandledrejection', unhandled);
    expect(branches.info(controllers.promise)?.choices).toEqual(['Pending', 'Resolved', 'Rejected']);
    branches.force('promise', 2);
    await settle();
    expect(fixture.appHost.querySelector('.failed')?.textContent).toBe(FORCED_REJECTION);
    expect(has('.pending')).toBe(false);
    branches.force('promise', 1);
    await settle();
    expect(has('.done')).toBe(true);
    branches.force('promise', 0);
    await settle();
    expect(has('.pending')).toBe(true);
    branches.restore('promise');
    await settle();
    expect(has('.pending')).toBe(true);
    window.removeEventListener('unhandledrejection', unhandled);
    expect(unhandled).not.toHaveBeenCalled();
    await fixture.stop(true);
  });

  it('restores every forced controller when DevTools closes', async () => {
    const { fixture, controllers, branches, has, settle } = await render();
    branches.force('if', 0);
    branches.force('switch', 2);
    await settle();
    expect([...branches.forcedIds()]).toEqual(['if', 'switch']);
    branches.restoreAll();
    await settle();
    expect([has('.guarded'), has('.first'), has('.other')]).toEqual([false, true, false]);
    expect(branches.info(controllers.if)?.forced).toBeNull();
    expect(branches.forcedIds().size).toBe(0);
    await fixture.stop(true);
  });
});

describe('force branches (page errors and removed controllers)', () => {
  const fake = (onSet: (value: unknown) => void) => {
    const binding: any = { updateTarget: mock(() => {}), handleChange: mock(() => {}) };
    const vm = {
      set value(value: unknown) {
        onSet(value);
      },
    };
    const controller = { vmKind: 'customAttribute', definition: { name: 'if', isTemplateController: true }, viewModel: vm };
    return { binding, controller };
  };

  it('rethrows the page error unchanged and keeps the controller forced so Restore still runs', () => {
    const pageError = new Error('page broke');
    const { binding, controller } = fake(() => {
      throw pageError;
    });
    const branches = createForceBranches({ getController: () => controller, getStoredController: () => controller, bindingOf: () => binding, preview: String });
    expect(() => branches.force('aui-1', 1)).toThrow(pageError);
    expect(branches.forcedIds().has('aui-1')).toBe(true);
    branches.restore('aui-1');
    expect(binding.handleChange).toHaveBeenCalledTimes(1);
  });

  it('does not read a controller a leak check holds out when DevTools closes', () => {
    const { binding, controller } = fake(() => {});
    let heldOut = false;
    const stored = mock(() => (heldOut ? null : controller));
    const bindingOfMock = mock(() => binding);
    const branches = createForceBranches({ getController: () => controller, getStoredController: stored, bindingOf: bindingOfMock, preview: String });
    branches.force('aui-1', 0);
    bindingOfMock.mockClear();
    heldOut = true;
    branches.restoreAll();
    expect(bindingOfMock).not.toHaveBeenCalled();
    expect(branches.forcedIds().size).toBe(0);
  });

  it('keeps a binding behaviour that replaced updateTarget on the binding', () => {
    const { binding, controller } = fake(() => {});
    const throttled = binding.updateTarget;
    const branches = createForceBranches({ getController: () => controller, getStoredController: () => controller, bindingOf: () => binding, preview: String });
    branches.force('aui-1', 0);
    expect(binding.updateTarget).not.toBe(throttled);
    branches.restore('aui-1');
    expect(binding.updateTarget).toBe(throttled);
  });
});

describe('force branches (Aurelia 1)', () => {
  it('forces the if condition and restores it through the binding', () => {
    const writes: unknown[] = [];
    const vm: any = {
      set condition(value: unknown) {
        writes.push(value);
      },
    };
    const binding: any = {
      source: { show: true },
      targetProperty: 'condition',
      updateTarget(value: unknown) {
        vm.condition = value;
      },
      call(context: string) {
        if (context === 'Binding:source') this.updateTarget(this.source.show);
      },
    };
    const controller = { behavior: { attributeName: 'if', liftsContent: true }, viewModel: vm, boundProperties: [{ binding }] };
    const branches = createForceBranches({ getController: () => controller, getStoredController: () => controller, bindingOf: (c, key) => parentBinding(c, key, deps)?.binding ?? null, preview: String });
    expect(branches.info(controller)).toEqual({ kind: 'if', choices: ['Show', 'Hide'], forced: null });
    branches.force('aui-1', 1);
    binding.source.show = true;
    binding.call('Binding:source');
    expect(writes).toEqual([false]);
    branches.restore('aui-1');
    expect(writes).toEqual([false, true]);
    expect(branches.info(controller)?.forced).toBeNull();
  });

  it('offers nothing for other Aurelia 1 template controllers', () => {
    const branches = createForceBranches({ getController: () => null, getStoredController: () => null, bindingOf: () => null, preview: String });
    expect(branches.info({ behavior: { attributeName: 'repeat', liftsContent: true }, viewModel: {} })).toBeUndefined();
  });
});

describe('force branches through the hook', () => {
  it('shows the force line, marks the tree row and restores when DevTools closes', async () => {
    const { install } = await import('@/hook/install');
    const hooks = install({}).hooks;
    const fixture = createFixture('<p if.bind="show" class="guarded">shown</p>', class { show = false; }, [Registration.instance(IPlatform, PLATFORM)]);
    await fixture.startPromise;
    const app = (fixture.appHost as any).$au['au:resource:custom-element'];
    (fixture.appHost as any).$aurelia = { root: { controller: app } };
    // an app another test file left in the document may come first
    const rows = () => (hooks.getComponentTreeV2() as any).apps.flatMap((app: any) => app.children);
    const ifId = rows().find((n: any) => n.name === 'if').componentId;
    expect(hooks.getComponentByKey(ifId)?.force).toEqual({ kind: 'if', choices: ['Show', 'Hide'], forced: null });

    expect(hooks.forceBranch(ifId, 0)).toMatchObject({ ok: true, force: { forced: 0 } });
    await tasksSettled();
    expect(!!fixture.appHost.querySelector('.guarded')).toBe(true);
    const forcedRow = rows().find((n: any) => n.componentId === ifId);
    expect(forcedRow.forced).toBe(true);

    window.dispatchEvent(new MessageEvent('message', { data: { source: 'aurelia-devtools-content', type: 'devtools-closed' }, source: window }));
    await tasksSettled();
    expect(!!fixture.appHost.querySelector('.guarded')).toBe(false);
    const restoredRow = rows().find((n: any) => n.componentId === ifId);
    expect(restoredRow.forced).toBeUndefined();
    await fixture.stop(true);
  });
});
