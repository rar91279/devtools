import { listen } from './listen';
import type { ErrorEntry, ErrorSource } from '../shared/types';
import { siteFromStack } from './message-log';
import { findAureliaDocsUrl } from '../shared/docs-url';
import { assign, isObject, isString, toText } from './natives';

export interface ErrorLogDeps {
  now: () => number;
  emit: (entry: ErrorEntry) => void;
  capacity?: number;
}

type Component = { componentId?: string; componentName?: string };

const CODE = /\bAUR\d{4}\b/;

function messageOf(error: any): string {
  if (isString(error?.message)) return error.message;
  if (isString(error)) return error;
  try {
    return toText(error) ?? String(error);
  } catch {
    return String(error);
  }
}

export function createErrorLog(deps: ErrorLogDeps) {
  const capacity = deps.capacity ?? 200;
  // The same error object can surface as a lifecycle rejection, a navigation error and an unhandled rejection
  const seen = new WeakSet<object>();
  const returns = new WeakMap<object, Component>();
  let entries: ErrorEntry[] = [];
  let nextId = 0;
  let thrown: [error: unknown, component: Component] | undefined;

  function record(error: unknown, source: ErrorSource, component: Component = {}, route?: string): ErrorEntry | null {
    if (thrown && thrown[0] === error) component = thrown[1];
    thrown = undefined;
    try {
      if (isObject(error)) {
        if (seen.has(error)) return null;
        seen.add(error);
      }
      const message = messageOf(error);
      const stack = isString((error as any)?.stack) ? (error as any).stack : undefined;
      const entry: ErrorEntry = { id: ++nextId, t: deps.now(), message, source };
      const code = CODE.exec(message)?.[0];
      if (code) entry.code = code;
      const docsUrl = findAureliaDocsUrl(message);
      if (docsUrl) entry.docsUrl = docsUrl;
      if (stack) entry.stack = stack;
      const causes: string[] = [];
      for (let c = (error as any)?.cause; c != null && c !== error && causes.length < 5; c = c.cause) causes.push(messageOf(c));
      if (causes.length) entry.causes = causes;
      const site = siteFromStack(stack);
      if (site) entry.site = site;
      if (route) entry.route = route;
      if (component.componentId) assign(entry, { componentId: component.componentId, componentName: component.componentName ?? '' });
      entries.push(entry);
      if (entries.length > capacity) entries.shift();
      deps.emit(entry);
      return entry;
    } catch {
      return null;
    }
  }

  return {
    record,
    /** The component whose event handler threw, for when the window reports the error; the innermost handler comes first */
    threw(error: unknown, component: Component): void {
      if (thrown?.[0] !== error) thrown = [error, component];
    },
    /** What an event handler returned: a rejection of that promise names the component. Only noted, so the page still reports it; the innermost handler comes first */
    returned(result: unknown, component: Component): void {
      if (isObject(result) && !returns.has(result)) returns.set(result, component);
    },
    listen(win: Pick<Window, 'addEventListener'>): void {
      listen(win, 'error', (event: any) => void record(event.error ?? event.message, 'error'));
      listen(win, 'unhandledrejection', (event: any) => void record(event.reason, 'promise', returns.get(event.promise)));
    },
    list: (componentId?: string): ErrorEntry[] => (componentId ? entries.filter((e) => e.componentId === componentId) : [...entries]),
    counts(): Record<string, number> {
      const counts: Record<string, number> = {};
      for (const { componentId } of entries) if (componentId) counts[componentId] = (counts[componentId] ?? 0) + 1;
      return counts;
    },
    clear(componentId?: string): true {
      entries = componentId ? entries.filter((e) => e.componentId !== componentId) : [];
      return true;
    },
  };
}
