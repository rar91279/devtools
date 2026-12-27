import { describe, it, expect } from 'bun:test';
import { DI, Registration } from '@aurelia/kernel';
import { lifecycleHookSource } from '@/hook/lifecycle';
import { createPatches } from '@/hook/vm-hooks';
import { createComponentExtras } from '@/hook/component-extras';

const v2 = (viewModel: object) => ({ definition: { key: 'au:ce:x' }, viewModel });

describe('lifecycleHookSource', () => {
  it('returns an own instance function first', () => {
    const own = () => undefined;
    class Widget { binding() {} }
    const vm = Object.assign(new Widget(), { binding: own });
    expect(lifecycleHookSource(v2(vm), 'binding')).toBe(own);
  });

  it('returns the prototype method', () => {
    class Widget { binding() {} }
    expect(lifecycleHookSource(v2(new Widget()), 'binding')).toBe(Widget.prototype.binding);
  });

  it('returns the base class method for an inherited hook', () => {
    class Base { attached() {} }
    class Widget extends Base {}
    expect(lifecycleHookSource(v2(new Widget()), 'attached')).toBe(Base.prototype.attached);
  });

  it('reports a hook the component does not implement', () => {
    class Widget {}
    expect(lifecycleHookSource(v2(new Widget()), 'binding')).toEqual({ error: 'Hook not implemented' });
  });

  it('accepts only lifecycle hook names', () => {
    class Widget { secret() {} }
    for (const name of ['constructor', 'toString', 'secret', 'bind']) {
      expect(typeof lifecycleHookSource(v2(new Widget()), name)).toBe('object');
    }
  });

  it('returns the original through a profiler wrapper', () => {
    class Base { binding() {} }
    class Child extends Base {}
    const original = Base.prototype.binding;
    const patches = createPatches();
    patches.wrapHooks(new Child(), (orig, self, args) => orig.apply(self, args));
    expect(Base.prototype.binding).not.toBe(original);
    expect(lifecycleHookSource(v2(new Child()), 'binding')).toBe(original);
    patches.restore();
  });

  it('accepts the router hook names on Aurelia 2', () => {
    class UserDetail { loading() {} canLoad() {} }
    expect(lifecycleHookSource(v2(new UserDetail()), 'loading')).toBe(UserDetail.prototype.loading);
    expect(lifecycleHookSource(v2(new UserDetail()), 'canLoad')).toBe(UserDetail.prototype.canLoad);
  });

  it('reports a missing component', () => {
    expect(lifecycleHookSource(null, 'binding')).toEqual({ error: 'This component is no longer on the page.' });
  });

  it('reads the Aurelia 1 controller view-model with the Aurelia 1 names', () => {
    class MessageLog { attached() {} bind() {} }
    const controller = { behavior: { elementName: 'message-log' }, viewModel: new MessageLog() };
    expect(lifecycleHookSource(controller, 'attached')).toBe(MessageLog.prototype.attached);
    expect(lifecycleHookSource(controller, 'bind')).toBe(MessageLog.prototype.bind);
    expect(lifecycleHookSource(controller, 'binding')).toEqual({ error: 'Unknown lifecycle hook binding' });
  });

  it('accepts the Aurelia 1 router hook names', () => {
    class UserDetail { activate() {} }
    const controller = { behavior: { elementName: 'user-detail' }, viewModel: new UserDetail() };
    expect(lifecycleHookSource(controller, 'activate')).toBe(UserDetail.prototype.activate);
    expect(lifecycleHookSource(controller, 'loading')).toEqual({ error: 'Unknown lifecycle hook loading' });
  });
});

describe('extractLifecycleHooks router hooks', () => {
  const extras = (version: number) => createComponentExtras({ detectControllerVersion: () => version, formatPreview: (v) => v, getInstanceId: () => 'aui-1', pre: { version, apps: [] }, routerDeps: {} as any, setValueOnDebugInfo: (d) => d });

  it('lists the implemented Aurelia 2 router hooks after the lifecycle hooks', () => {
    class UserDetail { attached() {} async loading() {} }
    const hooks = extras(2).extractLifecycleHooks({ viewModel: new UserDetail() })!.hooks;
    expect(hooks.filter((hook) => hook.implemented).map((hook) => [hook.name, hook.router ?? false, hook.isAsync])).toEqual([['attached', false, false], ['loading', true, true]]);
    expect(hooks.filter((hook) => hook.router).map((hook) => hook.name)).toEqual(['loading']);
  });

  it('lists the implemented Aurelia 1 router hooks', () => {
    class UserDetail { bind() {} activate() {} }
    const hooks = extras(1).extractLifecycleHooks({ viewModel: new UserDetail() })!.hooks;
    expect(hooks.filter((hook) => hook.implemented).map((hook) => [hook.name, hook.router ?? false])).toEqual([['bind', false], ['activate', true]]);
  });

  it('lists no router hook when none is implemented', () => {
    class Widget { attached() {} }
    expect(extras(2).extractLifecycleHooks({ viewModel: new Widget() })!.hooks.some((hook) => hook.router)).toBe(false);
  });
});

describe('lifecycle hook classes', () => {
  const extras = (version: number) => createComponentExtras({ detectControllerVersion: () => version, formatPreview: (v) => v, getInstanceId: () => 'aui-1', pre: { version, apps: [] }, routerDeps: {} as any, setValueOnDebugInfo: (d) => d });
  class AuditHooks { loading() {} binding() {} }
  const entry = (Type: any) => ({ definition: { Type }, instance: new Type() });
  const routedContainer = (parent: object | null = {}) => {
    const routeContext = DI.createContainer();
    routeContext.register(Registration.instance(DI.createInterface('IRouteContext'), { parent }));
    return routeContext.createChild();
  };

  it('lists the classes that run a hook by name and place', () => {
    class UserDetail { binding() {} }
    const controller = { definition: { key: 'au:ce:user-detail' }, viewModel: new UserDetail(), container: routedContainer(), lifecycleHooks: { binding: [entry(AuditHooks)], loading: [entry(AuditHooks)] } };
    const hooks = extras(2).extractLifecycleHooks(controller)!.hooks;
    expect(hooks.find((hook) => hook.name === 'binding')).toEqual({ name: 'binding', implemented: true, isAsync: false, classes: [{ name: 'AuditHooks', index: 0 }] });
    expect(hooks.find((hook) => hook.name === 'loading')).toEqual({ name: 'loading', implemented: false, isAsync: false, router: true, classes: [{ name: 'AuditHooks', index: 0 }] });
    expect(hooks.filter((hook) => hook.name === 'loading')).toHaveLength(1);
  });

  it('lists no router hook class on a component no route renders, nor on the app under the root route context', () => {
    class Counter { binding() {} }
    for (const container of [DI.createContainer().createChild(), routedContainer(null)]) {
      const controller = { viewModel: new Counter(), container, lifecycleHooks: { binding: [entry(AuditHooks)], loading: [entry(AuditHooks)] } };
      const hooks = extras(2).extractLifecycleHooks(controller)!.hooks;
      expect(hooks.filter((hook) => hook.classes).map((hook) => hook.name)).toEqual(['binding']);
      expect(hooks.some((hook) => hook.name === 'loading')).toBe(false);
    }
  });

  it('lists a router hook once when the component and a class both run it', () => {
    class UserDetail { loading() {} }
    const controller = { viewModel: new UserDetail(), container: routedContainer(), lifecycleHooks: { loading: [entry(AuditHooks)] } };
    const loading = extras(2).extractLifecycleHooks(controller)!.hooks.filter((hook) => hook.name === 'loading');
    expect(loading.map((hook) => [hook.implemented, hook.router, hook.classes?.map((c) => c.name)])).toEqual([[true, true, ['AuditHooks']]]);
  });

  it('lists no classes without lifecycleHooks', () => {
    class Widget { binding() {} bind() {} }
    for (const version of [1, 2]) {
      expect(extras(version).extractLifecycleHooks({ viewModel: new Widget() })!.hooks.some((hook) => 'classes' in hook)).toBe(false);
    }
    expect(extras(2).extractLifecycleHooks({ viewModel: new Widget(), lifecycleHooks: { binding: [] } })!.hooks.some((hook) => 'classes' in hook)).toBe(false);
  });

  it('returns the class method by its place for a class source', () => {
    class Other { loading() {} }
    const controller = { definition: { key: 'au:ce:user-detail' }, viewModel: {}, lifecycleHooks: { loading: [entry(AuditHooks), entry(Other)] } };
    expect(lifecycleHookSource(controller, 'loading', 0)).toBe(AuditHooks.prototype.loading);
    expect(lifecycleHookSource(controller, 'loading', 1)).toBe(Other.prototype.loading);
    expect(lifecycleHookSource(controller, 'loading', 2)).toEqual({ error: 'Hook class not found' });
    expect(lifecycleHookSource(controller, 'loading')).toEqual({ error: 'Hook not implemented' });
  });
});
