import { describe, it, expect } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { CustomElement, IPlatform, PLATFORM, Registration } from 'aurelia';

const ManyItem = CustomElement.define({ name: 'many-item', template: '<span if.bind="true" class="many-item">${index}</span>', bindables: ['index'] }, class { index = 0; });
const median = (runs: number[]) => [...runs].sort((a, b) => a - b)[Math.floor(runs.length / 2)];

describe.skipIf(!process.env.TREE_BENCH)('tree read bench (TREE_BENCH=1)', () => {
  for (const count of [1000, 5000]) {
    it(`reads ${count} many-item components`, async () => {
      const { install } = await import('@/hook/install');
      const hooks = install({}).hooks;
      const fixture = createFixture('<many-item repeat.for="i of items" index.bind="i"></many-item>', class { items = Array.from({ length: count }, (_, i) => i); }, [ManyItem, Registration.instance(IPlatform, PLATFORM)]);
      await fixture.startPromise;
      (fixture.appHost as any).$aurelia = { root: { controller: (fixture.appHost as any).$au['au:resource:custom-element'] } };
      const runs = Array.from({ length: 7 }, () => {
        const start = performance.now();
        hooks.getComponentTreeV2();
        return performance.now() - start;
      });
      const size = JSON.stringify(hooks.getComponentTreeV2()).length;
      console.log(`TREE_BENCH ${count} components: read median ${median(runs).toFixed(1)} ms [${runs.map((t) => t.toFixed(1)).join(', ')}], serialised ${size} chars`);
      expect(fixture.appHost.querySelectorAll('many-item').length).toBe(count);
      await fixture.stop(true);
    }, 120000);
  }
});
