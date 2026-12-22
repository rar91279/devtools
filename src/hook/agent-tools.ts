import { DEFAULT_HIDE_KEYS, HIDDEN, hideInJson, secretPattern, stringifyHidden } from '../shared/hide-secrets';
import { toJson } from '../shared/value-preview';
import { listen } from './listen';
import { TIMELINE_LAYERS } from '../shared/types';
import type { Activity, ComponentNode, ComponentTreeSnapshot, ErrorEntry, HookCallError, MessageLogEntry, PropertySnapshot, SetPropertyResult, SlowInteraction, TimelineSnapshot } from '../shared/types';
import { errorText } from './error-text';
import { unionLength } from '../shared/profile';

export interface AgentToolDeps {
  tree: () => ComponentTreeSnapshot | HookCallError;
  state: (id: string) => PropertySnapshot | null;
  timeline: () => TimelineSnapshot | HookCallError;
  set: (id: string, name: string, value: unknown) => SetPropertyResult;
  raw: (id: string, name: string) => unknown;
  nearest: (node: Node) => { controller: unknown; id: string } | null;
  name: (controller: unknown) => string;
  /** the page hook's own calls (getErrors, getRouterSnapshot, startProfiling, …) */
  hooks: Record<string, (...args: any[]) => any>;
}

const AREAS = 'errors, warnings, router, route, store, services, resources, apps, activations, dependencies, definition';
const CALLS: Record<string, string> = { errors: 'getErrors', router: 'getRouterSnapshot', route: 'testRoute', store: 'getStoreSnapshot', services: 'listContainers', resources: 'listResources', apps: 'getApps', activations: 'getPendingActivation', dependencies: 'getEnhancedDISnapshot', definition: 'getDefinition' };

interface AgentNode { id: string; name: string; kind: string; children: AgentNode[] }

const MAX_NODES = 2000;
const noComponent = (id: unknown) => ({ error: `No component with id ${id}. Call aurelia_component_tree for ids.` });
const schema = (properties: Record<string, unknown> = {}, required: string[] = []) => ({ $schema: 'http://json-schema.org/draft-07/schema#', type: 'object', properties, required, additionalProperties: false });
const mask = (value: unknown, secret: RegExp | null) => (value === undefined ? undefined : JSON.parse(stringifyHidden(value, secret, 0)));
// object rows are preview text, so the live value decides whether a hidden key sits inside
const holds = (value: unknown, secret: RegExp) => !!value && typeof value === 'object' && hideInJson(toJson(value), secret).includes(`"${HIDDEN}"`);
const rows = (list: PropertySnapshot['bindables'], secret: RegExp | null, raw: (name: string) => unknown) => list.map(({ name, value }) => ({ name, value: secret && (secret.test(name) || holds(raw(name), secret)) ? HIDDEN : mask(value, secret) }));

interface Own { on?: boolean; tl?: boolean; slow?: SlowInteraction[]; stop: () => any }
const NOT_OWN = { error: 'An agent did not start this recording. Stop it in the Aurelia panel.' };
const BAD_ACTION = { error: 'action must be start, stop or status' };
const already = <T extends { recording: boolean }>(status: T) => status.recording && { ...status, note: 'Already recording' };
const span = (s: { start: number; end: number }) => s.end - s.start;
type From = { componentId?: string; componentName?: string };

const KINDS = ['error', 'stuck activation', 'slow interaction', 'leak', 'warning', 'unheard publish'];
const MAX_ISSUES = 50;
// shortcut: masks only key: value and key=value forms; free text like "token abc123" stays, widen if users report leaks
const hideText = (text: string, secret: RegExp | null) => (secret ? text.replace(/([\w$-]+)("?\s*[:=]\s*)("[^"]*"|[^\s,;}]+)/g, (all, key: string, sep: string) => (secret.test(key) ? key + sep + HIDDEN : all)) : text);
const ok = (value: any) => value && !value.error;
// the parents of id, root first; path is reused while walking
function ownersOf(nodes: ComponentNode[], id: unknown, path: Array<{ id: string; name: string }> = []): typeof path | undefined {
  for (const n of nodes) {
    if (n.componentId === id) return path;
    path.push({ id: n.componentId, name: n.name });
    if (ownersOf(n.children, id, path)) return path;
    path.pop();
  }
}

// ranked by kind, then by weight w: newest error, oldest activation, longest interaction, highest count
function issues(deps: AgentToolDeps, secret: RegExp | null, own: Own) {
  const { getErrors, getLastLeaks, getMessageLog } = deps.hooks;
  const list: Array<{ k: number; w: number; kind: string; text: string; ms?: number; count?: number } & From> = [];
  const add = (k: number, w: number, text: string, { componentId, componentName }: From = {}, ms?: number, count?: number) => list.push({ k, w, kind: KINDS[k], text: hideText(String(text), secret), componentId, componentName, ms, count });
  (getErrors() as ErrorEntry[]).forEach((e, i) => add(0, i, e.message, e));
  const walk = (nodes: ComponentNode[]) => nodes.forEach((n) => {
    const ms = n.pendingSince && Date.now() - n.pendingSince;
    if (n.pending || ms) add(1, ms || Infinity, ms ? `Activating for ${ms} ms` : 'Activating', { componentId: n.componentId, componentName: n.name }, ms);
    walk(n.children);
  });
  const tree = deps.tree();
  if (ok(tree)) walk((tree as ComponentTreeSnapshot).apps);
  own.slow?.forEach((s) => add(2, s.duration, `${s.type} ${s.target}`, s, s.duration));
  (getLastLeaks() as Array<{ name: string; count: number; reason?: string }>).forEach(({ name, count, reason }) => add(3, count, reason ? `${name}: ${reason}` : name, { componentName: name }, undefined, count));
  const timeline = deps.timeline() as TimelineSnapshot;
  if (ok(timeline)) timeline.rows.forEach((row) => row.layer === 'warnings' && add(4, row.count ?? 1, row.title, row, undefined, row.count ?? 1));
  const log = getMessageLog();
  const unheard = new Map<string, number>();
  if (ok(log)) for (const m of log.entries as MessageLogEntry[]) if (!m.framework && !m.delivered.length) unheard.set(m.name, (unheard.get(m.name) ?? 0) + 1);
  unheard.forEach((count, name) => add(5, count, name, {}, undefined, count));
  list.sort((a, b) => a.k - b.k || b.w - a.w);
  const off = [
    !(ok(timeline) && timeline.config.recording && timeline.config.layers.includes('warnings')) && 'Warnings: record the Timeline Warnings layer.',
    !(ok(log) && log.recording) && 'Unheard publishes: start the Messaging log.',
    !own.slow && 'Slow interactions: use aurelia_profiler.',
  ].filter(Boolean);
  return { issues: list.slice(0, MAX_ISSUES).map(({ k: _k, w: _w, ...issue }) => issue), off: off.length ? off : undefined, truncated: list.length > MAX_ISSUES || undefined };
}

function safely<T>(read: () => T) {
  try {
    return read();
  } catch (error) {
    return { error: errorText(error) };
  }
}

function componentTree(deps: AgentToolDeps, name: unknown) {
  const tree = deps.tree();
  if ('error' in tree) return tree;
  const find = name ? String(name).toLowerCase() : '';
  const matches: Omit<AgentNode, 'children'>[] = [];
  let count = 0;
  let truncated = false;
  const trim = (nodes: ComponentNode[]): AgentNode[] => {
    const out: AgentNode[] = [];
    for (const node of nodes) {
      if (count >= MAX_NODES) {
        truncated = true;
        break;
      }
      count++;
      const item = { id: node.componentId, name: node.name, kind: node.kind };
      if (find && node.name.toLowerCase().includes(find)) matches.push(item);
      out.push({ ...item, children: trim(node.children) });
    }
    return out;
  };
  const components = trim(tree.apps);
  const result = find ? { version: tree.version, matches } : { version: tree.version, components };
  return truncated ? { ...result, truncated } : result;
}

// own time: an update span whole, any other span's working part (without its waiting tail) less its own updates and the union of its children but requests
function report(a: Activity, secret: RegExp | null) {
  const byId = new Map(a.spans.map((s) => [s.id, s]));
  const kids = new Map<number, Array<[number, number]>>();
  const comps = new Map<string, { componentId: string; name?: string; ms: number }>();
  const binds = new Map<string, { expression: string; target?: string; ms: number; count: number }>();
  for (const s of a.spans) {
    const p = s.parent == null ? undefined : byId.get(s.parent);
    if (p && s.kind !== 'request') (kids.get(p.id) ?? kids.set(p.id, []).get(p.id)!).push([Math.max(s.start, p.start), Math.min(s.end, p.end - (p.waiting ?? 0))]);
  }
  for (const s of a.spans) {
    const id = s.componentId;
    if (id) {
      const c = comps.get(id) ?? comps.set(id, { componentId: id, name: s.name, ms: 0 }).get(id)!;
      c.ms += s.kind === 'update' ? span(s) : Math.max(0, span(s) - (s.waiting ?? 0) - (s.ownUpdates ?? 0) - unionLength(kids.get(s.id) ?? []));
    }
    for (const { expression, target, time, count } of s.bindings ?? []) {
      const key = `${expression}|${target}`;
      const b = binds.get(key) ?? binds.set(key, { expression, target, ms: 0, count: 0 }).get(key)!;
      b.ms += time;
      b.count += count;
    }
  }
  const top = <T extends { ms: number }>(map: Map<string, T>, n: number) => (map.size ? [...map.values()].sort((x, y) => y.ms - x.ms).slice(0, n).map((v) => ({ ...v, ms: Math.round(v.ms * 10) / 10 })) : undefined);
  return { cause: a.cause && hideText(a.cause.label, secret), components: top(comps, 5), bindings: top(binds, 3) };
}

function componentState(deps: AgentToolDeps, id: string, secret: RegExp | null) {
  const snapshot = deps.state(String(id));
  if (!snapshot) return noComponent(id);
  const raw = (name: string) => deps.raw(String(id), name);
  return { id: String(id), host: deps.hooks.getHostElement(String(id)), bindables: rows(snapshot.bindables, secret, raw), properties: rows(snapshot.properties, secret, raw) };
}

function setProperty(deps: AgentToolDeps, id: string, name: string, value: unknown, secret: RegExp | null) {
  const state = componentState(deps, id, secret);
  if ('error' in state) return state;
  const row = [...state.bindables, ...state.properties].find((r) => r.name === name);
  if (!row) return { error: `No property ${name} on ${id}. See aurelia_component_state.` };
  if (secret && row.value === HIDDEN) return { error: `${name} is hidden by Hide values.` };
  return deps.set(id, name, value);
}

function timelineRows(deps: AgentToolDeps, limit: unknown, secret: RegExp | null, layer?: string) {
  const snapshot = deps.timeline();
  if ('error' in snapshot) return snapshot;
  const count = Math.min(500, Math.max(1, Math.floor(Number(limit) || 100)));
  const picked = snapshot.rows.filter((row) => !layer || row.layer === layer).slice(-count).map(({ id, t, layer, title, componentId, componentName, duration, payload, detail, cause }) => mask({ id, t, layer, title, componentId, componentName, duration, payload, detail, cause }, secret));
  const recording = snapshot.config.recording;
  return recording ? { recording, rows: picked } : { recording, rows: picked, note: 'The Timeline is not recording. Start it with aurelia_timeline or in the Aurelia panel.' };
}

function read(deps: AgentToolDeps, area: string, id: string | undefined, secret: RegExp | null) {
  if (area === 'warnings') return timelineRows(deps, 500, secret, area);
  const call = area === 'services' && id ? 'listRegistrations' : CALLS[area];
  if (!call) return { error: `Unknown area ${area}. Areas: ${AREAS}.` };
  const byId = 'route activations dependencies definition'.includes(area);
  if (byId && !id) return { error: `${area} needs an id.` };
  let value = deps.hooks[call](id);
  if (byId && value === null) return noComponent(id);
  if (area === 'dependencies') value = { ...value, availableServices: undefined };
  if (area === 'definition') {
    const tree = deps.tree();
    value = { ...value, declaredIn: deps.hooks.getComponentByKey(id)?.declaredIn, owners: ok(tree) ? ownersOf((tree as ComponentTreeSnapshot).apps, id) : undefined };
  }
  return value?.error === 'unsupported' ? { error: 'Aurelia 1 has no pending activations.' } : mask(value, secret);
}

// shortcut: an element from a same-origin iframe fails instanceof here; agents address frames separately
function owner(deps: AgentToolDeps, element: unknown) {
  if (!(element instanceof Element)) return { error: 'element is in an iframe or not an element; use an element of the top page' };
  const found = deps.nearest(element);
  return found ? { id: found.id, name: deps.name(found.controller) } : { error: 'No Aurelia component owns this element.' };
}

function profile(deps: AgentToolDeps, action: string, secret: RegExp | null, own: Own) {
  const { startProfiling, getProfilingStatus } = deps.hooks;
  if (action === 'start') return already(getProfilingStatus()) || startProfiling(true);
  if (action != 'stop') return action == 'status' ? getProfilingStatus() : BAD_ACTION;
  if (!own.on) return NOT_OWN;
  const profile = own.stop();
  if (profile.error) return profile;
  const activities = profile.activities.map((a: Activity) => {
    const s = a.spans.reduce((top, next) => (span(next) > span(top) ? next : top), a.spans[0]);
    return { trigger: a.trigger, ms: span(a), spans: a.spans.length, slowest: s && { kind: s.kind, label: s.label, name: s.name, componentId: s.componentId, ms: span(s) }, ...report(a, secret) };
  });
  const interactions = profile.interactions?.length ? profile.interactions.map((i: SlowInteraction) => ({ type: i.type, target: i.target, componentId: i.componentId, componentName: i.componentName, ms: i.duration })) : undefined;
  return mask({ truncated: profile.truncated, activities, interactions }, secret);
}

// the hooks' configureTimeline is the wrapper from installAgentTools, so its stop ends the claim
function record(deps: AgentToolDeps, action: string, own: Own) {
  const { configureTimeline, getTimeline } = deps.hooks;
  const config = getTimeline(Infinity).config;
  if (action === 'start') {
    if (config.recording) return already(config);
    own.tl = true;
    return configureTimeline({ recording: true });
  }
  if (action != 'stop') return action == 'status' ? config : BAD_ACTION;
  return own.tl ? configureTimeline({ recording: false }) : NOT_OWN;
}

/** Answers Chrome DevTools for agents' tool discovery with Aurelia tools that read and set one property; nothing runs until an agent asks. */
export function installAgentTools(target: EventTarget, deps: AgentToolDeps) {
  let secret: RegExp | null = new RegExp(DEFAULT_HIDE_KEYS, 'i');
  const { startProfiling: begin, stopProfiling: stop, configureTimeline: configure } = deps.hooks;
  const actions = schema({ action: { enum: ['start', 'stop', 'status'] } }, ['action']);
  // the panel stops through this hook too, so any stop ends the agent's claim and leaves its slow interactions for aurelia_issues
  const own: Own = {
    stop() {
      own.on = false;
      const profile = stop();
      if (!profile?.error) own.slow = profile.interactions ?? [];
      return profile;
    },
  };
  const group = {
    name: 'Aurelia DevTools',
    description: 'Read and debug the Aurelia app on this page. Start with aurelia_issues. Ids come from aurelia_component_tree or aurelia_component_for_element. Hide values keys show [hidden].',
    tools: [
      {
        name: 'aurelia_issues',
        description: 'Start here: what is wrong, worst first (errors, stuck activations, slow interactions, leaks, warnings, unheard publishes); off names sources not collecting.',
        inputSchema: schema(),
        execute: () => safely(() => issues(deps, secret, own)),
      },
      {
        name: 'aurelia_component_tree',
        description: 'Components (id, name, kind, children; at most 2000); name lists the matches flat. The ids feed the other tools.',
        inputSchema: schema({ name: { type: 'string' } }),
        execute: (args: { name?: unknown }) => safely(() => componentTree(deps, args?.name)),
      },
      {
        name: 'aurelia_component_state',
        description: 'Host, bindables, properties and owners (root first) of one component by id. Call it before aurelia_set_property.',
        inputSchema: schema({ id: { type: 'string', description: 'Component id, for example aui-3' } }, ['id']),
        execute: (args: { id?: unknown }) =>
          safely(() => {
            const state = componentState(deps, String(args?.id), secret);
            const tree = 'error' in state ? null : deps.tree();
            return ok(tree) ? { ...state, owners: ownersOf((tree as ComponentTreeSnapshot).apps, String(args?.id)) } : state;
          }),
      },
      {
        name: 'aurelia_timeline_rows',
        description: 'The last Timeline rows, with componentId and detail. Record first with aurelia_timeline.',
        inputSchema: schema({ limit: { type: 'integer', minimum: 1, maximum: 500, default: 100 }, layer: { enum: TIMELINE_LAYERS } }),
        execute: (args: { limit?: unknown; layer?: string }) => safely(() => timelineRows(deps, args?.limit, secret, args?.layer)),
      },
      {
        name: 'aurelia_set_property',
        description: 'Set one listed property by id, like an inspector edit; Hide values keys cannot be set. Read it back with aurelia_component_state.',
        inputSchema: schema({ id: { type: 'string' }, name: { type: 'string' }, value: {} }, ['id', 'name', 'value']),
        execute: (args: { id?: unknown; name?: unknown; value?: unknown }) => safely(() => setProperty(deps, String(args?.id), String(args?.name), args?.value, secret)),
      },
      {
        name: 'aurelia_read',
        description: 'One area of the app. route, activations, dependencies, definition need an id: the path for route (nothing navigates), else a component id. Optional id: store name, container, component for errors.',
        inputSchema: schema({ area: { enum: AREAS.split(', ') }, id: { type: 'string' } }, ['area']),
        execute: (args: { area?: unknown; id?: unknown }) => safely(() => read(deps, String(args?.area), args?.id as string | undefined, secret)),
      },
      {
        name: 'aurelia_profiler',
        description: 'Time an action: start, do it, stop; status reads it. Stop gives each activity with its cause, slowest components and bindings, and slow interactions; it ends only a recording an agent started.',
        inputSchema: actions,
        execute: (args: { action?: unknown }) => safely(() => profile(deps, String(args?.action), secret, own)),
      },
      {
        name: 'aurelia_timeline',
        description: 'Record what happens: start, do it, stop (status reads it), then aurelia_timeline_rows. Uses the layers chosen in the panel; stop ends only a recording an agent started.',
        inputSchema: actions,
        execute: (args: { action?: unknown }) => safely(() => record(deps, String(args?.action), own)),
      },
      {
        name: 'aurelia_component_for_element',
        description: 'The component that owns a page element from the snapshot: id and name for aurelia_component_state.',
        inputSchema: schema({ element: { type: 'object', 'x-mcp-type': 'HTMLElement' } }, ['element']),
        execute: (args: { element?: unknown }) => safely(() => owner(deps, args?.element)),
      },
    ],
  };
  listen(target, 'devtoolstooldiscovery', (event: Event) => (event as Event & { respondWith?: (g: typeof group) => void }).respondWith?.(group));
  return {
    stopProfiling: own.stop,
    // a start the agent did not make (the panel's, after DevTools closed and dropped the run) ends its claim
    startProfiling(mine?: boolean) {
      own.on = !!mine;
      return begin();
    },
    configureTimeline(cfg?: { recording?: boolean }) {
      if (cfg?.recording === false) own.tl = false;
      return configure(cfg);
    },
    setHideKeys(text: string) {
      const pattern = secretPattern(String(text));
      if (pattern !== 'invalid') secret = pattern;
    },
    hideKeys: () => secret,
  };
}
