import type { ConsoleLogResult, ConsoleLogTarget, ConsolePathSegment, ConsoleSlots, HookCallError } from '../shared/types';
import type { PageLog } from './page-console';
import { componentName } from './v1';

export interface ConsoleRefsDeps {
  win: any;
  getController: (componentId: string) => any;
  resolveRoot: (target: ConsoleLogTarget) => { root: unknown } | HookCallError;
  pageLog: PageLog;
  nearest: (node: Node) => { controller: any; id: string } | null;
  findByViewModel: (viewModel: unknown) => any;
  findController: (componentKey: string) => any;
  getInstanceId: (controller: any) => string;
  postInspect: (componentId: string) => void;
  capacity?: number;
}

const OWN_GETTER = '__auDevtoolsConsoleRef';
const NOT_INSIDE = 'inspectAurelia: this element is not inside an Aurelia component.';
const WRONG_TARGET = 'inspectAurelia: pass an element, a component view-model or a controller.';

const isOurs = (descriptor: PropertyDescriptor | undefined) => !descriptor || !!(descriptor.get ?? descriptor.value)?.[OWN_GETTER];
const MISSING = Symbol('missing');

const errorOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export const isCspBlock = (error: unknown): boolean => error instanceof EvalError || (error as Error | null)?.name === 'EvalError';

function step(value: any, key: ConsolePathSegment): unknown {
  if (value === null || value === undefined) return MISSING;
  if (typeof key === 'object') {
    const items = value instanceof Map || value instanceof Set ? [...value] : [];
    if (key.entry >= items.length) return MISSING;
    return value instanceof Map ? { key: items[key.entry][0], value: items[key.entry][1] } : items[key.entry];
  }
  if (value instanceof Map) return value.has(key) ? value.get(key) : MISSING;
  if (value instanceof Set) {
    const items = [...value];
    return Number(key) < items.length ? items[Number(key)] : MISSING;
  }
  return key in Object(value) ? value[key] : MISSING;
}

function walk(root: unknown, path: ConsolePathSegment[]): unknown {
  let value = root;
  for (const key of path) {
    try {
      value = step(value, key);
    } catch {
      return MISSING;
    }
    if (value === MISSING) return MISSING;
  }
  return value;
}

export function createConsoleRefs({ win, getController, resolveRoot, pageLog, nearest, findByViewModel, findController, getInstanceId, postInspect, capacity = 5 }: ConsoleRefsDeps) {
  let ids: string[] = [];
  const owned: boolean[] = [];

  for (let n = 0; n < capacity; n++) {
    const name = `$au${n}`;
    const existing = Object.getOwnPropertyDescriptor(win, name);
    owned[n] = isOurs(existing);
    if (!owned[n]) continue;
    const get = () => getController(ids[n])?.viewModel;
    Object.defineProperty(get, OWN_GETTER, { value: true });
    Object.defineProperty(win, name, { get, configurable: true, enumerable: false });
  }

  const controllerOf = (target: any): { controller: any; id: string } | string => {
    if (typeof target?.nodeType === 'number') return nearest(target) ?? NOT_INSIDE;
    if (!target || typeof target !== 'object') return WRONG_TARGET;
    const controller = target.$controller ?? findByViewModel(target) ?? ('viewModel' in target && (target.definition || target.behavior) ? target : null);
    return controller ? { controller, id: getInstanceId(controller) } : WRONG_TARGET;
  };

  const inspectAurelia = (target: unknown): string => {
    const found = controllerOf(target);
    if (typeof found === 'string') return found;
    postInspect(found.id);
    return `Selecting ${componentName(found.controller) || 'the component'} in the Aurelia panel.`;
  };
  Object.defineProperty(inspectAurelia, OWN_GETTER, { value: true });
  if (isOurs(Object.getOwnPropertyDescriptor(win, 'inspectAurelia'))) {
    Object.defineProperty(win, 'inspectAurelia', { value: inspectAurelia, configurable: true, writable: true, enumerable: false });
  }

  const slots = (): ConsoleSlots => Array.from({ length: capacity }, (_, n) => (owned[n] ? ids[n] ?? null : null));

  return {
    select(componentId: string): ConsoleSlots {
      ids = [componentId, ...ids.filter((id) => id !== componentId)].slice(0, capacity);
      return slots();
    },
    slots,
    logExpression(componentKey: string, expression: string): { ok: true } | HookCallError {
      const controller = findController(componentKey);
      const viewModel = controller?.viewModel ?? controller?.instance ?? controller?.bindingContext;
      if (!viewModel) return { error: 'Component not found: ' + componentKey };
      try {
        pageLog(expression, new Function('return (' + expression + ')').call(viewModel));
        return { ok: true };
      } catch (error) {
        return { error: isCspBlock(error) ? 'csp' : errorOf(error) };
      }
    },
    log(target: ConsoleLogTarget, path: ConsolePathSegment[], label: string): ConsoleLogResult {
      try {
        const resolved = resolveRoot(target);
        if ('error' in resolved) return resolved;
        const value = walk(resolved.root, target.kind === 'listener' ? [target.index, ...(path ?? [])] : path ?? []);
        const found = value !== MISSING;
        pageLog(String(label), found ? value : undefined);
        return { ok: true, found };
      } catch (error) {
        return { error: errorOf(error) };
      }
    },
  };
}
