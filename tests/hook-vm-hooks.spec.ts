import { describe, it, expect } from 'bun:test';
import { createPatches, originalOf, VM_HOOKS, ROUTER_HOOKS } from '@/hook/vm-hooks';

class Base {
  binding() {
    return 'base';
  }
}
class Child extends Base {
  attached() {}
  detaching = () => {};
}

const calls: string[] = [];
const around = (orig: (...args: any[]) => any, self: any, args: any[]) => {
  calls.push(orig.name);
  return orig.apply(self, args);
};

describe('view-model hook wrappers', () => {
  it('wraps prototype and inherited hooks once and skips arrow fields', () => {
    const originals = { binding: Base.prototype.binding, attached: Child.prototype.attached };
    const patches = createPatches();
    patches.wrapHooks(new Child(), around);
    patches.wrapHooks(new Child(), around);
    expect(Base.prototype.binding).not.toBe(originals.binding);
    expect(originalOf(Base.prototype.binding)).toBe(originals.binding);
    expect(Object.prototype.hasOwnProperty.call(Child.prototype, 'binding')).toBe(false);
    calls.length = 0;
    const child = new Child();
    expect(child.binding()).toBe('base');
    expect(calls).toEqual(['binding']);
    patches.restore();
    expect(Base.prototype.binding).toBe(originals.binding);
    expect(Child.prototype.attached).toBe(originals.attached);
    expect(Object.keys(Child.prototype)).toEqual([]);
  });

  it('never wraps Object.prototype', () => {
    const patches = createPatches();
    const vm = Object.create(null);
    patches.wrapHooks({ toString: 1 }, around);
    patches.wrapHooks(vm, around);
    expect(patches.size()).toBe(0);
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, 'binding')).toBe(false);
  });

  it('keeps a wrapper someone added after ours as a pass-through', () => {
    const patches = createPatches();
    patches.wrapHooks(new Child(), around);
    const ours = Child.prototype.attached;
    const theirs = function (this: any) {
      return ours.apply(this);
    };
    Child.prototype.attached = theirs;
    patches.restore();
    expect(Child.prototype.attached).toBe(theirs);
    calls.length = 0;
    new Child().attached();
    expect(calls).toEqual([]);
    Child.prototype.attached = originalOf(ours) as any;
  });

  it('lists the lifecycle and router hooks', () => {
    expect(VM_HOOKS).toEqual(['binding', 'bound', 'attaching', 'attached', 'detaching', 'unbinding']);
    expect(ROUTER_HOOKS).toEqual(['canLoad', 'loading', 'loaded', 'canUnload', 'unloading']);
  });

  it('wraps any method once until restore', () => {
    const target = { compile: (x: number) => x + 1 };
    const original = target.compile;
    const patches = createPatches();
    patches.wrap(target, 'compile', around);
    patches.wrap(target, 'compile', around);
    expect(target.compile(1)).toBe(2);
    expect(originalOf(originalOf(target.compile))).toBe(original);
    patches.restore();
    expect(target.compile).toBe(original);
  });
});
