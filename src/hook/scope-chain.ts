import type { HookCallError, Property, ScopeChain, ScopeFrame, ScopeFrameKind } from '../shared/types';
import { componentName, bindableNames, v1Declaration, type V1Item } from './v1';
import { errorOf } from './error-text';
import { isObject } from './natives';

// Public Scope fields only (architecture R21-1): Aurelia 2 parent, bindingContext, overrideContext, isBoundary;
// Aurelia 1 override contexts { bindingContext, parentOverrideContext } and binding.source { bindingContext, overrideContext }
type Frame = any;

export interface ScopeHit {
  frame: number;
  where: 'override' | 'binding';
  context: any;
}

const has = (target: unknown, name: PropertyKey) => isObject(target) && name in target;
const isV2 = (start: Frame) => isObject(start) && 'isBoundary' in start;
const v1Context = (start: Frame) => (isObject(start) && 'overrideContext' in start ? (start as any).overrideContext : start);
const hasOwn = (target: object, name: PropertyKey) => Object.hasOwn(target, name);
const v1BoundAst = (tc: any, property: string) => (tc.boundProperties ?? []).find((p: any) => p?.binding?.targetProperty === property)?.binding.sourceExpression;

export const isRepeat = (name: string | null | undefined) => name === 'repeat' || name === 'virtual-repeat';

/** Zero-based position and count of a row. A virtual-repeat renders and recycles only a window of the list, so its row's own `$index` counts, not its place among the views */
export function itemPosition(name: string | undefined, vm: any, views: any[], index: number): [index: number, count: number] {
  const row = name === 'virtual-repeat' && (views[index]?.scope ?? views[index])?.overrideContext;
  return row ? [row.$index, row.$length ?? vm.items?.length] : [index, views.length];
}

export function scopeOf(binding: any): Frame | null {
  if (!isObject(binding)) return null;
  const b = binding as any;
  const scope = b._scope ?? b.s ?? b.source;
  return has(scope, 'bindingContext') ? scope : null;
}

/** Nearest first: Aurelia 2 follows `parent`, Aurelia 1 `parentOverrideContext`, and past a component's own context its `__parentOverrideContext` */
export function framesOf(start: Frame): Frame[] {
  const frames: Frame[] = [];
  const v2 = isV2(start);
  for (let frame = v2 ? start : v1Context(start); isObject(frame) && !frames.includes(frame); ) {
    frames.push(frame);
    frame = v2 ? (frame as any).parent : ((frame as any).parentOverrideContext ?? (frame as any).__parentOverrideContext);
  }
  return frames;
}

const hitIn = (frames: Frame[], frame: Frame, name: PropertyKey, overrideOf: (f: Frame) => any): ScopeHit => {
  const override = has(overrideOf(frame), name);
  return { frame: frames.indexOf(frame), where: override ? 'override' : 'binding', context: override ? overrideOf(frame) : frame.bindingContext };
};

/** The context a binding reads `name` from, as Aurelia 2 `Scope.getContext` or Aurelia 1 `getContextFor` would find it */
export function whereIs(start: Frame, name: PropertyKey, ancestor = 0): ScopeHit | null {
  if (!isObject(start)) return null;
  const frames = framesOf(start);
  if (isV2(start)) {
    const override = (s: Frame) => s.overrideContext;
    let current = start as any;
    if (ancestor > 0) {
      while (ancestor-- > 0) {
        current = current.parent;
        if (current == null) return null;
      }
      return hitIn(frames, current, name, override);
    }
    while (current != null && !current.isBoundary && !has(current.overrideContext, name) && !has(current.bindingContext, name)) current = current.parent;
    if (current == null) return { frame: 0, where: 'binding', context: (start as any).bindingContext };
    return hitIn(frames, current, name, override);
  }
  const self = (oc: Frame) => oc;
  let oc = v1Context(start);
  if (ancestor > 0) {
    while (ancestor && oc) {
      ancestor--;
      oc = oc.parentOverrideContext;
    }
    return ancestor || !oc ? null : hitIn(frames, oc, name, self);
  }
  while (oc && !has(oc, name) && !has(oc.bindingContext, name)) oc = oc.parentOverrideContext;
  if (oc) return hitIn(frames, oc, name, self);
  const fallback = (start as any).bindingContext ?? v1Context(start);
  return { frame: 0, where: fallback === v1Context(start) ? 'override' : 'binding', context: fallback };
}

const SKIPPED = new Set(['__items__', 'bindingContext', 'parentOverrideContext', '__parentOverrideContext', '$this']);
const REPEAT_GETTERS = ['$first', '$last', '$middle', '$even', '$odd', '$previous'];

interface Described {
  kind: ScopeFrameKind;
  label: string;
  componentId?: string;
}

export interface ScopeChainDeps {
  /** Rows through the existing value conversion and caps */
  rowsOf: (values: Record<string, unknown>) => Property[];
  unparse: (ast: unknown) => string;
  getInstanceId: (controller: any) => string;
  /** The Aurelia 1 controller whose view-model is `viewModel`, searched upward from the start controller's host */
  v1ControllerOf: (viewModel: unknown, start: any) => any;
  /** The Aurelia 1 repeat or `with` whose view holds `context`, found through the comment anchors from the start controller's host */
  v1ItemOf: (context: unknown, start: any) => V1Item | null;
}

export function createScopeChain({ rowsOf, unparse, getInstanceId, v1ControllerOf, v1ItemOf }: ScopeChainDeps) {
  const isV1Controller = (controller: any) => !!controller?.behavior;

  function startOf(controller: any): Frame | null {
    if (isV1Controller(controller)) return controller.view?.overrideContext ?? controller.scope?.overrideContext ?? null;
    return controller?.scope ?? null;
  }

  function describeV2(frame: Frame, owners: any[]): Described {
    // if, else, switch, promise and au-slot views share their host's scope, so the component owning it wins
    const owner = owners.find((c) => c.scope === frame && c.vmKind === 'customElement') ?? owners.find((c) => c.scope === frame && c.vmKind === 'synthetic');
    if (owner?.vmKind === 'customElement') return { kind: 'component', label: `${owner.definition?.name} view-model`, componentId: getInstanceId(owner) };
    const controller = owner?.vmKind === 'synthetic' ? owner.parent : null;
    const name = controller?.definition?.name;
    const vm = controller?.viewModel;
    const bound = (test: (b: any) => unknown) => (controller.parent?.bindings ?? []).find((b: any) => b?.target === vm && test(b));
    if (isRepeat(name)) {
      const views: any[] = vm?.views ?? [];
      const [index, count] = itemPosition(name, vm, views, views.findIndex((view) => view?.scope === frame));
      return { kind: 'repeat', label: `${name}.for="${unparse(vm?.forOf ?? bound((b) => b.ast?.iterable)?.ast)}" · item ${index + 1} of ${count}` };
    }
    if (name === 'with') {
      const binding = bound((b) => b.targetProperty === 'value');
      return { kind: 'with', label: binding ? `with.bind="${unparse(binding.ast)}"` : 'with' };
    }
    return { kind: 'context', label: 'Context object' };
  }

  const v1Owner = (frame: Frame, start: any) => (start?.viewModel === frame.bindingContext ? start : v1ControllerOf(frame.bindingContext, start));

  function describeV1(frame: Frame, start: any): Described {
    if (hasOwn(frame, '$index')) {
      const found = v1ItemOf(frame, start);
      if (!found || found.index === -1) return { kind: 'repeat', label: `repeat item ${Number(frame.$index) + 1}` };
      const vm = found.tc.viewModel;
      const name = found.tc.behavior?.attributeName ?? 'repeat';
      const [index, count] = itemPosition(name, vm, found.views, found.index);
      return { kind: 'repeat', label: `${name}.for="${v1Declaration(vm)} of ${unparse(v1BoundAst(found.tc, 'items'))}" · item ${index + 1} of ${count}` };
    }
    const controller = v1Owner(frame, start);
    if (controller?.behavior?.elementName) return { kind: 'component', label: `${componentName(controller)} view-model`, componentId: getInstanceId(controller) };
    const found = v1ItemOf(frame.bindingContext, start);
    if (found?.index === -1) return { kind: 'with', label: `with.bind="${unparse(v1BoundAst(found.tc, 'value'))}"` };
    return { kind: 'context', label: 'Context object' };
  }

  /** bindables: Aurelia 1 defines them on the prototype, where Object.keys does not see them */
  function valuesOf(frame: Frame, kind: ScopeFrameKind, v2: boolean, bindables: string[] = []): Record<string, unknown> {
    const values: Record<string, unknown> = {};
    const override = v2 ? frame.overrideContext : frame;
    const add = (source: any, skipDollar: boolean, names: string[] = []) => {
      if (!isObject(source)) return;
      for (const key of [...names, ...Object.keys(source)]) {
        if (SKIPPED.has(key) || (skipDollar && key.startsWith('$'))) continue;
        try {
          values[key] = (source as any)[key];
        } catch {}
      }
    };
    add(frame.bindingContext, kind === 'component', bindables);
    add(override, false);
    if (v2 && kind === 'repeat') for (const key of REPEAT_GETTERS) if (has(override, key) && override[key] !== undefined) values[key] = override[key];
    return values;
  }

  function ownersOf(controller: any): any[] {
    const owners: any[] = [];
    for (let c = controller; c && !owners.includes(c); c = c.parent) owners.push(c);
    return owners;
  }

  function describe(start: Frame, controller: any): { frames: Frame[]; described: Described[]; v2: boolean } {
    const frames = framesOf(start);
    const v2 = isV2(start);
    const owners = ownersOf(controller);
    const described = frames.map((frame) => (v2 ? describeV2(frame, owners) : describeV1(frame, controller)));
    return { frames, described, v2 };
  }

  /** The nearest repeat or `with` frame, without labelling the component frames on the way */
  function itemFrameOf(start: Frame, controller: any): { frame: Frame; kind: ScopeFrameKind; v2: boolean } | null {
    const v2 = isV2(start);
    const owners = ownersOf(controller);
    for (const frame of framesOf(start)) {
      // A with view always has a parentOverrideContext, but so does a component that inherits its parent's context (compose view-model)
      const kind = v2 ? describeV2(frame, owners).kind : hasOwn(frame, '$index') ? 'repeat' : frame.parentOverrideContext ? describeV1(frame, controller).kind : null;
      if (kind === 'repeat' || kind === 'with') return { frame, kind, v2 };
    }
    return null;
  }

  function chainFrom(start: Frame, controller: any, ownId: string | null): ScopeChain {
    const { frames, described, v2 } = describe(start, controller);
    // Bindings on the host element start one frame up: the component's own template sees only its view-model
    const lookupStart = ownId !== null && described[0]?.componentId === ownId ? 1 : 0;
    const isBoundary = (frame: Frame) => (v2 ? !!frame.isBoundary : !frame.parentOverrideContext);
    const firstBoundary = frames.findIndex((frame, index) => index >= lookupStart && isBoundary(frame));
    return {
      frames: frames.map((frame, index): ScopeFrame => {
        const { kind } = described[index];
        const values = valuesOf(frame, kind, v2, v2 || kind !== 'component' ? [] : bindableNames(v1Owner(frame, controller)));
        const nearer = frames.slice(lookupStart, index);
        return {
          ...described[index],
          boundary: isBoundary(frame),
          beyondBoundary: firstBoundary !== -1 && index > firstBoundary,
          rows: rowsOf(values).map((row) => ({ ...row, canEdit: false })),
          hidden: index < lookupStart ? [] : Object.keys(values).filter((name) => nearer.some((f) => has(f.bindingContext, name) || has(v2 ? f.overrideContext : f, name))),
        };
      }),
    };
  }

  function getScopeChain(controller: any, ownId: string | null): ScopeChain | HookCallError {
    try {
      const start = startOf(controller);
      if (!start) return { error: 'This component has no scope yet.' };
      return chainFrom(start, controller, ownId);
    } catch (error) {
      return errorOf(error);
    }
  }

  /** The nearest repeat or `with` frame above the component's own scope, as a plain object of its values */
  function itemContextOf(controller: any): Record<string, unknown> | null {
    const start = startOf(controller);
    const item = start ? itemFrameOf(start, controller) : null;
    return item ? valuesOf(item.frame, item.kind, item.v2) : null;
  }

  /** The same for a binding's scope (an Elements selection that is not a component); Aurelia 1 needs the nearest controller to tell a with view from a component */
  function itemContextOfScope(scope: Frame, controller: any = null): Record<string, unknown> | null {
    const found = itemFrameOf(scope, isV2(scope) ? null : controller);
    if (found) return valuesOf(found.frame, found.kind, found.v2);
    // Without controllers a v2 item scope reads as Context object; the nearest non-boundary frame is the item
    const item = isV2(scope) ? framesOf(scope).find((frame) => !frame.isBoundary) : undefined;
    return item ? valuesOf(item, 'context', true) : null;
  }

  return { getScopeChain, chainFrom, itemContextOf, itemContextOfScope };
}
