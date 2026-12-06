import type { HookCallError, MemoryCounts, PageListeners, PageMemory } from '../shared/types';
import type { AppRecord } from './apps';
import { registeredInstance } from './di';
import { isOwnListener } from './listen';
import { viewsOf } from './tree';

export interface MemoryDeps {
  records: () => AppRecord[];
  win: any;
  /** Present when the pre-hook ran: its document capture listener is the first one of each of its event types */
  preHookTypes?: string[];
}

type Listeners = { window?: PageListeners; document?: PageListeners };

const sizeOf = (list: any): number => list?.size ?? list?.length ?? 0;

function countTree(roots: any[]) {
  let components = 0;
  let views = 0;
  let bindings = 0;
  const seen = new Set<any>();
  const visit = (controller: any) => {
    if (!controller || seen.has(controller) || controller.isActive === false) return;
    seen.add(controller);
    if (controller.vmKind === 'customElement') components++;
    else if (controller.vmKind === 'synthetic') views++;
    bindings += controller.bindings?.length ?? 0;
    for (const child of [...(controller.children ?? []), ...viewsOf(controller)]) visit(child);
  };
  roots.forEach(visit);
  return { components, views, bindings };
}

function countSubscribers(containers: any[]) {
  const aggregators = new Set(containers.map((c) => registeredInstance(c, 'IEventAggregator')).filter(Boolean) as any[]);
  const signalers = new Set(containers.map((c) => registeredInstance(c, 'ISignaler')).filter(Boolean) as any[]);
  let messageSubscribers = 0;
  for (const ea of aggregators) {
    for (const list of Object.values(ea.eventLookup ?? {})) messageSubscribers += sizeOf(list);
    messageSubscribers += sizeOf(ea.messageHandlers);
  }
  let signalSubscribers = 0;
  for (const signaler of signalers) for (const set of Object.values(signaler.signals ?? {})) signalSubscribers += sizeOf(set);
  return { messageSubscribers, signalSubscribers };
}

function countNodes(root: Element | ShadowRoot): number {
  let count = 0;
  for (const el of root.querySelectorAll('*')) {
    count++;
    if (el.shadowRoot) count += countNodes(el.shadowRoot);
  }
  return count;
}

function countListeners(listeners: PageListeners | undefined, skipFirstCapture: string[]): number {
  let count = 0;
  for (const [type, entries] of Object.entries(listeners ?? {})) {
    let skip = skipFirstCapture.includes(type);
    for (const entry of entries) {
      if (skip && entry.useCapture) {
        skip = false;
        continue;
      }
      if (!isOwnListener(entry.listener)) count++;
    }
  }
  return count;
}

export function createMemory(deps: MemoryDeps) {
  let page: PageMemory | null = null;
  const isolated = () => deps.win.crossOriginIsolated === true;

  // performance.memory is rounded and stale; only Chrome's measured page memory is reported
  function measurePageMemory(): PageMemory {
    if (!isolated()) return { state: 'not-isolated' };
    if (page?.state === 'measuring') return page;
    const measuring: PageMemory = (page = { state: 'measuring' });
    Promise.resolve()
      .then(() => deps.win.performance.measureUserAgentSpecificMemory())
      .then(
        (result: { bytes: number }) => {
          if (page === measuring) page = { state: 'measured', bytes: result.bytes };
        },
        (error: unknown) => {
          if (page === measuring) page = { state: 'failed', error: error instanceof Error ? error.message : String(error) };
        }
      );
    return page;
  }

  function getMemoryCounts(listeners?: Listeners): MemoryCounts | HookCallError {
    try {
      const records = deps.records();
      const v2 = records.filter((record) => record.version === 2);
      const tree = v2.length ? countTree(v2.map((record) => record.aurelia?.root?.controller)) : null;
      const subscribers = v2.length ? countSubscribers(v2.map((record) => record.container).filter(Boolean)) : null;
      const hosts = [...new Set(records.map((record) => record.host).filter(Boolean) as Element[])];
      const outer = hosts.filter((host) => !hosts.some((other) => other !== host && other.contains(host)));
      const domNodes = outer.reduce((sum, host) => sum + countNodes(host), 0);
      return {
        takenAt: Date.now(),
        components: tree?.components ?? null,
        views: tree?.views ?? null,
        bindings: tree?.bindings ?? null,
        messageSubscribers: subscribers?.messageSubscribers ?? null,
        signalSubscribers: subscribers?.signalSubscribers ?? null,
        domNodes,
        listeners: listeners ? countListeners(listeners.window, []) + countListeners(listeners.document, deps.preHookTypes ?? []) : null,
        pageMemory: isolated() ? (page ?? measurePageMemory()) : { state: 'not-isolated' },
      };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
  }

  return { measurePageMemory, getMemoryCounts };
}
