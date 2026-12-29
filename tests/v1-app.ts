import path from 'node:path';
import './setup';

/** Tests with it skip themselves when the packages of the fixture are not installed */
export const FIXTURE = path.join(import.meta.dir, '..', 'e2e', 'fixtures', 'aurelia1-app', 'node_modules');
const load = (name: string): Promise<any> => import(path.join(FIXTURE, name, 'dist', 'commonjs', `${name}.js`));

export type Type = new () => any;
/** The template, or with it the view-model class and its bindables */
export type Elements = Record<string, string | [template: string, type?: Type, bindables?: string[]]>;
export interface Options { root: string; elements: Elements; pages?: Elements; routes?: any[] }

/** Waits for a state of the app; fails after two seconds or more, so a wrong expectation does not hang the run */
export async function until(done: () => boolean, what: string): Promise<void> {
  for (let i = 0; i < 2000; i++) {
    if (done()) return;
    await new Promise((resolve) => setTimeout(resolve, 1));
  }
  throw new Error(`never happened: ${what}`);
}

/** A real Aurelia 1 app with the packages of the fixture; its router gets a history without a browser */
export async function startV1App({ root, elements, pages = {}, routes }: Options) {
  await load('aurelia-polyfills');
  (await load('aurelia-pal-browser')).initialize();
  const [{ Aurelia, Origin }, templating, { Loader }, { History }, binding, resources, router] = await Promise.all(
    ['aurelia-framework', 'aurelia-templating', 'aurelia-loader', 'aurelia-history', 'aurelia-templating-binding', 'aurelia-templating-resources', 'aurelia-templating-router'].map(load),
  );
  const make = (list: Elements): Record<string, Type> =>
    Object.fromEntries(
      Object.entries(list).map(([name, given]) => {
        const [template, Given = class {}, bindables = []] = typeof given === 'string' ? [given] : given;
        const className = name.replace(/(^|-)(\w)/g, (_, _dash, letter) => letter.toUpperCase());
        const Element = { [className]: class extends Given {} }[className];
        templating.customElement(name)(Element);
        for (const bindable of bindables) templating.bindable(bindable)(Element);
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
  const text = () => (host.textContent ?? '').replace(/\s+/g, ' ').trim();
  const shows = (expected: string) => until(() => text() === expected, `the text "${expected}", it is "${text()}"`);
  return { aurelia, vm: aurelia.root.viewModel, host, pageTypes, text, shows };
}
