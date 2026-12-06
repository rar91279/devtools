import { describe, it, expect } from 'bun:test';
import { lifecycleHookSource } from '@/hook/lifecycle';
import { createPatches } from '@/hook/vm-hooks';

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
});
