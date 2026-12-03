import type { Property, PropertyWatchState, SetPropertyWatchResult } from '../shared/types';
import type { PageLog } from './page-console';

export interface PropertyWatchOptions {
  getController: (instanceId: string) => any;
  isSelfWrite: () => boolean;
  pageLog: PageLog;
  pause?: () => void;
}

interface WatchEntry extends PropertyWatchState {
  observer: any;
  subscriber: { handleChange(newValue: unknown, oldValue: unknown): void };
}

const BREAK_HINT = '(paused by Aurelia DevTools, step out (Shift+F11) to see the write)';
const V1_REASON = 'Not available for Aurelia 1';

const debuggerPause = () => {
  // eslint-disable-next-line no-debugger
  debugger;
};

const observerOf = (controller: any, prop: string) => {
  const observer = controller?.viewModel?.$observers?.[prop];
  return typeof observer?.subscribe === 'function' ? observer : null;
};

export function createPropertyWatch({ getController, isSelfWrite, pageLog, pause = debuggerPause }: PropertyWatchOptions) {
  const components = new Map<string, Map<string, WatchEntry>>();

  function release(instanceId: string, prop: string) {
    const entries = components.get(instanceId);
    const entry = entries?.get(prop);
    if (!entries || !entry) return;
    entries.delete(prop);
    if (!entries.size) components.delete(instanceId);
    try {
      entry.observer.unsubscribe(entry.subscriber);
    } catch {
      // the observer may already be disposed with its component
    }
  }

  function subscribe(instanceId: string, prop: string, controller: any, observer: any): WatchEntry {
    const entry: WatchEntry = {
      log: false,
      break: false,
      observer,
      subscriber: {
        handleChange: (newValue, oldValue) => {
          if (controller.isActive === false) return release(instanceId, prop);
          const label = `${controller.definition.name}.${prop}:`;
          if (entry.break && !isSelfWrite()) {
            pageLog(label, oldValue, '→', newValue, BREAK_HINT);
            pause();
          } else if (entry.log || entry.break) {
            pageLog(label, oldValue, '→', newValue);
          }
        },
      },
    };
    observer.subscribe(entry.subscriber);
    if (!components.has(instanceId)) components.set(instanceId, new Map());
    components.get(instanceId)!.set(prop, entry);
    return entry;
  }

  function setPropertyWatch(instanceId: string, prop: string, state: PropertyWatchState): SetPropertyWatchResult {
    try {
      const controller = getController(instanceId);
      if (!controller?.viewModel) return { error: 'Component is detached' };
      if (!controller.definition) return { error: V1_REASON };
      const next = { log: !!state?.log, break: !!state?.break };
      if (!next.log && !next.break) {
        release(instanceId, prop);
        return next;
      }
      const observer = observerOf(controller, prop);
      if (!observer) return { error: `${prop} is not observed yet` };
      const entry = components.get(instanceId)?.get(prop) ?? subscribe(instanceId, prop, controller, observer);
      entry.log = next.log;
      entry.break = next.break;
      return next;
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
  }

  function getWatchState(instanceId: string, prop: string): PropertyWatchState | null {
    const entry = components.get(instanceId)?.get(prop);
    return entry ? { log: entry.log, break: entry.break } : null;
  }

  function dropComponent(instanceId: string) {
    for (const prop of [...(components.get(instanceId)?.keys() ?? [])]) release(instanceId, prop);
  }

  function annotate(instanceId: string, controller: any, rows: Property[] | undefined) {
    const viewModel = controller?.viewModel;
    if (!viewModel || !rows) return;
    for (const row of rows) {
      if (!(row.name in viewModel)) continue;
      row.watch = getWatchState(instanceId, row.name);
      if (!controller.definition) {
        row.watchable = false;
        row.watchReason = V1_REASON;
      } else if (observerOf(controller, row.name)) {
        row.watchable = true;
      } else {
        row.watchable = false;
        row.watchReason = `${row.name} is not observed yet. Watch works once a binding reads it or it is @observable.`;
      }
    }
  }

  return { setPropertyWatch, getWatchState, dropComponent, annotate };
}
