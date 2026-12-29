import { V1_ROUTER_HOOKS } from './vm-hooks';
import { componentName, v1ComponentType } from './v1';
import { walkV1Controllers } from './tree';
import type { RouteConfigInfo, RouteHookInfo, RouteHookName, RouteNodeInfo, RouterNavigationEvent, RouterSnapshot } from '../shared/types';
import { entriesOf, fromEntries, isArray, isFunction, isString, keysOf, valuesOf } from './natives';

// aurelia-router's public AppRouter members: routes, navigate, currentInstruction, viewPorts, isNavigating, title
type Router = any;
type Deps = { sanitize: (value: unknown) => unknown; getInstanceId: (controller: any) => string; win?: any };
type HookSlot = { info: RouteHookInfo; holder: any };
// The same entry shape as router.ts's Sources, so getRouteSource answers v1 and v2 alike
export type V1Sources = Map<string, { loaded: boolean; redirect: boolean; Type: Function | null; slots: HookSlot[] | null; fallback: unknown }>;

const ROUTE_HOOKS = V1_ROUTER_HOOKS as RouteHookName[];
const PIPELINE_SLOTS = new Set<string>(['authorize', 'preActivate', 'preRender', 'postRender']);
const classOf = (value: any): Function | null => (isFunction(value) ? value : isFunction(value?.constructor) ? value.constructor : null);

// The app router's pipeline slots hold step classes or instances; aurelia-router calls each step's run
function pipelineSlots(router: Router): HookSlot[] {
  const slots = (router.pipelineProvider?.steps ?? []).filter((slot: any) => PIPELINE_SLOTS.has(slot?.slotName));
  return slots.flatMap((slot: any) =>
    (slot.steps as any[]).map((step) => {
      const Type = classOf(step);
      const run = isFunction(step) ? step.prototype?.run : step?.run;
      return { info: { name: slot.slotName, owner: Type?.name || '?', source: 'pipeline' as const }, holder: { [slot.slotName]: run } };
    }),
  );
}

// Only the active route has a view-model; the hook never loads a route module for the others
function viewModelSlots(viewModel: any, owner: string): HookSlot[] {
  return ROUTE_HOOKS.filter((name) => isFunction(viewModel?.[name])).map((name) => ({ info: { name, owner, source: 'component' as const }, holder: viewModel }));
}

export const isV1Router = (value: any): boolean =>
  isArray(value?.routes) && isFunction(value.navigate) && 'currentInstruction' in value && !!value.viewPorts;

const trimSlash = (value: unknown): string => String(value ?? '').replace(/^\/+/, '');
const queryOf = (instruction: any): string => (instruction?.queryString ? `?${instruction.queryString}` : '');
export const strings = (source: Record<string, unknown> | undefined): Record<string, string> =>
  fromEntries(entriesOf(source ?? {}).filter(([, value]) => value != null).map(([key, value]) => [key, String(value)]));

function componentOf(cfg: any): string | null {
  if (cfg.redirect != null) return null;
  const module = cfg.moduleId ?? cfg.viewPorts?.default?.moduleId ?? cfg.viewModel;
  return isString(module) ? module : isFunction(module) ? module.name || null : null;
}

function configInfo(cfg: any): RouteConfigInfo {
  const strategy = cfg.activationStrategy;
  const info: RouteConfigInfo = {
    viewport: keysOf(cfg.viewPorts ?? {})[0] ?? 'default',
    transitionPlan: isFunction(strategy) ? 'ƒ' : String(strategy ?? 'no-change'),
    caseSensitive: !!cfg.caseSensitive,
    nav: !!cfg.nav,
  };
  if (cfg.name != null && cfg.name !== cfg.route) info.id = String(cfg.name);
  if (cfg.redirect != null) info.redirectTo = String(cfg.redirect);
  return info;
}

// For a child URL, aurelia-router recognizes a JSON clone of the config whose route ends in /*childRoute
const isActiveConfig = (instruction: any, cfg: any): boolean =>
  !!instruction && (instruction.config === cfg || (!!instruction.config?.hasChildRouter && instruction.config.route === `${trimSlash(cfg.route)}/*childRoute`));

const paramsOf = (instruction: any): Record<string, string> => {
  const params = strings(instruction.params);
  if (instruction.config?.hasChildRouter) delete params.childRoute;
  return params;
};

// a navigation that keeps the page leaves the controller out and only names the view-model
const routedController = (vpi: any, roots: any[]): any => {
  const viewModel = vpi?.component?.viewModel;
  return vpi?.controller ?? (viewModel && [...walkV1Controllers(roots)].find(({ controller }) => controller.viewModel === viewModel)?.controller);
};

function routeNodes(router: Router, parentId: string, roots: any[], deps: Deps, sources?: V1Sources): RouteNodeInfo[] {
  const instruction = router.currentInstruction;
  return (router.routes as any[]).map((cfg) => {
    const path = String(cfg.route ?? '');
    const id = `${parentId}/${path}`;
    const active = isActiveConfig(instruction, cfg);
    const vpi: any = active ? valuesOf(instruction.viewPortInstructions ?? {})[0] : undefined;
    const viewModel = vpi?.component?.viewModel;
    const Type = viewModel ? v1ComponentType({ viewModel }) : null;
    const slots = viewModel ? viewModelSlots(viewModel, Type?.name || '?') : null;
    sources?.set(id, { loaded: !!viewModel, redirect: cfg.redirect != null, Type, slots, fallback: null });
    const node: RouteNodeInfo = {
      id,
      path,
      finalPath: active ? trimSlash(instruction.fragment) : '',
      component: componentOf(cfg),
      params: active ? paramsOf(instruction) : {},
      queryParams: active ? strings(instruction.queryParams) : {},
      data: deps.sanitize(cfg.settings ?? {}),
      title: isString(cfg.title) ? cfg.title : null,
      active,
      // A component with configureRouter gets a child router on its viewport instruction
      children: active ? valuesOf(instruction.viewPortInstructions ?? {}).flatMap((vpi: any) => (isV1Router(vpi?.childRouter) ? routeNodes(vpi.childRouter, id, roots, deps, sources) : [])) : [],
      config: configInfo(cfg),
      lazy: false,
      hooks: slots && slots.map((slot) => slot.info),
    };
    // none while the routed component does not exist yet
    const controller = routedController(vpi, roots);
    if (controller) node.componentId = deps.getInstanceId(controller);
    return node;
  });
}

// aurelia-templating-router sets router.container.viewModel to the view-model whose configureRouter ran
function rootComponent(router: Router, roots: any[]): { name: string; Type: Function } | null {
  const viewModel = router.container?.viewModel;
  const Type = viewModel && typeof viewModel === 'object' ? v1ComponentType({ viewModel }) : null;
  if (!Type) return null;
  const root = roots.find((controller) => controller?.viewModel === viewModel);
  return { name: (root && componentName(root)) || Type.name, Type };
}

export function buildV1Snapshot(router: Router, roots: any[], deps: Deps, sources?: V1Sources): RouterSnapshot {
  const win = deps.win ?? globalThis.window;
  const steps = pipelineSlots(router);
  const root = rootComponent(router, roots);
  sources?.set('/', { loaded: true, redirect: false, Type: root?.Type ?? null, slots: steps, fallback: null });
  const instruction = router.currentInstruction;
  const { pathname, search, hash } = win.location;
  return {
    status: 'ok',
    version: 1,
    current: instruction ? { path: trimSlash(instruction.fragment) + queryOf(instruction), url: pathname + search + hash, title: win.document.title || null } : null,
    tree: {
      id: '/',
      path: '',
      finalPath: '',
      component: root?.name ?? null,
      params: {},
      queryParams: {},
      data: {},
      title: isString(router.title) ? router.title : null,
      active: true,
      children: routeNodes(router, '/', roots, deps, sources),
      config: configInfo({}),
      lazy: false,
      hooks: steps.map((slot) => slot.info),
    },
    isNavigating: !!router.isNavigating,
  };
}

// router:navigation:* in the shape of @aurelia/router's au:router:navigation-*, so Router History and Timeline read both alike
const KINDS: Record<string, string> = { processing: 'start', success: 'end', canceled: 'cancel', error: 'error' };
export const V1_NAVIGATION_PREFIX = 'router:navigation:';

const ids = new WeakMap<object, number>();
let nextId = 0;
const idOf = (instruction: unknown): number | null => {
  if (!instruction || typeof instruction !== 'object') return null;
  if (!ids.has(instruction)) ids.set(instruction, ++nextId);
  return ids.get(instruction)!;
};

const triggers = new WeakMap<object, string | null>();
// aurelia-router sets its direction flags before it publishes processing and clears them before the outcome; Back's popstate reaches the hook only after both
const triggerAt = (router: any): string | null => {
  if (!router || router.isNavigatingFirst || router.isNavigatingRefresh) return null;
  return router.isNavigatingBack || router.isNavigatingForward ? 'popstate' : 'api';
};
const triggerOf = (kind: string, instruction: any): string | null => {
  if (!instruction || typeof instruction !== 'object') return null;
  if (kind === 'start' && !triggers.has(instruction)) triggers.set(instruction, triggerAt(instruction.router));
  return triggers.get(instruction) ?? null;
};

function errorText(output: any): string {
  try {
    return isString(output?.message) ? output.message : String(output);
  } catch {
    return 'Navigation failed';
  }
}

/** By router, since the last start: the guard whose redirect the next pipeline follows, and the one that led to the page the last completed pipeline showed */
const redirects = new WeakMap<object, { next?: string; led?: string }>();
/** The guard each stopped pipeline reached last, by the pipeline's result, which the router publishes */
const stoppedBy = new WeakMap<object, string>();

/** The view-models whose canActivate the router asks: pages that come (replace), and pages that stay when their hooks run again (invoke-lifecycle) */
const askedPages = (instruction: any): any[] =>
  entriesOf<any>(instruction.plan).flatMap(([name, { strategy, childNavigationInstruction: child }]) => {
    const page = instruction.viewPortInstructions[name].component.viewModel;
    return [...(/^[ir]/.test(strategy) && page.canActivate ? [page] : []), ...(child ? askedPages(child) : [])];
  });

/** The view-models whose canDeactivate the router asks, found as its findDeactivatable does: below a page that goes, all pages of its child router go too */
const leavingPages = (viewPorts: any, parentGoes?: boolean): any[] =>
  valuesOf<any>(viewPorts ?? {}).flatMap(({ strategy, component, prevComponent: page = component, childNavigationInstruction: child }) => {
    if (!page) return [];
    const goes = parentGoes || strategy === 'replace';
    return [
      ...('canDeactivate' in page.viewModel && (goes || /^i/.test(strategy)) ? [page.viewModel] : []),
      ...leavingPages(goes ? page.childRouter?.currentInstruction?.viewPortInstructions : child?.plan, goes),
    ];
  });

/** The router says only "canceled", so each pipeline notes the guard it reached last, and none once it is past the guards */
function watchPipelines(router: Router): void {
  const provider = router?.pipelineProvider;
  const { steps, createPipeline } = provider ?? {};
  // plan, canDeactivate, load, authorize, canActivate, preActivate: with other steps nobody can tell who stopped a navigation
  if (steps?.[3]?.slotName !== 'authorize' || steps[5]?.slotName !== 'preActivate') return;
  if (!redirects.has(router)) {
    provider.createPipeline = (asksToLeave?: boolean) => {
      const pipeline = createPipeline.call(provider, asksToLeave);
      const { run } = pipeline;
      const authorize = steps[3].steps;
      let guard: string | undefined;
      pipeline.steps = pipeline.steps.map((step: any, index: number) => (instruction: any, next: any) => {
        const at = index - (asksToLeave === false ? 2 : 3);
        const asked = at === authorize.length;
        const leave = index === 1 && asksToLeave !== false;
        const guards = leave ? leavingPages(instruction.plan) : asked ? askedPages(instruction) : [authorize[at]];
        const Type = guards.length === 1 && classOf(guards[0]);
        guard = Type && Type !== Object && Type.name ? `${leave ? 'canDeactivate' : asked ? 'canActivate' : 'authorize'} of ${Type.name}` : undefined;
        return step(instruction, next);
      });
      pipeline.run = (instruction: any) => {
        const running = run.call(pipeline, instruction);
        // beside the router's own handlers, which get the promise as it is; a step can also answer without a result
        running?.then?.((result: any) => {
          const trail = redirects.get(router)!;
          if (result?.completed) trail.led = trail.next;
          else if (guard) stoppedBy.set(result, guard);
          trail.next = result?.output?.navigate && guard;
        })?.then(null, () => {});
        return running;
      };
      return pipeline;
    };
  }
  redirects.set(router, {});
}

/** The au:router:navigation-* event for a v1 router publish; null for complete and child:complete. */
export function v1NavigationEvent(v1Kind: string, args: any): RouterNavigationEvent | null {
  const kind = KINDS[v1Kind];
  if (!kind) return null;
  const instruction = args?.instruction;
  if (kind === 'start') watchPipelines(instruction?.router);
  const event: RouterNavigationEvent = { channel: `au:router:navigation-${kind}`, id: idOf(instruction), instructions: trimSlash(instruction?.fragment) + queryOf(instruction), trigger: triggerOf(kind, instruction) };
  const final = instruction?.router?.currentInstruction;
  // aurelia-router reports a redirect's success on the original instruction; the router's current one is where it ended
  if (kind === 'end' && final && final !== instruction && trimSlash(final.fragment) !== trimSlash(instruction.fragment)) {
    event.redirectedFrom = `/${event.instructions}`;
    event.instructions = trimSlash(final.fragment) + queryOf(final);
  }
  if (kind === 'error') {
    const output = args?.result?.output;
    event.error = errorText(output);
  }
  const guard = event.redirectedFrom ? redirects.get(instruction.router)?.led : kind === 'cancel' && stoppedBy.get(args.result);
  if (guard) event.guard = guard;
  return event;
}

/** The root controller and the routed controllers below it, down the first viewport of each level. */
export function v1RoutedComponents(root: any, instruction: any): Array<{ name: string; controller: any }> {
  const out = root ? [{ name: componentName(root), controller: root }] : [];
  for (let current = instruction; current; ) {
    const viewPort: any = valuesOf(current.viewPortInstructions ?? {})[0];
    const controller = routedController(viewPort, [root]);
    if (!controller) break;
    out.push({ name: componentName(controller), controller });
    current = viewPort.childNavigationInstruction;
  }
  return out;
}

export function installV1RouterTap(ea: any, emit: (kind: 'navigation', event: RouterNavigationEvent) => void, onError?: (error: unknown, route: string) => void): void {
  for (const v1Kind of keysOf(KINDS)) {
    ea.subscribe(`${V1_NAVIGATION_PREFIX}${v1Kind}`, (args: any) => {
      const event = v1NavigationEvent(v1Kind, args)!;
      if (v1Kind === 'error') onError?.(args?.result?.output, `/${event.instructions}`);
      emit('navigation', event);
    });
  }
}
