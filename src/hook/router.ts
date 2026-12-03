import type { HookCallError, RouteNodeInfo, RouterNavigationEvent, RouterSnapshot } from '../shared/types';
import type { AppRecord } from './apps';
import { getByName } from './di';

// Public @aurelia/router members only: routeTree, isNavigating, currentTr, load, RouteNode fields, routeConfigContext.childRoutes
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
  const v2 = records.filter((record) => record.version === 2);
  if (records.length && !v2.length) return { status: 'unsupported' };
  for (const record of v2) {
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

function isActiveEntry(entry: any, children: any[]): boolean {
  const component = attempt(() => entry.component, undefined);
  const paths = attempt(() => entry.path, null);
  return children.some((child) => (component && child.component?.Type === component) || (Array.isArray(paths) && paths.includes(child.path)));
}

function inactiveNode(entry: any, parentId: string, sanitize: SnapshotDeps['sanitize']): RouteNodeInfo {
  const resolved = typeof entry?.then !== 'function' && entry && 'component' in entry;
  const path = resolved ? attempt(() => entry.path[0] ?? '', '') : LAZY;
  return {
    id: `${parentId}/${path}`,
    path,
    finalPath: '',
    component: resolved ? componentName(attempt(() => entry.component, null)) : null,
    params: {},
    queryParams: {},
    data: resolved ? sanitize(entry.data ?? {}) : {},
    title: resolved && typeof entry.title === 'string' ? entry.title : null,
    active: false,
    children: [],
  };
}

function componentIds(deps: SnapshotDeps): (node: any) => string | undefined {
  const byDefinition = new Map<unknown, Controller[]>();
  for (const controller of deps.controllers()) {
    if (controller.vmKind !== 'customElement') continue;
    const list = byDefinition.get(controller.definition) ?? [];
    list.push(controller);
    byDefinition.set(controller.definition, list);
  }
  return (node) => {
    const match = byDefinition.get(node.component)?.find((c) => getByName(c.container, 'IRouteContext') === node.context);
    return match ? deps.getInstanceId(match) : undefined;
  };
}

function currentOf(router: Router, container: any, win: any): RouterSnapshot['current'] {
  const route = getByName(container, 'ICurrentRoute');
  if (route?.path) return { path: route.path, url: String(route.url).replace(/^(?!\/)/, '/'), title: route.title || null };
  const { pathname, search, hash } = win.location;
  return { path: router.currentTr.finalInstructions.toPath(), url: pathname + search + hash, title: win.document.title || null };
}

export function buildSnapshot(router: Router, container: any, deps: SnapshotDeps): RouterSnapshot {
  const idOf = componentIds(deps);
  const walk = (node: any, parentId: string): RouteNodeInfo => {
    const id = `${parentId}/${node.path}`;
    const active = node.children ?? [];
    // shortcut: inactive routes only one level below active nodes; walk RouteConfig.routes for deeper ones
    const configured = node.context?.routeConfigContext?.childRoutes ?? [];
    const componentId = idOf(node);
    const params = stringRecord(node.params);
    return {
      id,
      ...(componentId ? { componentId } : {}),
      path: node.path,
      finalPath: fillParams(node.finalPath, params),
      component: node.component?.name ?? null,
      params,
      queryParams: Object.fromEntries(node.queryParams ?? []),
      data: deps.sanitize(node.data ?? {}),
      title: titleOf(node),
      active: true,
      children: [
        ...active.map((child: any) => walk(child, id)),
        ...configured.filter((entry: any) => !isActiveEntry(entry, active)).map((entry: any) => inactiveNode(entry, id, deps.sanitize)),
      ],
    };
  };
  return {
    status: 'ok',
    current: currentOf(router, container, deps.win ?? globalThis.window),
    tree: walk(router.routeTree.root, ''),
    isNavigating: !!router.isNavigating,
  };
}

export function getRouterSnapshot(records: AppRecord[], deps: SnapshotDeps): RouterSnapshot | HookCallError {
  try {
    const found = findRouter(records);
    if ('status' in found) return { status: found.status, current: null, tree: null, isNavigating: false };
    return buildSnapshot(found.router, found.container, deps);
  } catch (error) {
    return { error: errorOf(error) };
  }
}

const CHANNELS = ['start', 'end', 'cancel', 'error'].map((kind) => `au:router:navigation-${kind}`);
const tapped = new WeakSet<object>();

function messageOf(error: any): string {
  if (typeof error?.message === 'string') return error.message;
  if (typeof error === 'string') return error;
  return attempt(() => JSON.stringify(error), undefined) ?? String(error);
}

function toEvent(channel: string, e: any): RouterNavigationEvent {
  const event: RouterNavigationEvent = {
    channel,
    id: e?.id ?? null,
    instructions: String(attempt(() => e?.instructions?.toPath?.(), undefined) ?? e?.instructions ?? ''),
    trigger: e?.trigger ?? null,
  };
  if (channel.endsWith('error')) event.error = messageOf(e?.error);
  return event;
}

// Router History source only; Timeline Navigation rows come from the timeline's own publish patch
export function installRouterTap(container: any, emit: (kind: 'navigation', event: RouterNavigationEvent) => void): boolean {
  const ea = getByName(container, 'IEventAggregator');
  if (typeof ea?.subscribe !== 'function') return false;
  if (tapped.has(ea)) return true;
  tapped.add(ea);
  for (const channel of CHANNELS) ea.subscribe(channel, (e: unknown) => emit('navigation', toEvent(channel, e)));
  return true;
}

export function installRouterTaps(records: AppRecord[], emit: (kind: 'navigation', event: RouterNavigationEvent) => void): void {
  for (const record of records) if (record.version === 2) installRouterTap(record.container, emit);
}

// Synchronous because inspectedWindow.eval cannot await: true means started, the outcome arrives as navigation events
export function load(router: Router, path: unknown): boolean | HookCallError {
  if (typeof path !== 'string' || !path.trim()) return { error: 'Path must be a non-empty string' };
  if (!router) return false;
  try {
    Promise.resolve(router.load(path)).catch(() => {});
    return true;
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
