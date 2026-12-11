import { bindablesOf } from './reactivity';
import { observersOn } from './v1';

export interface ConsoleFormatterDeps {
  win: any;
  idOf: (value: unknown) => string | undefined;
  controllerOf: (id: string | undefined) => any;
}

type JsonML = any[];

const MARKER = '__auDevtoolsFormatter';
const MAX_ROWS = 100;
const MUTED = 'opacity: 0.7';

const errorOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

const row = (key: string, value: unknown): JsonML => ['div', {}, `${key}: `, ['object', { object: value }]];

export function createConsoleFormatter({ win, idOf, controllerOf }: ConsoleFormatterDeps) {
  // One WeakMap lookup, so an object that is not a listed view-model is never read
  const controllerFor = (value: unknown): any => {
    const id = idOf(value);
    return id ? controllerOf(id) : null;
  };

  const header = (value: unknown): JsonML | null => {
    const controller = controllerFor(value);
    if (!controller) return null;
    const v1 = !controller.definition && controller.behavior;
    const className = (v1 ? controller.behavior.target : controller.definition.Type)?.name || 'Component';
    const tag = v1 ? controller.behavior.elementName ?? controller.behavior.attributeName : controller.definition.name;
    return ['span', {}, `${className} `, ['span', { style: MUTED }, `<${tag}>`]];
  };

  const valueOf = (obj: any, key: string, read: boolean): unknown => {
    if (!read) return '(getter)';
    try {
      return obj[key];
    } catch (error) {
      return `(error: ${errorOf(error)})`;
    }
  };

  const body = (value: unknown): JsonML | null => {
    const controller = controllerFor(value);
    if (!controller) return null;
    const obj = value as Record<string, unknown>;
    const observers = observersOn(controller, obj);
    const bindables = bindablesOf(controller);
    const listed = new Set(bindables);
    const fields = Object.keys(obj).filter((key) => !listed.has(key) && !key.startsWith('$') && key !== '__observers__');
    const keys = [...bindables, ...fields];
    const rows = keys.slice(0, MAX_ROWS).map((key) => {
      const descriptor = listed.has(key) ? undefined : Object.getOwnPropertyDescriptor(obj, key);
      const read = !descriptor || 'value' in descriptor || !!observers?.[key];
      return row(key, valueOf(obj, key, read));
    });
    if (keys.length > MAX_ROWS) rows.push(['div', { style: MUTED }, `… ${keys.length - MAX_ROWS} more`]);
    rows.push(row('$controller', controller));
    return ['div', {}, ...rows];
  };

  const safe = <T>(fn: (value: unknown) => T, fallback: T) => (value: unknown): T => {
    try {
      return fn(value);
    } catch {
      return fallback;
    }
  };

  const entry = {
    header: safe(header, null),
    hasBody: safe((value) => !!controllerFor(value), false),
    body: safe(body, null),
  };
  Object.defineProperty(entry, MARKER, { value: true });

  return {
    install(): void {
      const existing = win.devtoolsFormatters;
      if (existing === undefined) {
        Object.defineProperty(win, 'devtoolsFormatters', { value: [entry], configurable: true, writable: true, enumerable: false });
      } else if (Array.isArray(existing) && !existing.some((item: any) => item?.[MARKER])) {
        existing.push(entry);
      }
    },
  };
}
