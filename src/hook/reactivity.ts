import type { ReactivityEntry, ReactivityNode, ReactivitySnapshot, TemplateBinding } from '../shared/types';

export interface ReactivityDeps {
  unparse: (ast: unknown) => string | undefined;
}

type Obj = Record<string, any>;

export const bindingAst = (binding: Obj): Obj | undefined => binding.ast || binding.sourceExpression || binding.expression;

export function templateBindingIds(bindings: unknown[]): Map<unknown, string> {
  const ids = new Map<unknown, string>();
  for (const binding of bindings) {
    if (binding && bindingAst(binding as Obj)) ids.set(binding, `binding-${ids.size}`);
  }
  return ids;
}

const isTextNode = (target: unknown): boolean => (target as Node | null)?.nodeType === 3;

/** What a binding writes to: property, attribute (`class.x` / `style.x`), event, text node or ref; falls back to the binding class. */
export function bindingTarget(binding: Obj, type?: TemplateBinding['type']): string {
  const { targetAttribute, targetProperty, targetEvent } = binding;
  if (targetAttribute === 'class' || targetAttribute === 'style') return targetProperty ? `${targetAttribute}.${targetProperty}` : targetAttribute;
  if (targetEvent) return targetEvent;
  if (type === 'ref' || targetProperty === '$ref') return 'ref';
  if (targetProperty || targetAttribute) return targetProperty || targetAttribute;
  if (isTextNode(binding.target)) return 'text';
  const name: unknown = binding.constructor?.name;
  return typeof name === 'string' && name.endsWith('Binding') && name !== 'Binding' ? name.slice(0, -'Binding'.length).toLowerCase() : 'binding';
}

export function classifyBinding(binding: Obj, ast: Obj): TemplateBinding['type'] {
  const kind = ast.$kind || ast.kind || ast.type || (ast.constructor && ast.constructor.name) || 'unknown';
  if (kind === 'Interpolation' || kind === 'InterpolationBinding' || isTextNode(binding.target)) return 'interpolation';
  if (binding.targetEvent || kind === 'ListenerBinding' || kind === 'Listener') return 'listener';
  if (kind === 'RefBinding' || binding.targetProperty === '$ref') return 'ref';
  if (kind === 'LetBinding') return 'let';
  if (binding.targetAttribute || kind === 'AttributeBinding') return 'attribute';
  return 'property';
}

const observersOf = (obj: Obj): Obj | null => (obj && typeof obj === 'object' && obj.$observers && typeof obj.$observers === 'object' ? obj.$observers : null);
const isGetterObserver = (observer: Obj) => !!observer.$get && !!observer.obs;
const readsOf = (reader: Obj): unknown[] => [...(reader?.obs?.o instanceof Map ? reader.obs.o.keys() : [])];

function keyOf(obj: Obj, observer: Obj): string | null {
  const observers = observersOf(obj);
  if (observers) {
    for (const key of Object.keys(observers)) if (observers[key] === observer) return key;
  }
  const key = observer.k ?? observer._key;
  return typeof key === 'string' ? key : null;
}

function findPath(ast: unknown, key: string, deps: ReactivityDeps): string | null {
  if (!ast || typeof ast !== 'object') return null;
  const node = ast as Obj;
  if (node.$kind === 'AccessMember' && node.name === key) return deps.unparse(node) || null;
  for (const child of Object.values(node)) {
    const found = Array.isArray(child) ? child.map((c) => findPath(c, key, deps)).find(Boolean) : findPath(child, key, deps);
    if (found) return found;
  }
  return null;
}

interface Slot {
  node: ReactivityNode;
  own: boolean;
  readers: Set<unknown>;
  path: string | null;
  classHint: string | null;
}

interface Reader {
  id: unknown;
  entry: ReactivityEntry;
  ast?: unknown;
  getter?: Slot;
  observers: unknown[];
}

/** Inverts the component's own readers (getters, bindings incl. interpolation parts, watchers) into per-key "used by" lists. */
export function buildReactivity(controller: Obj, deps: ReactivityDeps): ReactivitySnapshot | { error: string } {
  try {
    const vm = controller.viewModel as Obj;
    const objects = new Map<unknown, Map<string, Slot>>();
    const readEntries: Array<{ entry: ReactivityEntry; slot: Slot }> = [];

    const slotFor = (observer: Obj): Slot | null => {
      const obj = observer?.o ?? observer?._obj;
      if (!obj || typeof obj !== 'object') return null;
      const key = keyOf(obj, observer);
      if (key === null) return null;
      let slots = objects.get(obj);
      if (!slots) objects.set(obj, (slots = new Map()));
      let slot = slots.get(key);
      if (!slot) {
        const ctor = (obj as Obj).constructor?.name;
        const node: ReactivityNode = { key, label: key, isGetter: isGetterObserver(observer), reads: [], usedBy: [] };
        slot = { node, own: obj === vm, readers: new Set(), path: null, classHint: ctor && ctor !== 'Object' ? ctor : null };
        slots.set(key, slot);
      }
      return slot;
    };

    const readers: Reader[] = [];
    const vmObservers = observersOf(vm) ?? {};
    for (const key of Object.keys(vmObservers)) {
      const observer = vmObservers[key];
      if (!observer || !isGetterObserver(observer) || !observer.obs) continue;
      readers.push({ id: observer, entry: { kind: 'get', label: key, key }, getter: slotFor(observer) ?? undefined, observers: readsOf(observer) });
    }
    const ids = templateBindingIds(controller.bindings ?? []);
    for (const binding of (controller.bindings ?? []) as Obj[]) {
      if (!binding) continue;
      const ast = bindingAst(binding);
      const observers = binding.partBindings ? (binding.partBindings as Obj[]).flatMap(readsOf) : readsOf(binding);
      const entry: ReactivityEntry = ast
        ? { kind: classifyBinding(binding, ast), label: deps.unparse(ast) ?? '', bindingId: ids.get(binding) }
        : { kind: 'watch', label: binding.$get?.name || binding.get?.name || 'watch' };
      readers.push({ id: binding, entry, ast, observers });
    }

    for (const reader of readers) {
      for (const observer of reader.observers) {
        const slot = slotFor(observer as Obj);
        if (!slot || slot.readers.has(reader.id)) continue;
        slot.readers.add(reader.id);
        slot.node.usedBy.push(reader.entry);
        if (!slot.own && slot.path === null && reader.ast) slot.path = findPath(reader.ast, slot.node.key, deps);
        if (reader.getter) {
          const entry: ReactivityEntry = { kind: slot.own ? 'this' : 'foreign', label: slot.node.key, key: slot.node.key };
          reader.getter.node.reads.push(entry);
          readEntries.push({ entry, slot });
        }
      }
    }

    const own: ReactivityNode[] = [];
    const foreign: ReactivityNode[] = [];
    for (const [obj, slots] of objects) {
      for (const slot of slots.values()) {
        const { node } = slot;
        if (!node.usedBy.length && !node.reads.length) continue;
        if (obj === vm) {
          own.push(node);
          continue;
        }
        node.label = slot.path ?? (slot.classHint ? `${slot.classHint}.${node.key}` : node.key);
        node.foreign = { path: node.label, classHint: slot.classHint };
        foreign.push(node);
      }
    }
    for (const { entry, slot } of readEntries) entry.label = slot.node.label;
    const byLabel = (a: ReactivityNode, b: ReactivityNode) => (a.label < b.label ? -1 : a.label > b.label ? 1 : 0);
    return { nodes: [...own.sort(byLabel), ...foreign.sort(byLabel)] };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}
