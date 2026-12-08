import { describe, it, expect } from 'bun:test';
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
    expect(lifecycleHookSource(null, 'binding')).toEqual({ error: 'Component not found' });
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
