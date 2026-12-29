import { describe, expect, it } from 'bun:test';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { installV1RouterTap } from '@/hook/router-v1';

const FIXTURE = path.join(import.meta.dir, '..', 'e2e', 'fixtures', 'aurelia1-app', 'node_modules');
const load = (name: string): Promise<any> => import(path.join(FIXTURE, name, 'dist', 'commonjs', `${name}.js`));

type Pages = Record<string, new () => any>;
interface Options { routes: any[]; pages: Pages; steps?: any[]; slots?: Record<string, any[]>; change?: (provider: any) => void; late?: boolean }

class InvoiceList {
  canActivate(): unknown {
    return false;
  }
}
class Orders {}
class AuthorizeStep {
  run(_: unknown, next: any) {
    return next();
  }
}
class RoleStep {
  run(_: unknown, next: any) {
    return next.cancel();
  }
}

/** The AppRouter of the Aurelia 1 fixture on a history without a browser and with pages that need no module */
async function realRouter({ routes, pages, steps = [], slots = {}, change, late }: Options) {
  // the decorators of aurelia-dependency-injection need its metadata functions
  await load('aurelia-polyfills');
  const [{ AppRouter, RouteLoader, Redirect }, { Container }, { History }, { EventAggregator }] = await Promise.all(
    ['aurelia-router', 'aurelia-dependency-injection', 'aurelia-history', 'aurelia-event-aggregator'].map(load),
  );
  const viewPort = () => ({ process: async () => {}, swap: () => {} });
  const container = new Container();
  const loaded: string[] = [];
  let handler: (url: string) => Promise<unknown>;
  const state: Record<string, unknown> = {};
  container.registerInstance(History, {
    activate: (options: any) => void (handler = options.routeHandler),
    getAbsoluteRoot: () => '',
    getState: (key: string) => state[key],
    setState: (key: string, value: unknown) => void (state[key] = value),
    setTitle: () => {},
    navigate: (url: string, options: any) => (options?.trigger === false ? true : handler(url.replace(/^#?\//, ''))),
  });
  container.registerInstance(RouteLoader, {
    async loadRoute(router: any, config: any) {
      loaded.push(config.moduleId);
      const childContainer = router.container.createChild();
      childContainer.getChildRouter = () => {
        const child = router.createChild(childContainer);
        child.registerViewPort(viewPort(), 'default');
        return child;
      };
      return { viewModel: new pages[config.moduleId](), childContainer };
    },
  });
  const router = container.get(AppRouter);
  const ea = container.get(EventAggregator);
  await router.configure((config: any) => {
    for (const step of steps) config.addAuthorizeStep(step);
    for (const [slot, list] of Object.entries(slots)) for (const step of list) config.addPipelineStep(slot, step);
    config.map(routes);
  });
  change?.(router.pipelineProvider);
  container.viewModel = {};
  const events: any[] = [];
  const tap = () => installV1RouterTap(ea, (_, event) => void events.push(event));
  if (!late) tap();
  router.viewPorts.default = viewPort();
  router.isActive = true;
  router.history.activate({ routeHandler: router.loadUrl.bind(router) });
  /** Ends with the outcome of this navigation, also when others ran inside it */
  const go = async (url: string) => {
    const done = new Promise((resolve) => ea.subscribeOnce('router:navigation:complete', resolve));
    void router.navigate(url);
    await done;
    const { channel, instructions, guard, redirectedFrom } = events.at(-1) ?? {};
    return { kind: channel?.split('-').at(-1), instructions, guard, from: redirectedFrom };
  };
  return { go, tap, router, events, loaded, Redirect };
}

const route = (name: string, moduleId = name, extra = {}) => ({ route: name, name: name || 'start', moduleId, ...extra });
const ROUTES = [route('', 'home'), route('orders'), route('invoices')];
const PAGES: Pages = { home: class Home {}, orders: Orders, invoices: InvoiceList };

describe.skipIf(!existsSync(path.join(FIXTURE, 'aurelia-router')))('the guard of an Aurelia 1 navigation, with aurelia-router itself', () => {
  const redirecting = async (url = 'orders') => {
    const { Redirect } = await load('aurelia-router');
    return class InvoiceList {
      canActivate() {
        return new Redirect(url);
      }
    };
  };

  it('names the canActivate that redirects behind an authorize step that passed', async () => {
    const { go } = await realRouter({ routes: ROUTES, pages: { ...PAGES, invoices: await redirecting() }, steps: [AuthorizeStep] });
    expect(await go('')).toEqual({ kind: 'end', instructions: '', guard: undefined, from: undefined });
    expect(await go('invoices')).toEqual({ kind: 'end', instructions: 'orders', guard: 'canActivate of InvoiceList', from: '/invoices' });
    expect((await go('')).guard).toBeUndefined();
    expect((await go('invoices')).guard).toBe('canActivate of InvoiceList');
  });

  it.each([
    ['false', () => false],
    ['a promise of false', async () => false],
    ['a rejected promise without an error', () => Promise.reject('no')],
  ])('names the canActivate that answers %s', async (_, answer) => {
    class InvoiceList {
      canActivate = answer;
    }
    const { go } = await realRouter({ routes: ROUTES, pages: { ...PAGES, invoices: InvoiceList } });
    await go('');
    expect(await go('invoices')).toMatchObject({ kind: 'cancel', guard: 'canActivate of InvoiceList' });
  });

  it('names the canActivate that navigates elsewhere itself and returns false', async () => {
    let router: any;
    class InvoiceList {
      canActivate() {
        void router.navigate('orders');
        return false;
      }
    }
    const app = await realRouter({ routes: ROUTES, pages: { ...PAGES, invoices: InvoiceList } });
    router = app.router;
    await app.go('');
    expect(await app.go('invoices')).toMatchObject({ kind: 'cancel', guard: 'canActivate of InvoiceList' });
  });

  it('gives no guard to an error in canActivate', async () => {
    class InvoiceList {
      canActivate() {
        throw new Error('broken');
      }
    }
    const { go } = await realRouter({ routes: ROUTES, pages: { ...PAGES, invoices: InvoiceList } });
    expect(await go('invoices')).toMatchObject({ kind: 'error', guard: undefined });
  });

  it('names the authorize step that stopped it, as a class and as an object of a class, and none without a class', async () => {
    const guardWith = async (steps: any[]) => {
      const { go } = await realRouter({ routes: ROUTES, pages: PAGES, steps });
      const result = await go('invoices');
      expect(result.kind).toBe('cancel');
      return result.guard;
    };
    expect(await guardWith([RoleStep])).toBe('authorize of RoleStep');
    expect(await guardWith([new RoleStep()])).toBe('authorize of RoleStep');
    expect(await guardWith([AuthorizeStep, RoleStep])).toBe('authorize of RoleStep');
    expect(await guardWith([{ run: (_: unknown, next: any) => next.cancel() }])).toBeUndefined();
  });

  it('names nobody for a canDeactivate, also of a page with a canActivate and with an authorize step', async () => {
    class Home {
      canDeactivate() {
        return false;
      }
    }
    const { go } = await realRouter({ routes: ROUTES, pages: { ...PAGES, home: Home }, steps: [AuthorizeStep] });
    await go('');
    expect(await go('invoices')).toMatchObject({ kind: 'cancel', guard: undefined });
  });

  const shop = (list: new () => any, canActivate?: () => unknown, childRoutes?: any[]) => {
    class Shop {
      configureRouter(config: any) {
        config.map(childRoutes ?? [route('', 'orders'), route('invoices')]);
      }
    }
    if (canActivate) (Shop.prototype as any).canActivate = canActivate;
    return { routes: [route('', 'home'), route('shop')], pages: { ...PAGES, invoices: list, shop: Shop }, steps: [AuthorizeStep] };
  };

  it('names the page of a child router, and nobody when its parent comes with a canActivate too', async () => {
    const child = await realRouter(shop(InvoiceList));
    expect(await child.go('shop/invoices')).toMatchObject({ kind: 'cancel', guard: 'canActivate of InvoiceList' });
    const both = await realRouter(shop(InvoiceList, () => true));
    expect(await both.go('shop/invoices')).toMatchObject({ kind: 'cancel', guard: undefined });
  });

  it('does not count a parent page that stays', async () => {
    const { go } = await realRouter(shop(InvoiceList, () => true));
    expect(await go('shop')).toMatchObject({ kind: 'end' });
    expect(await go('shop/invoices')).toMatchObject({ kind: 'cancel', guard: 'canActivate of InvoiceList' });
  });

  it('counts a page that stays when its hooks run again', async () => {
    class UserDetail {
      canActivate({ id }: any) {
        return id !== '2';
      }
    }
    const { go } = await realRouter({ routes: [route('users/:id', 'user')], pages: { user: UserDetail } });
    await go('users/1');
    expect(await go('users/2')).toMatchObject({ kind: 'cancel', guard: 'canActivate of UserDetail' });
  });

  it('gives no guard to a redirect route, at the top and in a child router', async () => {
    const top = await realRouter({ routes: [...ROUTES, { route: 'old', redirect: 'orders' }], pages: PAGES, steps: [AuthorizeStep] });
    expect(await top.go('old')).toEqual({ kind: 'end', instructions: 'orders', guard: undefined, from: '/old' });
    const child = await realRouter(shop(InvoiceList, undefined, [{ route: '', redirect: 'orders' }, route('orders')]));
    expect(await child.go('shop')).toMatchObject({ kind: 'end', guard: undefined });
  });

  it.each([
    ['a redirect route led to the page with the guard', 'old', { route: 'old', redirect: 'invoices' }, 'orders'],
    ['the guard led to a redirect route', 'invoices', { route: 'old', redirect: 'orders' }, 'old'],
    ['two guards redirected', 'bills', route('bills'), 'orders'],
  ])('names nobody when %s', async (_, url, extra, target) => {
    const pages = { ...PAGES, invoices: await redirecting(target), bills: await redirecting('invoices') };
    const { go } = await realRouter({ routes: [...ROUTES, extra], pages });
    expect(await go(url)).toEqual({ kind: 'end', instructions: 'orders', guard: undefined, from: `/${url}` });
  });

  it('names nobody when a guard redirected to a page whose guard, or a later step, stopped the navigation', async () => {
    const guards = await realRouter({ routes: [...ROUTES, route('bills')], pages: { ...PAGES, bills: await redirecting('invoices') } });
    await guards.go('');
    expect(await guards.go('bills')).toMatchObject({ kind: 'cancel', guard: undefined });
    for (const slot of ['preActivate', 'postRender']) {
      const later = await realRouter({ routes: ROUTES, pages: { ...PAGES, invoices: await redirecting() }, slots: { [slot]: [RoleStep] } });
      expect(await later.go('invoices')).toMatchObject({ kind: 'cancel', guard: undefined });
    }
  });

  it('names nobody when a later step stopped the navigation', async () => {
    class InvoiceList {
      canActivate() {
        return true;
      }
    }
    for (const slot of ['preActivate', 'preRender', 'postRender']) {
      const { go } = await realRouter({ routes: ROUTES, pages: { ...PAGES, invoices: InvoiceList }, steps: [AuthorizeStep], slots: { [slot]: [RoleStep] } });
      expect(await go('invoices')).toMatchObject({ kind: 'cancel', guard: undefined });
    }
  });

  it('names nobody when a page navigates on after it was let in', async () => {
    let router: any;
    class InvoiceList {
      canActivate() {
        return true;
      }
      activate() {
        void router.navigate('orders');
      }
    }
    const app = await realRouter({ routes: ROUTES, pages: { ...PAGES, invoices: InvoiceList } });
    router = app.router;
    expect(await app.go('invoices')).toMatchObject({ kind: 'end', instructions: 'orders', guard: undefined });
  });

  it('adds nothing to a pipeline with other steps, and names nobody there', async () => {
    class Extra extends AuthorizeStep {}
    let runs: unknown[] = [];
    const change = (provider: any) => {
      provider.steps.splice(4, 0, Extra);
      runs = provider.steps.map((step: any) => provider.container.get(step).run);
    };
    const { go, router } = await realRouter({ routes: ROUTES, pages: PAGES, change });
    expect(await go('invoices')).toMatchObject({ kind: 'cancel', guard: undefined });
    const { container, steps } = router.pipelineProvider;
    expect(steps.every((step: any, i: number) => container.get(step).run === runs[i])).toBe(true);
  });

  it('names nobody for a navigation that began before DevTools listened', async () => {
    let answer: (value: boolean) => void = () => {};
    let asked: () => void = () => {};
    const waiting = new Promise<void>((resolve) => (asked = resolve));
    class InvoiceList {
      canActivate() {
        asked();
        return new Promise((resolve) => (answer = resolve));
      }
    }
    const app = await realRouter({ routes: ROUTES, pages: { ...PAGES, invoices: InvoiceList }, late: true });
    const result = app.go('invoices');
    await waiting;
    app.tap();
    answer(false);
    expect(await result).toMatchObject({ kind: 'cancel', guard: undefined });
  });

  it('loads only the pages the router asks for', async () => {
    const { go, loaded } = await realRouter({ routes: ROUTES, pages: PAGES, steps: [AuthorizeStep] });
    await go('');
    await go('invoices');
    expect(loaded).toEqual(['home', 'invoices']);
  });
});
