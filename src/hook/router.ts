import type { HookCallError, PageLoad, RouteConfigInfo, RouteHookInfo, RouteHookName, RouteNodeInfo, RouterNavigationEvent, RouterSnapshot, RouteTestResult } from '../shared/types';
import type { AppRecord } from './apps';
import { getByName } from './di';
import { buildV1Snapshot, installV1RouterTap, isV1Router } from './router-v1';
import { eventAggregatorOf, v1Instance, v1Roots } from './v1';
import { originalOf } from './vm-hooks';

// Public @aurelia/router members only: routeTree, isNavigating, currentTr, load, options, RouteNode fields, routeConfigContext.childRoutes/config, Controller.lifecycleHooks
type Router = any;
type Controller = any;

export type RouterLookup = { router: Router; container: any } | { status: 'no-router' | 'unsupported' };

export interface SnapshotDeps {
  controllers: () => Iterable<Controller>;
  getInstanceId: (controller: Controller) => string;
  sanitize: (value: unknown) => unknown;
  win?: any;
}

const META = (Symbol as any).metadata ?? Symbol.for('Symbol.metadata');
const LAZY = '(lazy)';

const errorOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

const attempt = <T>(read: () => T, fallback: T): T => {
  try {
    return read();
  } catch {
    return fallback;
  }
};

export function findRouter(records: AppRecord[]): RouterLookup {
  for (const record of records) {
    if (record.version === 1) {
      const router = v1Instance(record.container, isV1Router);
      if (router) return { router, container: record.container };
      continue;
    }
    const router = getByName(record.container, 'IRouter');
    if (!router) continue;
    // router-direct registers the same IRouter friendlyName but has no routeTree
    if (!('routeTree' in router)) return { status: 'unsupported' };
    return { router, container: record.container };
  }
  return { status: 'no-router' };
}

function componentName(component: any): string | null {
  if (typeof component === 'string') return component;
  if (typeof component?.name === 'string' && component.Type) return component.name;
  if (typeof component !== 'function') return null;
  return component[META]?.['au:resource:custom-element']?.name ?? component.$au?.name ?? null;
}

const stringRecord = (source: Record<string, unknown> | undefined): Record<string, string> =>
  Object.fromEntries(Object.entries(source ?? {}).filter(([, value]) => value != null).map(([key, value]) => [key, String(value)]));

// rc.2 keeps the route pattern in finalPath, so params are filled in by name
const fillParams = (path: string, params: Record<string, string>): string =>
  String(path ?? '').replace(/:(\w+)\??/g, (match, name) => params[name] ?? match);

function titleOf(node: any): string | null {
  const title = attempt(() => (typeof node.title === 'function' ? node.title(node) : node.title), null);
  return typeof title === 'string' ? title : null;
}

// The router adds `<path>/*$$residue` routes for child routing; the bare one is what an unknown path lands on
const withoutResidue = (path: unknown): string => String(path ?? '').replace(/\/?\*\$\$residue$/, '');

function isActiveEntry(entry: any, children: any[]): boolean {
  const component = attempt(() => entry.component, undefined);
  const paths = attempt(() => entry.path, null);
  return children.some((child) => (component && child.component?.Type === component) || (Array.isArray(paths) && paths.includes(withoutResidue(child.path))));
}

const HOOK_NAMES: RouteHookName[] = ['canLoad', 'loading', 'loaded', 'canUnload', 'unloading'];
const NOT_LOADED = 'Component is not loaded yet';

interface HookSlot { info: RouteHookInfo; holder: any }
interface RouteSource { loaded: boolean; redirect: boolean; Type: Function | null; slots: HookSlot[] | null; fallback: unknown }
type Sources = Map<string, RouteSource>;

interface DetailSource {
  config: () => any;
  lazy: boolean;
  loaded: boolean;
  Type: () => Function | null;
  owner: string;
  lookup: any;
}

const isPromise = (value: any): boolean => typeof value?.then === 'function';
const fnLabel = (fn: Function): string => (fn.name ? `ƒ ${fn.name}` : 'ƒ');
const pathsOf = (entry: any): string[] => (Array.isArray(entry?.path) ? entry.path : typeof entry?.path === 'string' ? [entry.path] : []);
const typeOf = (component: any): Function | null => (typeof component === 'function' ? component : (component?.Type ?? null));
// LazyRoute (unreleased after rc.2) has a path but no component member until its factory resolves
const isUnloaded = (entry: any): boolean => !!entry && !isPromise(entry) && !('component' in entry) && Array.isArray(entry.path);

// config.routes keeps the entries as written, so the lazy fact survives the router replacing a LazyRoute
function rawEntry(raws: any[], path: string): any {
  return raws.find((raw) => raw && typeof raw === 'object' && !isPromise(raw) && pathsOf(raw).includes(path));
}

function isLazyRaw(raw: any): boolean {
  const component = raw?.component;
  return isPromise(component) || (typeof component === 'function' && componentName(component) === null);
}

function configInfo(cfg: any, path: string, router: Router): RouteConfigInfo {
  const plan = cfg?.transitionPlan ?? router.options?.transitionPlan ?? 'replace';
  const info: RouteConfigInfo = {
    viewport: cfg?.viewport || 'default',
    transitionPlan: typeof plan === 'function' ? 'ƒ' : String(plan),
    caseSensitive: !!cfg?.caseSensitive,
    nav: cfg?.nav ?? true,
  };
  if (cfg?.id != null && String(cfg.id) !== path) info.id = String(cfg.id);
  if (cfg?.redirectTo != null) info.redirectTo = String(cfg.redirectTo);
  if (cfg?.fallback != null) info.fallback = typeof cfg.fallback === 'function' ? fnLabel(cfg.fallback) : String(cfg.fallback);
  return info;
}

function hookSlots(Type: Function | null, owner: string, lookup: any): HookSlot[] {
  const proto = Type?.prototype;
  const own = HOOK_NAMES.filter((name) => typeof proto?.[name] === 'function').map((name) => ({ info: { name, owner, source: 'component' as const }, holder: proto }));
  const lifecycle = HOOK_NAMES.flatMap((name) =>
    ((lookup?.[name] ?? []) as any[]).map((entry) => ({ info: { name, owner: String(entry.instance?.constructor?.name ?? '?'), source: 'lifecycle' as const }, holder: entry.instance })),
  );
  return [...own, ...lifecycle];
}

type BaseInfo = Omit<RouteNodeInfo, 'config' | 'lazy' | 'hooks'>;

function withDetails(base: BaseInfo, src: DetailSource, router: Router, sources?: Sources): RouteNodeInfo {
  const node = base as RouteNodeInfo;
  let cfg: any;
  try {
    cfg = src.config();
    node.config = configInfo(cfg, base.path, router);
  } catch (error) {
    node.configError = errorOf(error);
    node.config = configInfo(undefined, base.path, router);
  }
  node.lazy = src.lazy;
  const redirect = node.config.redirectTo !== undefined;
  let slots: HookSlot[] | null = null;
  let Type: Function | null = null;
  if (src.loaded && !redirect) {
    try {
      Type = src.Type();
      slots = hookSlots(Type, src.owner, src.lookup);
    } catch (error) {
      node.hooksError = errorOf(error);
      slots = [];
    }
  } else if (redirect) slots = [];
  node.hooks = slots && slots.map((slot) => slot.info);
  sources?.set(base.id, { loaded: src.loaded, redirect, Type, slots, fallback: attempt(() => cfg?.fallback, null) });
  return node;
}

function inactiveNode(entry: any, parentId: string, scope: { raws: any[]; lookup: any }, deps: SnapshotDeps, router: Router, sources?: Sources): RouteNodeInfo {
  const pending = isPromise(entry);
  const unloaded = isUnloaded(entry);
  const resolved = !pending && !unloaded && !!entry && 'component' in entry;
  const path = resolved || unloaded ? attempt(() => entry.path[0] ?? '', '') : LAZY;
  const raw = pending ? undefined : rawEntry(scope.raws, path);
  const component = resolved ? attempt(() => entry.component, null) : null;
  const described = resolved || unloaded;
  const base: BaseInfo = {
    id: `${parentId}/${path}`,
    path,
    finalPath: '',
    component: componentName(component),
    params: {},
    queryParams: {},
    data: described ? deps.sanitize(entry.data ?? {}) : {},
    title: described && typeof entry.title === 'string' ? entry.title : null,
    active: false,
    children: [],
  };
  const lazyConfig = () => ({ ...raw, id: entry.id, nav: entry.nav });
  return withDetails(
    base,
    {
      config: () => (resolved ? entry : unloaded ? lazyConfig() : undefined),
      lazy: pending || unloaded || isLazyRaw(raw),
      loaded: resolved,
      Type: () => typeOf(component),
      owner: componentName(component) ?? String(component?.name ?? '?'),
      // shortcut: inactive routes see the parent's lookup, so component-local @lifecycleHooks show only once the route renders
      lookup: scope.lookup,
    },
    router,
    sources,
  );
}

function controllers(deps: SnapshotDeps): (node: any) => Controller | undefined {
  const byDefinition = new Map<unknown, Controller[]>();
  for (const controller of deps.controllers()) {
    if (controller.vmKind !== 'customElement') continue;
    const list = byDefinition.get(controller.definition) ?? [];
    list.push(controller);
    byDefinition.set(controller.definition, list);
  }
  return (node) => byDefinition.get(node.component)?.find((c) => getByName(c.container, 'IRouteContext') === node.context);
}

function currentOf(router: Router, container: any, win: any): RouterSnapshot['current'] {
  const route = getByName(container, 'ICurrentRoute');
  if (route?.path) return { path: route.path, url: String(route.url).replace(/^(?!\/)/, '/'), title: route.title || null };
  const { pathname, search, hash } = win.location;
  return { path: router.currentTr.finalInstructions.toPath(), url: pathname + search + hash, title: win.document.title || null };
}

function buildTree(router: Router, deps: SnapshotDeps, sources?: Sources): RouteNodeInfo {
  const controllerOf = controllers(deps);
  const walk = (node: any, parentId: string, parent: { raws: any[]; lookup: any }): RouteNodeInfo => {
    const path = withoutResidue(node.path);
    const id = `${parentId}/${path}`;
    const active = node.children ?? [];
    const configContext = node.context?.routeConfigContext;
    // shortcut: inactive routes only one level below active nodes; walk RouteConfig.routes for deeper ones
    const configured = configContext?.childRoutes ?? [];
    const controller = controllerOf(node);
    const componentId = controller ? deps.getInstanceId(controller) : undefined;
    const params = stringRecord(node.params);
    const scope = { raws: attempt(() => [...(configContext?.config?.routes ?? [])], []), lookup: attempt(() => controller?.lifecycleHooks, undefined) ?? parent.lookup };
    const base: BaseInfo = {
      id,
      ...(componentId ? { componentId } : {}),
      path,
      finalPath: fillParams(withoutResidue(node.finalPath), params),
      component: node.component?.name ?? null,
      params,
      queryParams: Object.fromEntries(node.queryParams ?? []),
      data: deps.sanitize(node.data ?? {}),
      title: titleOf(node),
      active: true,
      children: [
        ...active.map((child: any) => walk(child, id, scope)),
        ...configured.filter((entry: any) => !isActiveEntry(entry, active)).map((entry: any) => inactiveNode(entry, id, scope, deps, router, sources)),
      ],
    };
    return withDetails(
      base,
      {
        config: () => configContext?.config,
        lazy: isLazyRaw(rawEntry(parent.raws, path)),
        loaded: true,
        Type: () => typeOf(node.component),
        owner: String(node.component?.name ?? '?'),
        lookup: scope.lookup,
      },
      router,
      sources,
    );
  };
  return walk(router.routeTree.root, '', { raws: [], lookup: undefined });
}

export function buildSnapshot(router: Router, container: any, deps: SnapshotDeps): RouterSnapshot {
  return {
    status: 'ok',
    current: currentOf(router, container, deps.win ?? globalThis.window),
    tree: buildTree(router, deps),
    isNavigating: !!router.isNavigating,
  };
}

// Page-only, for inspect(): resolves from the same walk so hook indexes match the snapshot, and never resolves a lazy route
export function getRouteSource(records: AppRecord[], deps: SnapshotDeps, routeId: unknown, target?: unknown): Function | HookCallError {
  try {
    const found = findRouter(records);
    if ('status' in found) return { error: 'No router found' };
    const sources: Sources = new Map();
    if (isV1Router(found.router)) buildV1Snapshot(found.router, v1Roots(records), deps, sources);
    else buildTree(found.router, deps, sources);
    const source = sources.get(String(routeId));
    if (!source) return { error: `Route ${String(routeId)} not found` };
    if (source.redirect) return { error: 'Redirect routes have no component' };
    if (!source.loaded) return { error: NOT_LOADED };
    if (target === 'fallback') return typeof source.fallback === 'function' ? source.fallback : { error: 'Fallback is not a function' };
    if (target == null) return source.Type ?? { error: 'Component class not found' };
    const slot = typeof target === 'number' ? source.slots?.[target] : undefined;
    const fn = originalOf(slot?.holder?.[slot.info.name]);
    return typeof fn === 'function' ? fn : { error: `Hook ${String(target)} not found` };
  } catch (error) {
    return { error: errorOf(error) };
  }
}

export function getRouterSnapshot(records: AppRecord[], deps: SnapshotDeps): RouterSnapshot | HookCallError {
  try {
    const found = findRouter(records);
    if ('status' in found) return { status: found.status, current: null, tree: null, isNavigating: false };
    return isV1Router(found.router) ? buildV1Snapshot(found.router, v1Roots(records), deps) : buildSnapshot(found.router, found.container, deps);
  } catch (error) {
    return { error: errorOf(error) };
  }
}

/** The active route a component renders, for the inspector's Route section */
export function componentRoute(snapshot: RouterSnapshot | HookCallError, componentId: string): { path: string; params: Array<{ name: string; value: string }> } | null {
  const find = (node: RouteNodeInfo | null): RouteNodeInfo | null => {
    if (!node) return null;
    if (node.componentId === componentId) return node;
    for (const child of node.children) {
      const found = find(child);
      if (found) return found;
    }
    return null;
  };
  const node = 'tree' in snapshot ? find(snapshot.tree) : null;
  return node ? { path: rootedPath(node.finalPath), params: Object.entries(node.params).map(([name, value]) => ({ name, value: String(value) })) } : null;
}

const CHANNELS = ['start', 'end', 'cancel', 'error'].map((kind) => `au:router:navigation-${kind}`);
const tapped = new WeakSet<object>();

function messageOf(error: any): string {
  if (typeof error?.message === 'string') return error.message;
  if (typeof error === 'string') return error;
  return attempt(() => JSON.stringify(error), undefined) ?? String(error);
}

const pathText = (instructions: any): string => String(attempt(() => instructions?.toPath?.(), undefined) ?? instructions ?? '');
export const rootedPath = (path: string): string => `/${path.replace(/^\/+/, '')}`;

/** navigation-end carries the requested and the final instructions; they differ when a route redirected. */
export function redirectOf(e: any): { from: string; to: string } | null {
  if (e?.finalInstructions == null) return null;
  const from = pathText(e.instructions);
  const to = pathText(e.finalInstructions);
  return from === to ? null : { from: rootedPath(from), to };
}

/** The routed components from the root down the first child path; the root route is the app's root component, which has no viewport. */
export function routedComponents(records: AppRecord[], byName = getByName): Array<{ name: string; controller: Controller | null }> {
  const record = records.find((r) => r.version === 2 && byName(r.container, 'IRouter')?.routeTree);
  if (!record) return [];
  const out: Array<{ name: string; controller: Controller | null }> = [];
  for (let node = byName(record.container, 'IRouter').routeTree.root; node; node = node.children?.[0]) {
    const controller = out.length ? attempt(() => node.context.vpa.currentController, null) : (record.aurelia?.root?.controller ?? null);
    out.push({ name: String(node.component?.name ?? controller?.definition?.name ?? '?'), controller });
  }
  return out;
}

function toEvent(channel: string, e: any): RouterNavigationEvent {
  const event: RouterNavigationEvent = {
    channel,
    id: e?.id ?? null,
    instructions: pathText(e?.instructions),
    trigger: e?.trigger ?? null,
  };
  if (channel.endsWith('error')) event.error = messageOf(e?.error);
  const redirect = channel.endsWith('end') ? redirectOf(e) : null;
  if (redirect) {
    event.instructions = redirect.to;
    event.redirectedFrom = redirect.from;
  }
  return event;
}

const localPath = (href: string): string => {
  const url = attempt(() => new URL(href), null);
  return url ? url.pathname + url.search + url.hash : href;
};

/** The pre-hook's record of a full page load, as the first navigation of Router History and Timeline. */
export function pageLoadNavigation(load: PageLoad): RouterNavigationEvent {
  const event: RouterNavigationEvent = { channel: 'page-load', id: null, instructions: localPath(load.finalUrl), trigger: 'page load' };
  const requested = localPath(load.requestedUrl);
  if (requested !== event.instructions) event.redirectedFrom = requested;
  return event;
}

// Router History source only; Timeline Navigation rows come from the timeline's own publish patch
type OnNavigationError = (error: unknown) => void;

export function installRouterTap(container: any, emit: (kind: 'navigation', event: RouterNavigationEvent) => void, onError?: OnNavigationError): boolean {
  const ea = getByName(container, 'IEventAggregator');
  if (typeof ea?.subscribe !== 'function') return false;
  if (tapped.has(ea)) return true;
  tapped.add(ea);
  for (const channel of CHANNELS) {
    ea.subscribe(channel, (e: any) => {
      if (channel.endsWith('error')) onError?.(e?.error);
      emit('navigation', toEvent(channel, e));
    });
  }
  return true;
}

export function installRouterTaps(records: AppRecord[], emit: (kind: 'navigation', event: RouterNavigationEvent) => void, onError?: OnNavigationError): void {
  for (const record of records) {
    if (record.version === 2) {
      installRouterTap(record.container, emit, onError);
      continue;
    }
    const ea = eventAggregatorOf(record, getByName);
    if (typeof ea?.subscribe !== 'function' || tapped.has(ea)) continue;
    tapped.add(ea);
    installV1RouterTap(ea, emit, onError);
  }
}

// Synchronous because inspectedWindow.eval cannot await: true means started, the outcome arrives as navigation events
export function load(router: Router, path: unknown): boolean | HookCallError {
  if (typeof path !== 'string' || !path.trim()) return { error: 'Path must be a non-empty string' };
  if (!router) return { error: 'no-router' };
  try {
    // aurelia-router (Aurelia 1) navigates with navigate()
    Promise.resolve(typeof router.load === 'function' ? router.load(path) : router.navigate(path)).catch(() => {});
    return true;
  } catch (error) {
    return { error: errorOf(error) };
  }
}

// @aurelia/router: a RouteConfigContext's recognize() (older builds: the RouteContext itself); it only reads the recognizer
function testV2(node: any, path: string, query: Record<string, string>): RouteTestResult {
  const context = node.context.routeConfigContext ?? node.context;
  const result = context.recognize(path);
  const recognized = Array.isArray(result) ? result[0] : result;
  const endpoint = recognized?.route?.endpoint?.route;
  const route = withoutResidue(endpoint?.path).replace(/^\/+/, '');
  if (!endpoint || (route === '' && endpoint.path !== '')) {
    const fallback = attempt(() => context.config?.fallback, null);
    return { route: null, params: {}, query, ...(fallback != null ? { fallback: typeof fallback === 'function' ? fnLabel(fallback) : String(fallback) } : {}) };
  }
  const { $$residue: _residue, ...params } = recognized.route.params ?? {};
  const redirectTo = endpoint.handler?.redirectTo;
  const rest = recognized.residue;
  const level: RouteTestResult = { route, params: stringRecord(params), query, ...(redirectTo != null ? { redirectTo: String(redirectTo) } : {}), ...(rest ? { rest: String(rest) } : {}) };
  // Only an open route node has a child config context; the rest of a closed route stays unchecked, as on Aurelia 1
  const open = rest ? (node.children ?? []).find((child: any) => withoutResidue(child.path).replace(/^\/+/, '') === route && child.context) : undefined;
  if (!open) return level;
  try {
    return { ...level, child: testV2(open, String(rest), {}) };
  } catch (error) {
    return { ...level, child: { route: null, params: {}, query: {}, error: errorOf(error) } };
  }
}

// aurelia-router has no public recognize; _createNavigationInstruction reads these two recognizers the same way
function testV1(router: Router, path: string, query: Record<string, string>): RouteTestResult {
  const first = (router._recognizer?.recognize(path) ?? [])[0] ?? (router._childRecognizer?.recognize(path) ?? [])[0];
  if (!first?.handler) return { route: null, params: {}, query };
  const { childRoute: rest, ...params } = first.params ?? {};
  const redirect = first.handler.redirect;
  const route = String(first.handler.route ?? '').replace(/\/\*childRoute$/, '');
  const result: RouteTestResult = { route, params: stringRecord(params), query, ...(redirect != null ? { redirectTo: String(redirect) } : {}) };
  if (rest == null) return result;
  // Only the open route's child router exists; it is asked through its own recognizers
  const instruction = router.currentInstruction;
  const open = !!instruction && String(instruction.config?.route ?? '').replace(/^\/+/, '').replace(/\/\*childRoute$/, '') === route;
  const childRouter = open ? Object.values(instruction.viewPortInstructions ?? {}).map((vpi: any) => vpi?.childRouter).find(isV1Router) : undefined;
  return { ...result, rest: String(rest), ...(childRouter ? { child: testV1(childRouter, String(rest), {}) } : {}) };
}

export function testRoute(records: AppRecord[], path: unknown): RouteTestResult | HookCallError {
  if (typeof path !== 'string' || !path.trim()) return { error: 'Path must be a non-empty string' };
  try {
    const found = findRouter(records);
    if ('status' in found) return { error: 'No router found' };
    const [bare, search = ''] = path.trim().replace(/#.*$/, '').split('?');
    const query = Object.fromEntries(new URLSearchParams(search));
    const relative = bare.replace(/^\/+/, '');
    return isV1Router(found.router) ? testV1(found.router, relative, query) : testV2(found.router.routeTree.root, relative, query);
  } catch (error) {
    return { error: errorOf(error) };
  }
}

export function routerLoad(records: AppRecord[], path: unknown): boolean | HookCallError {
  try {
    const found = findRouter(records);
    return load('router' in found ? found.router : null, path);
  } catch (error) {
    return { error: errorOf(error) };
  }
}
