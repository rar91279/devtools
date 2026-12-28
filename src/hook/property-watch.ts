import type { StackFrame } from '../shared/stack';
import type { HookCallError, Property, PropertyWatchState, SetPropertyWatchResult, SourceSite } from '../shared/types';
import type { PageLog } from './page-console';
import { componentName, fieldState, listen, observersOn } from './v1';
import { DETACHED, errorOf } from './error-text';
import { isArray, isFunction, isString } from './natives';

export interface PropertyWatchOptions {
  getController: (instanceId: string) => any;
  isSelfWrite: () => boolean;
  pageLog: PageLog;
  pause?: () => void;
  /** The app frame that writes the property now, when it can be known; bound: through a binding */
  writer?: (controller: any, prop: string) => (StackFrame & { bound?: true }) | undefined;
  onChange?: (controller: any, prop: string, oldValue: unknown, newValue: unknown, site?: SourceSite | null) => void;
  /** A parent on a nested path was replaced, so its watch stopped */
  onStop?: (instanceId: string, path: string[], segment: string) => void;
}

type OnAgentChange = (controller: any, prop: string, oldValue: unknown, newValue: unknown, observer: any) => void;

interface Watch extends PropertyWatchState {
  /** The component or service whose row switched it on */
  id: string;
  path: string[];
  holder: object;
  agent?: OnAgentChange;
  stops: Array<() => void>;
}

type WatchRow = Pick<Property, 'name' | 'watchable' | 'watchReason' | 'watch' | 'observe'>;

const BREAK_HINT = '(paused by Aurelia DevTools, step out (Shift+F11) to see the write)';
const samePath = (a: string[], b: string[]) => a.join('\0') === b.join('\0');

const debuggerPause = () => {
  // eslint-disable-next-line no-debugger
  debugger;
};

// DevTools takes the frames of an Error through source maps, but not a URL in a text. The blank name keeps the word "Error" out of the line.
const placeOf = ({ raw }: StackFrame) => Object.assign(new Error(), { name: ' ', stack: `\n    ${raw}` });

const subscribable = (observer: any) => (isFunction(observer?.subscribe) ? observer : null);

const notObserved = (name: string) => `${name} is not observed yet. Watch works once a binding reads it or it is @observable.`;

const isPlainHolder = (value: unknown): value is Record<string, any> =>
  !!value && typeof value === 'object' && !isArray(value) && !(value instanceof Map) && !(value instanceof Set);

export function createPropertyWatch({ getController, isSelfWrite, pageLog, pause = debuggerPause, writer, onChange, onStop }: PropertyWatchOptions) {
  const watches = new Set<Watch>();
  // One watch per value, whichever row of a component or service shows it
  const byHolder = new WeakMap<object, Map<string, Watch>>();
  let followed: Watch | undefined;

  const watchOn = (holder: any, key: string) => byHolder.get(holder)?.get(key);
  const stateOf = (watch?: Watch): PropertyWatchState | null => (watch ? { log: watch.log, break: watch.break } : null);

  function release(watch: Watch) {
    if (!watches.delete(watch)) return;
    if (!watch.agent) byHolder.get(watch.holder)?.delete(watch.path.at(-1)!);
    for (const stop of watch.stops) {
      try {
        stop();
      } catch {
        // the observer may already be disposed with its component
      }
    }
  }

  /** The objects along the path, from the view-model to the holder of the last key; null when a step is not an object */
  function resolve(controller: any, path: string[]): object[] | null {
    const holders: object[] = [controller.viewModel];
    for (const key of path.slice(0, -1)) {
      const next = (holders.at(-1) as any)[key];
      if (!isPlainHolder(next)) return null;
      holders.push(next);
    }
    return holders;
  }

  function subscribe(id: string, path: string[], controller: any, holders: object[], observer: any, agent?: OnAgentChange): Watch {
    const label = path.join('.');
    const holder = holders.at(-1)!;
    const watch: Watch = { id, path, holder, agent, log: false, break: false, stops: [] };
    watches.add(watch);
    if (!agent) {
      if (!byHolder.has(holder)) byHolder.set(holder, new Map());
      byHolder.get(holder)!.set(path.at(-1)!, watch);
    }
    watch.stops.push(
      listen(controller, observer, (newValue, oldValue) => {
        if (controller.isActive === false) return release(watch);
        if (agent) return agent(controller, label, oldValue, newValue, observer);
        const place = writer?.(controller, label);
        onChange?.(controller, label, oldValue, newValue, place?.site);
        const pauses = watch.break && !isSelfWrite();
        pageLog(`${componentName(controller)}.${label}:`, oldValue, '→', newValue, ...(place?.bound ? ['through a binding'] : []), ...(place ? [placeOf(place)] : []), ...(pauses ? [BREAK_HINT] : []));
        if (pauses) pause();
      }),
    );
    path.slice(0, -1).forEach((segment, i) => {
      const parent = subscribable(observersOn(controller, holders[i])?.[segment]);
      if (!parent) return;
      watch.stops.push(
        listen(controller, parent, (newValue) => {
          if (newValue === holders[i + 1]) return;
          release(watch);
          // the new object is what an agent asks for; for the user the watch only stops
          if (agent) agent(controller, path.slice(0, i + 1).join('.'), holders[i + 1], newValue, parent);
          else onStop?.(id, path, segment);
        }),
      );
    });
    return watch;
  }

  const observerAt = (controller: any, holders: object[] | null, path: string[]) => holders && subscribable(observersOn(controller, holders.at(-1))?.[path.at(-1)!]);

  function setPropertyWatch(id: string, prop: string | string[], state: PropertyWatchState): SetPropertyWatchResult {
    try {
      const path = isString(prop) ? [prop] : prop;
      const controller = getController(id);
      if (!controller?.viewModel) return controller?.error ? controller : DETACHED;
      const next = { log: !!state?.log, break: !!state?.break };
      const holders = resolve(controller, path);
      let watch = watchOn(holders?.at(-1), path.at(-1)!);
      // the same path led to another object before, and nothing reported the replacement
      for (const old of watches) if (old !== watch && !old.agent && old.id === id && samePath(old.path, path)) release(old);
      const setBy = watch && (watch.id !== id || !samePath(watch.path, path)) ? { id: watch.id, path: watch.path } : undefined;
      if (!next.log && !next.break) {
        if (watch) release(watch);
      } else {
        if (!watch) {
          const observer = observerAt(controller, holders, path);
          if (!observer) return { error: `${path.join('.')} is not observed yet` };
          watch = subscribe(id, path, controller, holders!, observer);
        }
        Object.assign(watch, next);
      }
      return { ...next, setBy };
    } catch (error) {
      return errorOf(error);
    }
  }

  /** An agent's own watch, one at a time and apart from the user's: no Console, no mark on the row */
  function follow(id: string, path: string[], agent: OnAgentChange): HookCallError | undefined {
    unfollow();
    const controller = getController(id);
    const holders = controller?.viewModel && resolve(controller, path);
    const observer = observerAt(controller, holders, path);
    if (!observer) return { error: `${path.join('.')} is not observed, so its changes cannot be watched. Read the area reactivity.` };
    followed = subscribe(id, path, controller, holders, observer, agent);
  }

  function unfollow() {
    if (followed) release(followed);
    followed = undefined;
  }

  const following = () => !!followed && watches.has(followed) && !!getController(followed.id);

  /** Ends the watches of a component and of the services in its container */
  function dropComponent(id: string) {
    for (const watch of watches) if (watch.id.split('#', 2).includes(id)) release(watch);
  }

  function mark(row: WatchRow, holder: object, observer: unknown) {
    row.watch = stateOf(watchOn(holder, row.name));
    row.watchable = !!subscribable(observer);
    if (!row.watchable) row.watchReason = notObserved(row.name);
  }

  /** Depth-0 rows and Computed getters of one component, or the State of a service */
  function annotate(controller: any, rows: WatchRow[] | undefined) {
    const viewModel = controller?.viewModel;
    if (!isPlainHolder(viewModel) || !rows) return;
    const observers = observersOn(controller, viewModel);
    const state = fieldState(controller, viewModel);
    for (const row of rows) {
      if (!(row.name in viewModel)) continue;
      const observer = observers?.[row.name];
      mark(row, viewModel, observer);
      if (!controller.service && !/^[$_]/.test(row.name)) row.observe = state(row.name, observer);
    }
  }

  /** The children of an expanded plain object, by the observers stored on that object */
  function annotateNested(holder: unknown, rows: WatchRow[] | undefined) {
    if (!isPlainHolder(holder) || !rows) return;
    const observers = holder.$observers ?? holder.__observers__;
    for (const row of rows) if (row.name in holder) mark(row, holder, observers?.[row.name]);
  }

  return { setPropertyWatch, follow, unfollow, following, dropComponent, clearAll: () => watches.forEach(release), annotate, annotateNested };
}
