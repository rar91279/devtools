import type { ConsoleLogResult, ConsoleLogTarget, ConsolePathSegment, ConsoleSlots, HookCallError } from '../shared/types';
import type { PageLog } from './page-console';

export interface ConsoleRefsDeps {
  win: any;
  getController: (componentId: string) => any;
  resolveRoot: (target: ConsoleLogTarget) => { root: unknown } | HookCallError;
  pageLog: PageLog;
  capacity?: number;
}

const OWN_GETTER = '__auDevtoolsConsoleRef';
const MISSING = Symbol('missing');

const errorOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

function step(value: any, key: ConsolePathSegment): unknown {
  if (value === null || value === undefined) return MISSING;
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

export function createConsoleRefs({ win, getController, resolveRoot, pageLog, capacity = 5 }: ConsoleRefsDeps) {
  let ids: string[] = [];
  const owned: boolean[] = [];

  for (let n = 0; n < capacity; n++) {
    const name = `$au${n}`;
    const existing = Object.getOwnPropertyDescriptor(win, name);
    owned[n] = !existing || !!(existing.get as any)?.[OWN_GETTER];
    if (!owned[n]) continue;
    const get = () => getController(ids[n])?.viewModel;
    Object.defineProperty(get, OWN_GETTER, { value: true });
    Object.defineProperty(win, name, { get, configurable: true, enumerable: false });
  }

  const slots = (): ConsoleSlots => Array.from({ length: capacity }, (_, n) => (owned[n] ? ids[n] ?? null : null));

  return {
    select(componentId: string): ConsoleSlots {
      ids = [componentId, ...ids.filter((id) => id !== componentId)].slice(0, capacity);
      return slots();
    },
    slots,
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
