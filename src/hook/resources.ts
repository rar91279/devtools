import type { HookCallError, ResourceKind, ResourceList, ResourceRow } from '../shared/types';
import type { AppRecord } from './apps';
import { resolverMap, strategyOf } from './di';
import { FRAMEWORK_NAMES } from './framework-names';
import { walkControllers, walkV1Controllers } from './tree';

type Controller = any;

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

export function createResources(deps: ResourcesDeps) {
  const sources = new Map<string, Function>();

  function listV2(record: AppRecord, index: number, rows: ResourceRow[]): void {
    const rootLabel = index ? `Root container (app ${index + 1})` : 'Root container';
    const visits: Array<{ container: any; owner: Controller | null }> = [{ container: record.container, owner: null }];
    const rendered = new Map<unknown, number>();
    const root = record.aurelia?.root?.controller;
    for (const { controller, parent } of walkControllers(root ? [root] : [])) {
      const Type = controller.definition?.Type;
      if (Type) rendered.set(Type, (rendered.get(Type) ?? 0) + 1);
      const own = controller.container;
      if (own && own !== (parent ? parent.container : record.container)) visits.push({ container: own, owner: controller });
    }
    const seen = new Set<unknown>();
    for (const { container, owner } of visits) {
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
        if (Type) sources.set(rows[rows.length - 1].key, Type);
      }
    }
  }

  // Aurelia 1: each view's ViewResources holds its <require>s; aurelia.resources the global ones
  function listV1(record: AppRecord, rows: ResourceRow[]): void {
    const global = record.aurelia?.resources;
    const visits: Array<{ resources: any; owner: Controller | null }> = [{ resources: global, owner: null }];
    const rendered = new Map<unknown, number>();
    for (const { controller } of walkV1Controllers([record.aurelia?.root])) {
      rendered.set(controller.behavior, (rendered.get(controller.behavior) ?? 0) + 1);
      const own = controller.view?.resources;
      if (own && own !== global) visits.push({ resources: own, owner: controller });
    }
    const seen = new Set<unknown>();
    const maps: Array<[string, ResourceKind]> = [['elements', 'element'], ['attributes', 'attribute'], ['valueConverters', 'value-converter'], ['bindingBehaviors', 'binding-behavior']];
    for (const { resources, owner } of visits) {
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
          if (typeof Type === 'function') sources.set(key, Type);
        }
      }
    }
  }

  const api = {
    listResources(): ResourceList | HookCallError {
      try {
        sources.clear();
        const rows: ResourceRow[] = [];
        let version: 1 | 2 = 2;
        deps.getAppRecords().forEach((record, index) => {
          if (record.version === 1) {
            version = 1;
            listV1(record, rows);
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
  };
  return api;
}
