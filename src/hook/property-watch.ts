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

interface WatchEntry extends PropertyWatchState {
  unsubscribe: () => void;
}

type WatchRow = Pick<Property, 'name' | 'watchable' | 'watchReason' | 'watch' | 'observe'>;

const BREAK_HINT = '(paused by Aurelia DevTools, step out (Shift+F11) to see the write)';
const SEP = '\u0000';
// a path has no empty first step, so this never meets the key of a user's watch
const agentKey = (path: string[]) => ['', ...path].join(SEP);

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
  const components = new Map<string, Map<string, WatchEntry>>();
  const byHolder = new WeakMap<object, Map<string, WatchEntry>>();
  let followed: { instanceId: string; key: string } | null = null;

  function release(instanceId: string, key: string) {
    const entries = components.get(instanceId);
    const entry = entries?.get(key);
    if (!entries || !entry) return;
    entries.delete(key);
    if (!entries.size) components.delete(instanceId);
    try {
      entry.unsubscribe();
    } catch {
      // the observer may already be disposed with its component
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

  function subscribe(instanceId: string, path: string[], controller: any, holders: object[], observer: any, agent?: OnAgentChange): WatchEntry {
    const key = agent ? agentKey(path) : path.join(SEP);
    const label = path.join('.');
    const holder = holders.at(-1)!;
    const last = path.at(-1)!;
    const entry: WatchEntry = { log: false, break: false, unsubscribe: () => undefined };
    const releases = [
      listen(controller, observer, (newValue, oldValue) => {
        if (controller.isActive === false) return release(instanceId, key);
        if (agent) return agent(controller, label, oldValue, newValue, observer);
        const place = writer?.(controller, label);
        onChange?.(controller, label, oldValue, newValue, place?.site);
        const pauses = entry.break && !isSelfWrite();
        pageLog(`${componentName(controller)}.${label}:`, oldValue, '→', newValue, ...(place?.bound ? ['through a binding'] : []), ...(place ? [placeOf(place)] : []), ...(pauses ? [BREAK_HINT] : []));
        if (pauses) pause();
      }),
    ];
    path.slice(0, -1).forEach((segment, i) => {
      const parent = subscribable(observersOn(controller, holders[i])?.[segment]);
      if (!parent) return;
      releases.push(
        listen(controller, parent, (newValue) => {
          if (newValue === holders[i + 1]) return;
          release(instanceId, key);
          // the new object is what an agent asks for; for the user the watch only stops
          if (agent) agent(controller, path.slice(0, i + 1).join('.'), holders[i + 1], newValue, parent);
          else onStop?.(instanceId, path, segment);
        }),
      );
    });
    entry.unsubscribe = () => {
      if (byHolder.get(holder)?.get(last) === entry) byHolder.get(holder)!.delete(last);
      releases.forEach((stop) => stop());
    };
    if (!components.has(instanceId)) components.set(instanceId, new Map());
    components.get(instanceId)!.set(key, entry);
    if (path.length > 1 && !agent) {
      if (!byHolder.has(holder)) byHolder.set(holder, new Map());
      byHolder.get(holder)!.set(last, entry);
    }
    return entry;
  }

  function setPropertyWatch(instanceId: string, prop: string | string[], state: PropertyWatchState): SetPropertyWatchResult {
    try {
      const path = isString(prop) ? [prop] : prop;
      const controller = getController(instanceId);
      if (!controller?.viewModel) return DETACHED;
      const next = { log: !!state?.log, break: !!state?.break };
      const key = path.join(SEP);
      if (!next.log && !next.break) {
        release(instanceId, key);
        return next;
      }
      const holders = resolve(controller, path);
      const observer = holders && subscribable(observersOn(controller, holders.at(-1))?.[path.at(-1)!]);
      if (!observer) return { error: `${path.join('.')} is not observed yet` };
      const entry = components.get(instanceId)?.get(key) ?? subscribe(instanceId, path, controller, holders, observer);
      entry.log = next.log;
      entry.break = next.break;
      return next;
    } catch (error) {
      return errorOf(error);
    }
  }

  /** An agent's own watch, one at a time and apart from the user's: no Console, no mark on the row */
  function follow(instanceId: string, path: string[], agent: OnAgentChange): HookCallError | undefined {
    unfollow();
    const controller = getController(instanceId);
    const holders = controller?.viewModel && resolve(controller, path);
    const observer = holders && subscribable(observersOn(controller, holders.at(-1))?.[path.at(-1)!]);
    if (!observer) return { error: `${path.join('.')} is not observed, so its changes cannot be watched. Read the area reactivity.` };
    subscribe(instanceId, path, controller, holders, observer, agent);
    followed = { instanceId, key: agentKey(path) };
  }

  function unfollow() {
    if (followed) release(followed.instanceId, followed.key);
    followed = null;
  }

  const following = () => !!followed && !!components.get(followed.instanceId)?.has(followed.key) && !!getController(followed.instanceId);

  function getWatchState(instanceId: string, prop: string | string[]): PropertyWatchState | null {
    const entry = components.get(instanceId)?.get(isString(prop) ? prop : prop.join(SEP));
    return entry ? { log: entry.log, break: entry.break } : null;
  }

  function dropComponent(instanceId: string) {
    for (const key of [...(components.get(instanceId)?.keys() ?? [])]) release(instanceId, key);
  }

  function mark(row: WatchRow, observed: boolean, watch: PropertyWatchState | null) {
    row.watch = watch;
    row.watchable = observed;
    if (!observed) row.watchReason = notObserved(row.name);
  }

  /** Depth-0 rows and Computed getters of one component */
  function annotate(instanceId: string, controller: any, rows: WatchRow[] | undefined) {
    const viewModel = controller?.viewModel;
    if (!viewModel || !rows) return;
    const observers = observersOn(controller, viewModel);
    const state = fieldState(controller, viewModel);
    for (const row of rows) {
      if (!(row.name in viewModel)) continue;
      const observer = observers?.[row.name];
      mark(row, !!subscribable(observer), getWatchState(instanceId, row.name));
      if (!/^[$_]/.test(row.name)) row.observe = state(row.name, observer);
    }
  }

  /** The children of an expanded plain object, by the observers stored on that object */
  function annotateNested(holder: unknown, rows: WatchRow[] | undefined) {
    if (!isPlainHolder(holder) || !rows) return;
    const observers = holder.$observers ?? holder.__observers__;
    const watches = byHolder.get(holder);
    for (const row of rows) {
      if (!(row.name in holder)) continue;
      const entry = watches?.get(row.name);
      mark(row, !!subscribable(observers?.[row.name]), entry ? { log: entry.log, break: entry.break } : null);
    }
  }

  return { setPropertyWatch, follow, unfollow, following, getWatchState, dropComponent, clearAll: () => [...components.keys()].forEach(dropComponent), annotate, annotateNested };
}
