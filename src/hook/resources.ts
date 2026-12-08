import type { HookCallError, ResourceKind, ResourceList, ResourceRow, ResourceUsage } from '../shared/types';
import type { AppRecord } from './apps';
import { resolverMap, strategyOf } from './di';
import { forEachResourceUse } from './expression';
import { FRAMEWORK_NAMES } from './framework-names';
import { v1Views, viewsOf, walkRendered, walkV1Controllers } from './tree';
import { componentName } from './v1';

type Controller = any;
/** Who uses a resource: the component whose template holds the use, with a count; keyed by class (elements, attributes) or kind:name */
type Uses = Map<unknown, Map<Controller, number>>;
interface Scan<T> { rendered: Map<unknown, number>; uses: Uses; visits: Array<{ at: T; owner: Controller | null }> }
/** What getResourceUsage reads for a listed row: the app and the class, or the kind:name keys of a converter or behavior */
interface Target { index: number; ids: unknown[] }

export interface ResourcesDeps {
  getAppRecords: () => AppRecord[];
  getInstanceId: (controller: Controller) => string;
}

const METADATA: symbol = (Symbol as { metadata?: symbol }).metadata ?? Symbol.for('Symbol.metadata');
const PREFIX = 'au:resource:';
const KINDS: Record<string, ResourceKind> = {
  'custom-element': 'element',
  'custom-attribute': 'attribute',
  'value-converter': 'value-converter',
  'binding-behavior': 'binding-behavior',
};
const ORDER: ResourceKind[] = ['element', 'attribute', 'value-converter', 'binding-behavior'];
// aurelia-templating-resources and aurelia-templating-router register these globally
const V1_FRAMEWORK_RESOURCES: ReadonlySet<string> = new Set([
  'if', 'else', 'repeat', 'compose', 'show', 'hide', 'focus', 'with', 'replaceable', 'sanitizeHTML', 'attr', 'oneTime', 'oneWay', 'toView',
  'fromView', 'twoWay', 'throttle', 'debounce', 'self', 'signal', 'updateTrigger', 'router-view', 'route-href', 'view-spy', 'compile-spy', 'au-slot',
]);

const errorOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));
const classNameOf = (Type: unknown): string | null => (typeof Type === 'function' && Type.name ? Type.name : null);
const byKindThenName = (a: ResourceRow, b: ResourceRow): number =>
  ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });

// The class a resource key's resolver builds, without building it: singleton/transient hold the class, an alias the target key or class
function typeOf(resolver: any, map: Map<unknown, any>, depth = 0): Function | null {
  const strategy = strategyOf(resolver);
  const state = resolver?._state;
  if (strategy === 1 || strategy === 2) return typeof state === 'function' ? state : null;
  if (strategy === 5) return typeof state === 'function' ? state : depth ? null : typeOf(map.get(state), map, 1);
  if (strategy === 0) return state?.constructor ?? null;
  return null;
}

const definitionOf = (Type: any, kind: string): any => Type?.[METADATA]?.[`${PREFIX}${kind}`] ?? Type?.$au ?? null;

// shortcut: bundlers shorten Aurelia's class names but keep the app's decorated resource classes, so a minified name counts as framework; revisit if an app resource shows as framework
const isV2Framework = (Type: unknown): boolean => {
  const name = classNameOf(Type) ?? '';
  return FRAMEWORK_NAMES.has(name) || name.length <= 2;
};

const MAX_USED_IN = 200;
const isConverterOrBehavior = (kind: ResourceKind): kind is 'value-converter' | 'binding-behavior' => kind === 'value-converter' || kind === 'binding-behavior';

function bump(uses: Uses, id: unknown, owner: Controller): void {
  let owners = uses.get(id);
  if (!owners) uses.set(id, (owners = new Map()));
  owners.set(owner, (owners.get(owner) ?? 0) + 1);
}

// Aurelia 2 bindings carry ast, Aurelia 1 sourceExpression, an Aurelia 1 interpolation its expressions in parts
function addBindingUses(binding: any, owner: Controller | null, uses: Uses): void {
  if (binding && owner) forEachResourceUse(binding.ast ?? binding.sourceExpression ?? binding.parts, (kind, name) => bump(uses, `${kind}:${name}`, owner));
}

const totalOf = (uses: Uses, ids: unknown[]): number => {
  let total = 0;
  for (const id of ids) for (const count of uses.get(id)?.values() ?? []) total += count;
  return total;
};

// One walk over the rendered controllers: what renders, who uses what, and the containers to read
function scanV2(record: AppRecord): Scan<any> {
  const scan: Scan<any> = { rendered: new Map(), uses: new Map(), visits: [{ at: record.container, owner: null }] };
  const inner = new Map<Controller, Controller | null>();
  const views = new Set<Controller>();
  const root = record.aurelia?.root?.controller;
  for (const { controller, parent } of walkRendered(root ? [root] : [])) {
    const outer = parent ? (inner.get(parent) ?? null) : null;
    const element = controller.vmKind === 'customElement';
    inner.set(controller, element ? controller : outer);
    const Type = controller.definition?.Type;
    if (Type) {
      scan.rendered.set(Type, (scan.rendered.get(Type) ?? 0) + 1);
      if (outer) bump(scan.uses, Type, outer);
    }
    const own = controller.container;
    if (own && own !== (parent ? parent.container : record.container)) scan.visits.push({ at: own, owner: controller });
    if (element) for (const binding of controller.bindings ?? []) addBindingUses(binding, controller, scan.uses);
    for (const view of viewsOf(controller)) {
      if (views.has(view) || view.isActive === false) continue;
      views.add(view);
      for (const binding of view.bindings ?? []) addBindingUses(binding, outer, scan.uses);
    }
  }
  return scan;
}

function scanV1(record: AppRecord): Scan<any> {
  const global = record.aurelia?.resources;
  const scan: Scan<any> = { rendered: new Map(), uses: new Map(), visits: [{ at: global, owner: null }] };
  const inner = new Map<Controller, Controller | null>();
  const views = new Set<unknown>();
  for (const { controller, parent } of walkV1Controllers([record.aurelia?.root])) {
    const outer = parent ? (inner.get(parent) ?? null) : null;
    inner.set(controller, controller.behavior.elementName ? controller : outer);
    scan.rendered.set(controller.behavior, (scan.rendered.get(controller.behavior) ?? 0) + 1);
    if (outer) bump(scan.uses, controller.behavior, outer);
    // the bindings into a child's bindables sit on the child (boundProperties) but belong to the template around it
    for (const property of controller.boundProperties ?? []) addBindingUses(property?.binding, outer, scan.uses);
    for (const view of v1Views(controller)) {
      if (views.has(view)) continue;
      views.add(view);
      const owner = view.controller?.behavior?.elementName ? view.controller : inner.get(controller);
      for (const binding of view.bindings ?? []) addBindingUses(binding, owner, scan.uses);
    }
    const own = controller.view?.resources;
    if (own && own !== global) scan.visits.push({ at: own, owner: controller });
  }
  return scan;
}

export function createResources(deps: ResourcesDeps) {
  const sources = new Map<string, Function>();
  const targets = new Map<string, Target>();

  // shortcut: converters and behaviors count by name, so two local ones with the same name share a count; key them by container if an app does that
  function track(row: ResourceRow, index: number, identity: unknown, uses: Uses): void {
    const ids = isConverterOrBehavior(row.kind) ? [row.name, ...row.aliases].map((name) => `${row.kind}:${name}`) : [identity];
    targets.set(row.key, { index, ids });
    if (isConverterOrBehavior(row.kind)) row.rendered = totalOf(uses, ids);
  }

  function listV2(record: AppRecord, index: number, rows: ResourceRow[]): void {
    const rootLabel = index ? `Root container (app ${index + 1})` : 'Root container';
    const { rendered, uses, visits } = scanV2(record);
    const seen = new Set<unknown>();
    for (const { at: container, owner } of visits) {
      const map = resolverMap(container);
      if (!map) continue;
      const containerId = owner ? deps.getInstanceId(owner) : `root:${index}`;
      const containerLabel = owner ? String(owner.definition?.name ?? containerId) : rootLabel;
      for (const [key, resolver] of map) {
        if (typeof key !== 'string' || !key.startsWith(PREFIX)) continue;
        const [kindWord, ...rest] = key.slice(PREFIX.length).split(':');
        const kind = KINDS[kindWord];
        const name = rest.join(':');
        if (!kind || !name) continue;
        const Type = typeOf(resolver, map);
        const definition = definitionOf(Type, kindWord);
        if (definition?.name && definition.name !== name) continue;
        const identity = Type ?? key;
        if (seen.has(identity)) continue;
        seen.add(identity);
        const local = owner && owner.definition?.Type !== Type;
        rows.push({
          key: `${kind}:${name}@${containerId}`,
          kind,
          name,
          aliases: Array.isArray(definition?.aliases) ? definition.aliases.map(String) : [],
          ...(definition?.isTemplateController && { templateController: true as const }),
          framework: isV2Framework(Type),
          className: classNameOf(Type),
          containerId,
          containerLabel,
          ...(local && { localTo: { componentId: containerId, name: containerLabel } }),
          ...((kind === 'element' || kind === 'attribute') && { rendered: rendered.get(Type) ?? 0 }),
        });
        track(rows[rows.length - 1], index, Type, uses);
        if (Type) sources.set(rows[rows.length - 1].key, Type);
      }
    }
  }

  // Aurelia 1: each view's ViewResources holds its <require>s; aurelia.resources the global ones
  function listV1(record: AppRecord, index: number, rows: ResourceRow[]): void {
    const { rendered, uses, visits } = scanV1(record);
    const seen = new Set<unknown>();
    const maps: Array<[string, ResourceKind]> = [['elements', 'element'], ['attributes', 'attribute'], ['valueConverters', 'value-converter'], ['bindingBehaviors', 'binding-behavior']];
    for (const { at: resources, owner } of visits) {
      if (!resources) continue;
      const ownerName = owner ? String(owner.behavior?.elementName ?? owner.behavior?.attributeName ?? '') : '';
      const ownerId = owner ? deps.getInstanceId(owner) : '';
      for (const [field, kind] of maps) {
        const entries = resources[field];
        for (const name in entries ?? {}) {
          const entry = entries[name];
          if (!entry || seen.has(entry)) continue;
          seen.add(entry);
          const isBehavior = kind === 'element' || kind === 'attribute';
          const Type = isBehavior ? entry.target : entry.constructor;
          const key = `${kind}:${name}@${ownerId || 'global'}`;
          // a routed or root component's own view resources hold the component itself
          const local = owner && entry !== owner.behavior;
          rows.push({
            key,
            kind,
            name,
            aliases: [],
            ...(entry.liftsContent && { templateController: true as const }),
            framework: !owner && V1_FRAMEWORK_RESOURCES.has(name),
            className: classNameOf(Type),
            containerLabel: owner ? ownerName : 'Global resources',
            ...(local && { localTo: { componentId: ownerId, name: ownerName } }),
            ...(isBehavior && { rendered: rendered.get(entry) ?? 0 }),
          });
          track(rows[rows.length - 1], index, entry, uses);
          if (typeof Type === 'function') sources.set(key, Type);
        }
      }
    }
  }

  const api = {
    listResources(): ResourceList | HookCallError {
      try {
        sources.clear();
        targets.clear();
        const rows: ResourceRow[] = [];
        let version: 1 | 2 = 2;
        deps.getAppRecords().forEach((record, index) => {
          if (record.version === 1) {
            version = 1;
            listV1(record, index, rows);
          } else if (record.container) listV2(record, index, rows);
        });
        return { rows: rows.sort(byKindThenName), version };
      } catch (error) {
        return { error: errorOf(error) };
      }
    },

    getResourceSource(key: string): Function | HookCallError {
      if (!sources.has(key)) api.listResources();
      return sources.get(key) ?? { error: 'no-class' };
    },

    /** Reads the page again, so the list is what renders now even when the tab's list is older */
    getResourceUsage(key: string): ResourceUsage | HookCallError {
      try {
        if (!targets.has(key)) api.listResources();
        const target = targets.get(key);
        const record = target && deps.getAppRecords()[target.index];
        if (!target || !record) return { error: 'unknown-resource' };
        const { uses } = record.version === 1 ? scanV1(record) : scanV2(record);
        const owners = new Map<Controller, number>();
        let total = 0;
        for (const id of target.ids) {
          for (const [owner, count] of uses.get(id) ?? []) {
            owners.set(owner, (owners.get(owner) ?? 0) + count);
            total += count;
          }
        }
        const components = [...owners].slice(0, MAX_USED_IN).map(([owner, count]) => ({ componentId: deps.getInstanceId(owner), name: componentName(owner), count }));
        return { key, components, total, more: Math.max(0, owners.size - MAX_USED_IN) };
      } catch (error) {
        return { error: errorOf(error) };
      }
    },
  };
  return api;
}
