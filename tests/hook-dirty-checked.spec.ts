import { describe, it, expect } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { CustomAttribute, CustomElement, IPlatform, PLATFORM, Registration } from 'aurelia';
import { install } from '@/hook/install';
import { dirtyCheckedIds } from '@/hook/tree';

// A getter that is not configurable is what Aurelia 2 cannot observe and polls instead
function polled<T extends abstract new () => object>(Type: T, name: string, read: () => unknown): T {
  Object.defineProperty(Type.prototype, name, { get: read, configurable: false });
  return Type;
}

async function run(template: string, deps: any[], App: any, use: (hooks: any, app: any) => void | Promise<void>) {
  const { hooks } = install({}) as any;
  const fixture = createFixture(template, App, [...deps, Registration.instance(IPlatform, PLATFORM)]);
  await fixture.startPromise;
  const host = fixture.appHost as any;
  host.$aurelia = { root: { controller: host.$au['au:resource:custom-element'] } };
  await use(hooks, fixture.component);
  await fixture.stop(true);
  host.remove();
}
const rowsOf = (nodes: any[]): [string, string][] => nodes.flatMap((node) => [[node.componentId, node.name] as [string, string], ...rowsOf(node.children)]);
/** By the rows of the tree, so an id the tree does not list has no name */
const namesOf = (hooks: any) => {
  const names = new Map(rowsOf(hooks.getComponentTreeV2().apps));
  return hooks.getDirtyChecked().map((id: string) => names.get(id));
};

describe('dirty-checked components, Aurelia 2', () => {
  const element = (name: string, template: string, Type: any = class {}) => CustomElement.define({ name, template }, Type);

  it('Polled getter: only the component with the dirty-checked getter, and no getter runs for it', async () => {
    let reads = 0;
    const Polled = element('polled-card', '${total}', polled(class {}, 'total', () => ++reads));
    const Plain = element('plain-card', '${total}', class { n = 1; get total() { return this.n; } });
    await run('<polled-card></polled-card><plain-card></plain-card><p>${title}</p>', [Polled, Plain], class { title = 'a'; }, (hooks) => {
      const before = reads;
      expect(namesOf(hooks)).toEqual(['polled-card']);
      expect(reads).toBe(before);
    });
  });

  it('leaves out a dirty-checked getter that nothing reads any more', async () => {
    const Polled = element('polled-card', '<b if.bind="on">${total}</b>', polled(class { on = true; }, 'total', () => 1));
    await run('<polled-card component.ref="card"></polled-card>', [Polled], class { card: any; }, async (hooks, app) => {
      expect(namesOf(hooks)).toEqual(['polled-card']);
      app.card.on = false;
      await new Promise((resolve) => setTimeout(resolve));
      expect(namesOf(hooks)).toEqual([]);
    });
  });

  it('finds components inside a repeat and in an element composed later, and custom attributes', async () => {
    const Polled = element('polled-card', '${total}', polled(class {}, 'total', () => 1));
    const Mark = CustomAttribute.define({ name: 'mark' }, class {});
    await run('<polled-card repeat.for="i of 2"></polled-card><au-compose component.bind="Polled"></au-compose><i mark></i>', [Polled, Mark], class { Polled = Polled; }, (hooks) => {
      expect(namesOf(hooks)).toEqual(['polled-card', 'polled-card', 'polled-card']);
    });
  });

  it('returns nothing without an app', () => {
    expect((install({}) as any).hooks.getDirtyChecked()).toEqual([]);
  });
});

describe('dirty-checked components, Aurelia 1', () => {
  const observer = (dirty: boolean, subscribed = true) => ({ hasSubscribers: () => subscribed, ...(dirty ? { isDirty: () => false } : {}) });
  const controller = (behavior: object, observers: Record<string, unknown> | null, children: any[] = []) => {
    const viewModel = {};
    if (observers) Object.defineProperty(viewModel, '__observers__', { value: observers });
    return { behavior, viewModel, view: { controllers: children }, container: {} };
  };
  const ids = (root: any) => dirtyCheckedIds([], [root], (c) => c.behavior.elementName ?? c.behavior.attributeName);

  it('Polled getter: elements and attributes with a subscribed dirty-check observer', () => {
    expect(ids(controller({ elementName: 'app' }, null, [
      controller({ elementName: 'user-card' }, { user: observer(false), isAdmin: observer(true) }),
      controller({ elementName: 'counter' }, { value: observer(false) }),
      controller({ attributeName: 'mark' }, { state: observer(true) }),
      controller({ elementName: 'left' }, { state: observer(true, false) }),
    ]))).toEqual(['user-card', 'mark']);
  });

  it('leaves out names the inspector does not mark', () => {
    expect(ids(controller({ elementName: 'app' }, { _cache: observer(true), $state: observer(true) }))).toEqual([]);
  });
});

const median = (runs: number[]) => [...runs].sort((a, b) => a - b)[Math.floor(runs.length / 2)];

describe.skipIf(!process.env.DIRTY_BENCH)('dirty-checked bench (DIRTY_BENCH=1)', () => {
  it('reads 2000 components', async () => {
    const Item = CustomElement.define({ name: 'many-item', template: '<span if.bind="true">${index}</span>', bindables: ['index'] }, class {});
    await run('<many-item repeat.for="i of 2000" index.bind="i"></many-item>', [Item], class {}, (hooks) => {
      const timed = (call: () => unknown) => {
        const start = performance.now();
        call();
        return performance.now() - start;
      };
      const runs = Array.from({ length: 25 }, () => [timed(hooks.getDirtyChecked), timed(hooks.getComponentTreeV2)]);
      console.log(`DIRTY_BENCH 2000 components: getDirtyChecked median ${median(runs.map((r) => r[0])).toFixed(1)} ms, tree ${median(runs.map((r) => r[1])).toFixed(1)} ms`);
    });
  }, 60000);
});
