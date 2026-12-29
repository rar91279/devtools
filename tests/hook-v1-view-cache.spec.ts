import { afterEach, describe, expect, it } from 'bun:test';
import { existsSync } from 'node:fs';
import path from 'node:path';
import './setup';
import { createLeakCheck } from '@/hook/leaks';
import { buildV1Tree } from '@/hook/tree';
import type { ComponentNode, LeakReport } from '@/shared/types';

const FIXTURE = path.join(import.meta.dir, '..', 'e2e', 'fixtures', 'aurelia1-app', 'node_modules');
const load = (name: string): Promise<any> => import(path.join(FIXTURE, name, 'dist', 'commonjs', `${name}.js`));

type Type = new () => any;
type Elements = Record<string, string | [string, Type]>;
interface Options { root: string; elements: Elements; pages?: Elements; routes?: any[] }

async function until(done: () => boolean, what: string): Promise<void> {
  for (let i = 0; i < 2000; i++) {
    if (done()) return;
    await new Promise((resolve) => setTimeout(resolve, 1));
  }
  throw new Error(`never happened: ${what}`);
}

let running: any;
afterEach(() => {
  running?.leaks.cancel();
  running?.host.remove();
  delete (window as any).pageCache;
  running = undefined;
});

/** A real Aurelia 1 app with the packages of the fixture; its router gets a history without a browser */
async function start({ root, elements, pages = {}, routes }: Options) {
  await load('aurelia-polyfills');
  (await load('aurelia-pal-browser')).initialize();
  const [{ Aurelia, Origin }, templating, { Loader }, { History }, binding, resources, router] = await Promise.all(
    ['aurelia-framework', 'aurelia-templating', 'aurelia-loader', 'aurelia-history', 'aurelia-templating-binding', 'aurelia-templating-resources', 'aurelia-templating-router'].map(load),
  );
  const make = (list: Elements): Record<string, Type> =>
    Object.fromEntries(
      Object.entries(list).map(([name, given]) => {
        const [template, Given] = typeof given === 'string' ? [given, class {}] : given;
        const className = name.replace(/(^|-)(\w)/g, (_, _dash, letter) => letter.toUpperCase());
        const Element = { [className]: class extends Given {} }[className];
        templating.customElement(name)(Element);
        templating.inlineView(template.startsWith('<template') ? template : `<template>${template}</template>`)(Element);
        return [name, Element];
      }),
    );
  const pageTypes = make(pages);
  class TestLoader extends Loader {
    map() {}
    addPlugin() {}
    normalizeSync(id: string) {
      return id;
    }
    async normalize(id: string) {
      return id;
    }
    async loadModule(id: string) {
      if (!pageTypes[id]) return load(id);
      const module = { [pageTypes[id].name]: pageTypes[id] };
      Origin.set(module, new Origin(id, 'default'));
      return module;
    }
    loadAllModules(ids: string[]) {
      return Promise.all(ids.map((id) => this.loadModule(id)));
    }
  }
  const aurelia = new Aurelia(new TestLoader());
  binding.configure(aurelia.use);
  for (const name of ['If', 'Else', 'Repeat', 'Compose']) aurelia.use.globalResources(resources[name]);
  aurelia.use.globalResources(...Object.values(make(elements)));
  if (routes) {
    let handler: (url: string) => Promise<unknown>;
    router.configure(aurelia.use);
    aurelia.container.registerInstance(History, {
      activate: (options: any) => {
        handler = options.routeHandler;
        return handler('');
      },
      deactivate: () => {},
      getAbsoluteRoot: () => '',
      getState: () => undefined,
      setState: () => {},
      setTitle: () => {},
      navigate: (url: string) => handler(url.replace(/^#?\//, '')),
    });
  }
  await aurelia.start();
  class App {
    show = true;
    items = [1, 2];
    page: unknown = null;
    router: any;
    configureRouter(config: any, own: any) {
      config.map(routes!.map((route) => ({ ...route, layoutViewModel: pageTypes[route.layout] })));
      this.router = own;
    }
  }
  if (!routes) delete (App.prototype as any).configureRouter;
  templating.inlineView(`<template>${root}</template>`)(App);
  const host = document.body.appendChild(document.createElement('div'));
  await aurelia.setRoot(App, host);
  await until(() => aurelia.root?.isAttached !== false && !!aurelia.root?.viewModel, 'the app started');
  const ids = new Map<any, string>();
  const idOf = (controller: any) => ids.get(controller) ?? (ids.set(controller, `aui-${ids.size}`), ids.get(controller)!);
  let time = 1000;
  const leaks = createLeakCheck({
    records: () => [{ aurelia, container: aurelia.container, host, version: 1 } as any],
    win: window, getInstanceId: idOf, counts: () => ({}) as any, now: () => time++, pageLog: () => {},
    // everything removed counts as still in memory, so what is kept or leaked is decided by the walk alone
    weakRef: (value: any) => ({ deref: () => value }),
  });
  const vm = aurelia.root.viewModel;
  const text = () => (host.textContent ?? '').replace(/\s+/g, ' ').trim();
  const shows = (expected: string) => until(() => text() === expected, `the text "${expected}", it is "${text()}"`);
  const names = (nodes: ComponentNode[]): string[] => nodes.flatMap((node) => [node.name, ...names(node.children)]);
  running = { host, leaks };
  return { aurelia, vm, pageTypes, leaks, shows, text, tree: () => names(buildV1Tree([aurelia.root], idOf, true)!.apps) };
}

/** The names the check calls leaked and kept, after a first round trip and what `remove` takes away in the second */
async function check(app: Awaited<ReturnType<typeof start>>, remove: () => Promise<void>, restore: () => Promise<void>): Promise<LeakReport> {
  expect(app.leaks.start()).toEqual({ step: 'first-trip', agent: undefined });
  await remove();
  await restore();
  app.leaks.next();
  await remove();
  const report = app.leaks.finish(true);
  if ('error' in report) throw new Error(report.error);
  return report;
}
const summary = ({ leaked, kept }: LeakReport) => ({ leaked: leaked.map((row) => `${row.name} ${row.count}`).sort(), kept: kept.map((row) => `${row.name} ${row.count}`).sort() });
type App = Awaited<ReturnType<typeof start>>;

class Listening {
  resized = () => {};
  attached() {
    window.addEventListener('resize', this.resized);
  }
}
class Tidy extends Listening {
  detached() {
    window.removeEventListener('resize', this.resized);
  }
}

describe.skipIf(!existsSync(FIXTURE))('the leak check on real Aurelia 1 view caches', () => {
  const flip = (app: App, shown: string) => [
    async () => { app.vm.show = false; await app.shows(''); },
    async () => { app.vm.show = true; await until(() => app.text().startsWith(shown), `it shows "${shown}"`); },
  ] as const;
  const card = (type?: Type): Elements => ({ 'user-card': type ? ['card', type] : 'card' });

  describe('a router layout with view-cache', () => {
    const layoutApp = (Nav: Type = Tidy, layout = '<template view-cache="*">') => start({
      root: '<router-view></router-view>',
      elements: { 'nav-bar': ['nav', Nav], ...card() },
      pages: { 'shell-layout': `${layout}<div><nav-bar></nav-bar> <slot></slot></div></template>`, 'home-page': '<p>home <user-card></user-card></p>', 'plain-page': '<p>plain</p>' },
      routes: [{ route: '', name: 'home', moduleId: 'home-page', layout: 'shell-layout' }, { route: 'plain', name: 'plain', moduleId: 'plain-page' }],
    });
    const go = (app: App) => [
      async () => { await app.vm.router.navigate('plain'); await app.shows('plain'); },
      async () => { await app.vm.router.navigate(''); await until(() => /^nav.*home card$/.test(app.text()), 'the home page shows'); },
    ] as const;

    it('is kept with its page while both wait in the cache', async () => {
      const app = await layoutApp();
      expect(summary(await check(app, ...go(app)))).toEqual({ leaked: [], kept: ['home-page 1', 'nav-bar 1', 'shell-layout 1', 'user-card 1'] });
    });

    it('reports the component in it that left a window listener behind, and only that one', async () => {
      const app = await layoutApp(Listening);
      const report = await check(app, ...go(app));
      expect(summary(report)).toEqual({ leaked: ['nav-bar 1'], kept: ['home-page 1', 'shell-layout 1', 'user-card 1'] });
      expect(report.leaked[0].reasons[0]).toEqual({ kind: 'listener', target: 'window', type: 'resize', hook: 'attached' });
    });

    it('is reported without view-cache', async () => {
      const app = await layoutApp(Tidy, '<template>');
      expect(summary(await check(app, ...go(app)))).toEqual({ leaked: ['home-page 1', 'nav-bar 1', 'shell-layout 1', 'user-card 1'], kept: [] });
    });
  });

  describe('a repeat with view-cache', () => {
    const rows = (cache: string, type?: Type) => start({ root: `<span repeat.for="item of items" ${cache}><user-card></user-card></span>`, elements: card(type) });
    const change = (app: App) => [
      async () => { app.vm.items = []; await app.shows(''); },
      async () => { app.vm.items = [1, 2]; await app.shows('cardcard'); },
    ] as const;

    it('keeps the components of its removed rows', async () => {
      const app = await rows('view-cache="*"');
      expect(summary(await check(app, ...change(app)))).toEqual({ leaked: [], kept: ['user-card 2'] });
    });

    it('keeps them also when the repeat itself is gone', async () => {
      const app = await start({ root: '<div if="condition.bind: show; cache.bind: false"><span repeat.for="item of items" view-cache="*"><user-card></user-card></span></div>', elements: card() });
      expect(summary(await check(app, ...flip(app, 'cardcard')))).toEqual({ leaked: [], kept: ['user-card 2'] });
    });

    it('reports the rows beyond the number the cache takes', async () => {
      const app = await rows('view-cache="1"');
      expect(summary(await check(app, ...change(app)))).toEqual({ leaked: ['user-card 1'], kept: ['user-card 1'] });
    });

    it('reports a row that left its listener behind', async () => {
      const app = await rows('view-cache="*"', Listening);
      const report = await check(app, ...change(app));
      expect(summary(report)).toEqual({ leaked: ['user-card 2'], kept: [] });
      expect(report.leaked[0].reasons[0].kind).toBe('listener');
    });

    it('reports removed rows without view-cache that a global array holds', async () => {
      const held: unknown[] = ((window as any).pageCache = []);
      const app = await rows('', class { attached() { held.push(this); } });
      const report = await check(app, ...change(app));
      expect(summary(report)).toEqual({ leaked: ['user-card 2'], kept: [] });
      expect(report.leaked[0].reasons).toContainEqual({ kind: 'path', path: expect.stringMatching(/^window\.pageCache\[\d\]$/) as any });
    });

    it('keeps what an if inside the cached row hides', async () => {
      const app = await start({ root: '<span repeat.for="item of items" view-cache="*"><b if.bind="show"><user-card></user-card></b></span>', elements: card() });
      const report = await check(app,
        async () => { app.vm.show = false; await app.shows(''); app.vm.items = []; await until(() => !running.host.querySelector('span'), 'the rows are gone'); },
        async () => { app.vm.show = true; app.vm.items = [1, 2]; await app.shows('cardcard'); });
      expect(summary(report)).toEqual({ leaked: [], kept: ['user-card 2'] });
    });
  });

  describe('a slot that hands its content on, in a hidden if', () => {
    const slotApp = (condition: string) => start({
      root: `<div ${condition}>shown<outer-panel></outer-panel></div>`,
      elements: { 'inner-panel': '<i><slot></slot></i>', 'help-text': 'help', 'outer-panel': '<inner-panel><slot><help-text></help-text></slot></inner-panel>' },
    });

    it('keeps its default content, which the tree still leaves out', async () => {
      const app = await slotApp('if.bind="show"');
      expect(summary(await check(app, ...flip(app, 'shown')))).toEqual({ leaked: [], kept: ['help-text 1', 'inner-panel 1', 'outer-panel 1'] });
      expect(app.tree()).toEqual(['app', 'if', 'outer-panel', 'inner-panel']);
    });

    it('reports it when the if keeps nothing', async () => {
      const app = await slotApp('if="condition.bind: show; cache.bind: false"');
      expect(summary(await check(app, ...flip(app, 'shown')))).toEqual({ leaked: ['help-text 1', 'inner-panel 1', 'outer-panel 1'], kept: [] });
    });
  });

  it('keeps what an if inside a hidden if hides', async () => {
    const app = await start({ root: '<div if.bind="show"><b if.bind="items.length"><user-card></user-card></b></div>', elements: card() });
    const report = await check(app,
      async () => { app.vm.items = []; await app.shows(''); app.vm.show = false; await until(() => !running.host.querySelector('div'), 'the outer if hides'); },
      async () => { app.vm.show = true; app.vm.items = [1]; await app.shows('card'); });
    expect(summary(report)).toEqual({ leaked: [], kept: ['user-card 1'] });
  });

  it('reports the earlier component of a view that the cache gave to a new one', async () => {
    const app = await start({
      root: '<router-view></router-view>', elements: card(),
      pages: { 'home-page': '<template view-cache="*"><p>home <user-card></user-card></p></template>', 'plain-page': '<p>plain</p>' },
      routes: [{ route: '', name: 'home', moduleId: 'home-page' }, { route: 'plain', name: 'plain', moduleId: 'plain-page' }],
    });
    const leave = async () => { await app.vm.router.navigate('plain'); await app.shows('plain'); };
    const enter = async () => { await app.vm.router.navigate(''); await app.shows('home card'); };
    const report = await check(app, async () => { await leave(); await enter(); await leave(); }, enter);
    expect(summary(report)).toEqual({ leaked: ['home-page 1', 'plain-page 1'], kept: ['home-page 1', 'user-card 1'] });
  });

  it('keeps a composed view with view-cache, and puts the view factory back when the check ends', async () => {
    const app = await start({ root: '<compose if.bind="show" view-model="home-page"></compose>', elements: card(), pages: { 'home-page': '<template view-cache="*"><p><user-card></user-card></p></template>' } });
    await app.shows('card');
    const proto = Object.getPrototypeOf(app.aurelia.root.view.viewFactory);
    const original = proto.returnViewToCache;
    const report = await check(app, async () => { app.vm.show = false; await app.shows(''); expect(proto.returnViewToCache === original).toBe(false); }, async () => { app.vm.show = true; await app.shows('card'); });
    expect(summary(report).leaked).toEqual([]);
    expect(proto.returnViewToCache === original).toBe(true);
  });
});
