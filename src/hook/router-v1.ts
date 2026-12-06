import { componentName } from './v1';
import type { RouteConfigInfo, RouteNodeInfo, RouterNavigationEvent, RouterSnapshot } from '../shared/types';

// aurelia-router's public AppRouter members: routes, navigate, currentInstruction, viewPorts, isNavigating, title
type Router = any;
type Deps = { sanitize: (value: unknown) => unknown; win?: any };

export const isV1Router = (value: any): boolean =>
  Array.isArray(value?.routes) && typeof value.navigate === 'function' && 'currentInstruction' in value && !!value.viewPorts;

const trimSlash = (value: unknown): string => String(value ?? '').replace(/^\/+/, '');
const queryOf = (instruction: any): string => (instruction?.queryString ? `?${instruction.queryString}` : '');
const strings = (source: Record<string, unknown> | undefined): Record<string, string> =>
  Object.fromEntries(Object.entries(source ?? {}).filter(([, value]) => value != null).map(([key, value]) => [key, String(value)]));

function componentOf(cfg: any): string | null {
  if (cfg.redirect != null) return null;
  const module = cfg.moduleId ?? cfg.viewPorts?.default?.moduleId ?? cfg.viewModel;
  return typeof module === 'string' ? module : typeof module === 'function' ? module.name || null : null;
}

function configInfo(cfg: any): RouteConfigInfo {
  const strategy = cfg.activationStrategy;
  const info: RouteConfigInfo = {
    viewport: Object.keys(cfg.viewPorts ?? {})[0] ?? 'default',
    transitionPlan: typeof strategy === 'function' ? 'ƒ' : String(strategy ?? 'no-change'),
    caseSensitive: !!cfg.caseSensitive,
    nav: !!cfg.nav,
  };
  if (cfg.name != null && cfg.name !== cfg.route) info.id = String(cfg.name);
  if (cfg.redirect != null) info.redirectTo = String(cfg.redirect);
  return info;
}

function routeNodes(router: Router, parentId: string, deps: Deps): RouteNodeInfo[] {
  const instruction = router.currentInstruction;
  return (router.routes as any[]).map((cfg) => {
    const path = String(cfg.route ?? '');
    const id = `${parentId}/${path}`;
    const active = !!instruction && instruction.config === cfg;
    return {
      id,
      path,
      finalPath: active ? trimSlash(instruction.fragment) : '',
      component: componentOf(cfg),
      params: active ? strings(instruction.params) : {},
      queryParams: active ? strings(instruction.queryParams) : {},
      data: deps.sanitize(cfg.settings ?? {}),
      title: typeof cfg.title === 'string' ? cfg.title : null,
      active,
      // A component with configureRouter gets a child router on its viewport instruction
      children: active ? Object.values(instruction.viewPortInstructions ?? {}).flatMap((vpi: any) => (isV1Router(vpi?.childRouter) ? routeNodes(vpi.childRouter, id, deps) : [])) : [],
      config: configInfo(cfg),
      lazy: false,
      hooks: null,
    };
  });
}

export function buildV1Snapshot(router: Router, deps: Deps): RouterSnapshot {
  const win = deps.win ?? globalThis.window;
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
      component: null,
      params: {},
      queryParams: {},
      data: {},
      title: typeof router.title === 'string' ? router.title : null,
      active: true,
      children: routeNodes(router, '/', deps),
      config: configInfo({}),
      lazy: false,
      hooks: null,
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

function errorText(output: any): string {
  try {
    return typeof output?.message === 'string' ? output.message : String(output);
  } catch {
    return 'Navigation failed';
  }
}

/** The au:router:navigation-* event for a v1 router publish; null for complete and child:complete. */
export function v1NavigationEvent(v1Kind: string, args: any): RouterNavigationEvent | null {
  const kind = KINDS[v1Kind];
  if (!kind) return null;
  const instruction = args?.instruction;
  const event: RouterNavigationEvent = { channel: `au:router:navigation-${kind}`, id: idOf(instruction), instructions: trimSlash(instruction?.fragment) + queryOf(instruction), trigger: null };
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
  return event;
}

/** The root controller and the routed controllers below it, down the first viewport of each level. */
export function v1RoutedComponents(root: any, instruction: any): Array<{ name: string; controller: any }> {
  const out = root ? [{ name: componentName(root), controller: root }] : [];
  for (let current = instruction; current; ) {
    const viewPort: any = Object.values(current.viewPortInstructions ?? {})[0];
    if (!viewPort?.controller) break;
    out.push({ name: componentName(viewPort.controller), controller: viewPort.controller });
    current = viewPort.childNavigationInstruction;
  }
  return out;
}

export function installV1RouterTap(ea: any, emit: (kind: 'navigation', event: RouterNavigationEvent) => void, onError?: (error: unknown) => void): void {
  for (const v1Kind of Object.keys(KINDS)) {
    ea.subscribe(`${V1_NAVIGATION_PREFIX}${v1Kind}`, (args: any) => {
      if (v1Kind === 'error') onError?.(args?.result?.output);
      emit('navigation', v1NavigationEvent(v1Kind, args)!);
    });
  }
}
