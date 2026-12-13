import { listen } from './listen';
import type { ErrorEntry, ErrorSource } from '../shared/types';
import { siteFromStack } from './message-log';

export interface ErrorLogDeps {
  now: () => number;
  emit: (entry: ErrorEntry) => void;
  capacity?: number;
}

export type ErrorLog = ReturnType<typeof createErrorLog>;
type Component = { componentId?: string; componentName?: string };

const CODE = /\bAUR\d{4}\b/;
// Only the hosts Aurelia 2 (docs.aurelia.io) and Aurelia 1 (aurelia.io/docs) print, and only as a URL of its own
const DOCS_URL = /(?<![^\s('"<>])https:\/\/(?:docs\.aurelia\.io|aurelia\.io\/docs)(?=[/#?\s)'"<>]|$)[^\s)'"<>]*/;

function messageOf(error: any): string {
  if (typeof error?.message === 'string') return error.message;
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error) ?? String(error);
  } catch {
    return String(error);
  }
}

export function createErrorLog(deps: ErrorLogDeps) {
  const capacity = deps.capacity ?? 200;
  // The same error object can surface as a lifecycle rejection, a navigation error and an unhandled rejection
  const seen = new WeakSet<object>();
  let entries: ErrorEntry[] = [];
  let nextId = 0;

  function record(error: unknown, source: ErrorSource, component: Component = {}): ErrorEntry | null {
    try {
      if (error && typeof error === 'object') {
        if (seen.has(error)) return null;
        seen.add(error);
      }
      const message = messageOf(error);
      const stack = typeof (error as any)?.stack === 'string' ? (error as any).stack : undefined;
      const entry: ErrorEntry = { id: ++nextId, t: deps.now(), message, source };
      const code = CODE.exec(message)?.[0];
      if (code) entry.code = code;
      const docsUrl = DOCS_URL.exec(message)?.[0];
      if (docsUrl) entry.docsUrl = docsUrl;
      if (stack) entry.stack = stack;
      const site = siteFromStack(stack);
      if (site) entry.site = site;
      if (component.componentId) Object.assign(entry, { componentId: component.componentId, componentName: component.componentName ?? '' });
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
    listen(win: Pick<Window, 'addEventListener'>): void {
      listen(win, 'error', (event: any) => void record(event.error ?? event.message, 'error'), { passive: true });
      listen(win, 'unhandledrejection', (event: any) => void record(event.reason, 'promise'), { passive: true });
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
