import { describe, it, expect, beforeEach, afterEach } from 'bun:test';
import './setup';
import path from 'path';
import { install } from '@/hook/install';
import { createOriginsBench, ORIGINS_CASES, ORIGINS_HEAD, originsRow, type OriginsTarget } from '../e2e/helpers/origins-bench';

// The apps' own packages, so both versions run their real publish and dispatch
const fixtureModule = (app: string, file: string): Promise<any> => import(path.join(import.meta.dir, '..', 'e2e', 'fixtures', app, 'node_modules', file));

async function v2Target(): Promise<Omit<OriginsTarget, 'hook'>> {
  const { DI, IEventAggregator } = await fixtureModule('aurelia-app', '@aurelia/kernel/dist/esm/index.mjs');
  const { IAppTask } = await fixtureModule('aurelia-app', '@aurelia/runtime-html/dist/esm/index.mjs');
  const { IStore, StateDefaultConfiguration } = await fixtureModule('aurelia-app', '@aurelia/state/dist/esm/index.mjs');
  const container = DI.createContainer();
  container.register(StateDefaultConfiguration.init({ count: 0 }, (state: { count: number }) => ({ count: state.count + 1 })));
  for (const task of container.getAll(IAppTask)) if (task.slot === 'creating') task.run();
  const ea = container.get(IEventAggregator);
  const store = container.get(IStore);
  (document.body as any).$aurelia = { root: { controller: null }, container };
  return {
    ea,
    dispatch: () => store.dispatch({ type: 'increment' }),
    listen: () => {
      const subscriber = { handleStateChange: () => undefined };
      store.subscribe(subscriber);
      return () => store.unsubscribe(subscriber);
    },
  };
}

async function v1Target(): Promise<Omit<OriginsTarget, 'hook'>> {
  const { EventAggregator } = await fixtureModule('aurelia1-app', 'aurelia-event-aggregator/dist/commonjs/aurelia-event-aggregator.js');
  const { Store } = await fixtureModule('aurelia1-app', 'aurelia-store/dist/commonjs/aurelia-store.js');
  // The Store marks each dispatch on the platform that aurelia-pal-browser fills in
  const { PLATFORM } = await fixtureModule('aurelia1-app', 'aurelia-pal/dist/commonjs/aurelia-pal.js');
  PLATFORM.performance = performance;
  const ea = new EventAggregator();
  const store = new Store({ count: 0 });
  store.registerAction('increment', (state: { count: number }) => ({ count: state.count + 1 }));
  const instances = new Map([EventAggregator, Store].map((key, i) => [key, { strategy: 0, state: [ea, store][i] }]));
  (document.body as any).aurelia = { root: {}, container: { parent: null, _resolvers: instances } };
  return {
    ea,
    dispatch: () => store.dispatch('increment'),
    listen: () => {
      const subscription = store.state.subscribe(() => undefined);
      return () => subscription.unsubscribe();
    },
  };
}

describe.skipIf(!process.env.ORIGINS_BENCH)('Record origins bench (ORIGINS_BENCH=1)', () => {
  const limit = Error.stackTraceLimit;
  // Bun drops a changed limit once the hook's code is warm (10 frames instead of 30); V8 does not
  beforeEach(() => {
    Error.stackTraceLimit = 30;
  });
  afterEach(() => {
    Error.stackTraceLimit = limit;
    delete (document.body as any).$aurelia;
    delete (document.body as any).aurelia;
  });

  for (const [version, target] of [[2, v2Target], [1, v1Target]] as const) {
    it(`times publish and dispatch on Aurelia ${version}`, async () => {
      const parts = await target();
      const bench = createOriginsBench({ ...parts, hook: install({}).hooks });
      const rows: string[] = [];
      for (const test of ORIGINS_CASES) rows.push(originsRow(version, test, await bench.time(test)));
      const off = await bench.fill(false);
      const on = await bench.fill(true);
      console.log([ORIGINS_HEAD, ...rows, `Aurelia ${version} full logs: ${JSON.stringify({ off, on })}`].join('\n'));
      expect([off.messageChars, off.actionChars]).toEqual([0, 0]);
      expect(on.messageChars).toBeGreaterThan(0);
      expect(on.actionChars).toBeGreaterThan(0);
    }, 300000);
  }
});
