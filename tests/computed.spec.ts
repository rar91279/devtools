import { describe, it, expect } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { computed, IPlatform, PLATFORM, Registration } from 'aurelia';

describe('computed (rc.2 signature the list getters rely on)', () => {
  it('caches a getter with explicit deps, reruns it once per change and sees in-place pushes through a version field', async () => {
    let runs = 0;
    class Host {
      items: number[] = [1, 2];
      version = 0;
      min = 0;
      @computed({ deps: ['version', 'min'], flush: 'sync' })
      get shown(): number[] {
        runs++;
        return this.items.filter((n) => n > this.min);
      }
      get count(): number {
        return this.shown.length;
      }
    }
    const { appHost, component, startPromise, stop } = createFixture('<b repeat.for="n of shown">${n}</b><i>${count}</i>', Host, [Registration.instance(IPlatform, PLATFORM)]);
    await startPromise;
    const text = () => [...appHost.querySelectorAll('b')].map((b) => b.textContent).join(',');
    expect(text()).toBe('1,2');
    runs = 0;
    void component.count;
    void component.shown;
    expect(runs).toBe(0);
    component.items.push(3);
    component.version++;
    await tasksSettled();
    expect(text()).toBe('1,2,3');
    expect(appHost.querySelector('i')!.textContent).toBe('3');
    expect(runs).toBe(1);
    component.min = 1;
    await tasksSettled();
    expect(text()).toBe('2,3');
    await stop(true);
  });
});
