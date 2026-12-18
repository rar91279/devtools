import { DEFAULT_HIDE_KEYS, HIDDEN, hideInJson, secretPattern, stringifyHidden } from '../shared/hide-secrets';
import { toJson } from '../shared/value-preview';
import { listen } from './listen';
import type { ComponentNode, ComponentTreeSnapshot, HookCallError, PropertySnapshot, SetPropertyResult, TimelineSnapshot } from '../shared/types';
import { errorText } from './error-text';

export interface AgentToolDeps {
  tree: () => ComponentTreeSnapshot | HookCallError;
  state: (id: string) => PropertySnapshot | null;
  timeline: () => TimelineSnapshot | HookCallError;
  set: (id: string, name: string, value: unknown) => SetPropertyResult;
  raw: (id: string, name: string) => unknown;
}

interface AgentNode { id: string; name: string; kind: string; children: AgentNode[] }

const MAX_NODES = 2000;
const schema = (properties: Record<string, unknown> = {}, required: string[] = []) => ({ $schema: 'http://json-schema.org/draft-07/schema#', type: 'object', properties, required, additionalProperties: false });
const mask = (value: unknown, secret: RegExp | null) => (value === undefined ? undefined : JSON.parse(stringifyHidden(value, secret, 0)));
// object rows are preview text, so the live value decides whether a hidden key sits inside
const holds = (value: unknown, secret: RegExp) => !!value && typeof value === 'object' && hideInJson(toJson(value), secret).includes(`"${HIDDEN}"`);
const rows = (list: PropertySnapshot['bindables'], secret: RegExp | null, raw: (name: string) => unknown) => list.map(({ name, value }) => ({ name, value: secret && (secret.test(name) || holds(raw(name), secret)) ? HIDDEN : mask(value, secret) }));

function safely<T>(read: () => T) {
  try {
    return read();
  } catch (error) {
    return { error: errorText(error) };
  }
}

function componentTree(deps: AgentToolDeps) {
  const tree = deps.tree();
  if ('error' in tree) return tree;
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
      out.push({ id: node.componentId, name: node.name, kind: node.kind, children: [] });
      out[out.length - 1].children = trim(node.children);
    }
    return out;
  };
  const components = trim(tree.apps);
  return truncated ? { version: tree.version, components, truncated: true } : { version: tree.version, components };
}

function componentState(deps: AgentToolDeps, id: string, secret: RegExp | null) {
  const snapshot = deps.state(String(id));
  if (!snapshot) return { error: `No component with id ${id}. Call aurelia_component_tree for ids.` };
  const raw = (name: string) => deps.raw(String(id), name);
  return { id: String(id), bindables: rows(snapshot.bindables, secret, raw), properties: rows(snapshot.properties, secret, raw) };
}

function setProperty(deps: AgentToolDeps, id: string, name: string, value: unknown, secret: RegExp | null) {
  const state = componentState(deps, id, secret);
  if ('error' in state) return state;
  const row = [...state.bindables, ...state.properties].find((r) => r.name === name);
  if (!row) return { error: `No property ${name} on ${id}. See aurelia_component_state.` };
  if (secret && row.value === HIDDEN) return { error: `${name} is hidden by Hide values.` };
  return deps.set(id, name, value);
}

function timelineRows(deps: AgentToolDeps, limit: unknown, secret: RegExp | null) {
  const snapshot = deps.timeline();
  if ('error' in snapshot) return snapshot;
  const count = Math.min(500, Math.max(1, Math.floor(Number(limit) || 100)));
  const picked = snapshot.rows.slice(-count).map(({ id, t, layer, title, componentName, duration, payload, cause }) => mask({ id, t, layer, title, componentName, duration, payload, cause }, secret));
  const recording = snapshot.config.recording;
  return recording ? { recording, rows: picked } : { recording, rows: picked, note: 'The Timeline is not recording. Start it in the Aurelia panel.' };
}

/** Answers Chrome DevTools for agents' tool discovery with Aurelia tools that read and set one property; nothing runs until an agent asks. */
export function installAgentTools(target: EventTarget, deps: AgentToolDeps) {
  let secret: RegExp | null = new RegExp(DEFAULT_HIDE_KEYS, 'i');
  const group = {
    name: 'Aurelia DevTools',
    description: 'Read the Aurelia app on this page (component tree, one component\'s state, the Timeline) and set one property.',
    tools: [
      {
        name: 'aurelia_component_tree',
        description: 'The Aurelia component tree: id, name, kind and children of each component (at most 2000).',
        inputSchema: schema(),
        execute: () => safely(() => componentTree(deps)),
      },
      {
        name: 'aurelia_component_state',
        description: 'Bindables and properties of one component, by an id from aurelia_component_tree. Keys matching the Hide values setting show [hidden].',
        inputSchema: schema({ id: { type: 'string', description: 'Component id, for example aui-3' } }, ['id']),
        execute: (args: { id?: unknown }) => safely(() => componentState(deps, String(args?.id), secret)),
      },
      {
        name: 'aurelia_timeline_rows',
        description: 'The last rows of the Aurelia Timeline (lifecycle, bindings, store, router, events). Keys matching the Hide values setting show [hidden].',
        inputSchema: schema({ limit: { type: 'integer', minimum: 1, maximum: 500, default: 100 } }),
        execute: (args: { limit?: unknown }) => safely(() => timelineRows(deps, args?.limit, secret)),
      },
      {
        name: 'aurelia_set_property',
        description: 'Set a component property by id, as the inspector\'s edit does. Hide values keys cannot be set.',
        inputSchema: schema({ id: { type: 'string' }, name: { type: 'string' }, value: {} }, ['id', 'name', 'value']),
        execute: (args: { id?: unknown; name?: unknown; value?: unknown }) => safely(() => setProperty(deps, String(args?.id), String(args?.name), args?.value, secret)),
      },
    ],
  };
  listen(target, 'devtoolstooldiscovery', (event: Event) => (event as Event & { respondWith?: (g: typeof group) => void }).respondWith?.(group));
  return {
    setHideKeys(text: string) {
      const pattern = secretPattern(String(text));
      if (pattern !== 'invalid') secret = pattern;
    },
  };
}
