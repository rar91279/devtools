import type { Property, PropertyWatchState, SetPropertyWatchResult } from '../shared/types';
import type { PageLog } from './page-console';
import { componentName, listen, observersOf } from './v1';

export interface PropertyWatchOptions {
  getController: (instanceId: string) => any;
  isSelfWrite: () => boolean;
  pageLog: PageLog;
  pause?: () => void;
  onChange?: (controller: any, prop: string, oldValue: unknown, newValue: unknown) => void;
}

interface WatchEntry extends PropertyWatchState {
  unsubscribe: () => void;
}

const BREAK_HINT = '(paused by Aurelia DevTools, step out (Shift+F11) to see the write)';

const debuggerPause = () => {
  // eslint-disable-next-line no-debugger
  debugger;
};

const observerOf = (controller: any, prop: string) => {
  const observer = observersOf(controller)?.[prop];
  return typeof observer?.subscribe === 'function' ? observer : null;
};

export function createPropertyWatch({ getController, isSelfWrite, pageLog, pause = debuggerPause, onChange }: PropertyWatchOptions) {
  const components = new Map<string, Map<string, WatchEntry>>();

  function release(instanceId: string, prop: string) {
    const entries = components.get(instanceId);
    const entry = entries?.get(prop);
    if (!entries || !entry) return;
    entries.delete(prop);
    if (!entries.size) components.delete(instanceId);
    try {
      entry.unsubscribe();
    } catch {
      // the observer may already be disposed with its component
    }
  }

  function subscribe(instanceId: string, prop: string, controller: any, observer: any): WatchEntry {
    const entry: WatchEntry = { log: false, break: false, unsubscribe: () => undefined };
    entry.unsubscribe = listen(controller, observer, (newValue, oldValue) => {
      if (controller.isActive === false) return release(instanceId, prop);
      if (entry.log || entry.break) onChange?.(controller, prop, oldValue, newValue);
      const label = `${componentName(controller)}.${prop}:`;
      if (entry.break && !isSelfWrite()) {
        pageLog(label, oldValue, '→', newValue, BREAK_HINT);
        pause();
      } else if (entry.log || entry.break) {
        pageLog(label, oldValue, '→', newValue);
      }
    });
    if (!components.has(instanceId)) components.set(instanceId, new Map());
    components.get(instanceId)!.set(prop, entry);
    return entry;
  }

  function setPropertyWatch(instanceId: string, prop: string, state: PropertyWatchState): SetPropertyWatchResult {
    try {
      const controller = getController(instanceId);
      if (!controller?.viewModel) return { error: 'Component is detached' };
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
      if (observerOf(controller, row.name)) {
        row.watchable = true;
      } else {
        row.watchable = false;
        row.watchReason = `${row.name} is not observed yet. Watch works once a binding reads it or it is @observable.`;
      }
    }
  }

  return { setPropertyWatch, getWatchState, dropComponent, annotate };
}
