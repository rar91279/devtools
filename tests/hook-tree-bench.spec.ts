import { describe, it, expect } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { CustomElement, IPlatform, PLATFORM, Registration } from 'aurelia';

const ManyItem = CustomElement.define({ name: 'many-item', template: '<span if.bind="true" class="many-item">${index}</span>', bindables: ['index'] }, class { index = 0; });
const markup = {
  'many-item components': (count: number) => `<many-item repeat.for="i of ${count}" index.bind="i"></many-item>`,
  'if side by side': (count: number) => '<i if.bind="on && items.length"></i>'.repeat(count),
};
const median = (runs: number[]) => [...runs].sort((a, b) => a - b)[Math.floor(runs.length / 2)];

describe.skipIf(!process.env.TREE_BENCH)('tree read bench (TREE_BENCH=1)', () => {
  for (const [what, count] of [['many-item components', 1000], ['many-item components', 5000], ['if side by side', 1000], ['if side by side', 5000]] as const) {
    it(`reads ${count} ${what}`, async () => {
      const { install } = await import('@/hook/install');
      const hooks = install({}).hooks;
      const fixture = createFixture(markup[what](count), class { on = true; items = [1]; }, [ManyItem, Registration.instance(IPlatform, PLATFORM)]);
      await fixture.startPromise;
      (fixture.appHost as any).$aurelia = { root: { controller: (fixture.appHost as any).$au['au:resource:custom-element'] } };
      const runs = Array.from({ length: 15 }, () => {
        const start = performance.now();
        hooks.getComponentTreeV2();
        return performance.now() - start;
      });
      const size = JSON.stringify(hooks.getComponentTreeV2()).length;
      console.log(`TREE_BENCH ${count} ${what}: read median ${median(runs).toFixed(1)} ms [${runs.map((t) => t.toFixed(1)).join(', ')}], serialised ${size} chars`);
      expect(fixture.appHost.querySelectorAll('many-item, i').length).toBe(count);
      await fixture.stop(true);
    }, 120000);
  }
});
