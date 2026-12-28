import type { ComponentNode, PropertyWatchReport, PropertyWatchState, SetPropertyWatchResult, TreeChangedPayload, WatchStoppedPayload } from '../shared/types';
import { isHookCallError } from '../shared/types';
import { matchPath, RESTORE_MS, selectionPath, type PathStep } from '../shared/selection-path';

type Frame = string | null;
type Property = string | string[];
/** document tells one page load from the next; no apps: the page failed to read its tree */
export interface FrameTree { document: number; apps?: ComponentNode[] }

interface KeptWatch {
  frame: Frame;
  /** A component, or service#<container>#<name>; null while it is looked for on the reloaded page */
  id: string | null;
  target: Target;
  document: number;
  /** To the component, or to the one that owns the container of the service. Empty for a root container, and while no tree could be read since the watch was set */
  steps: PathStep[];
  path: Property;
  state: PropertyWatchState;
}

export interface WatchKeeperOptions {
  /** null: the frame answers but has no hook yet; undefined: no answer from the frame */
  readTree: (frame: Frame) => Promise<FrameTree | null | undefined>;
  setWatch: (frame: Frame, id: string, path: Property, state: PropertyWatchState) => Promise<SetPropertyWatchResult | null | undefined>;
  installIn: (frame: string) => void;
  onRestored: (frame: Frame, id: string) => void;
  /** Of the top document; null when it does not answer yet */
  readOrigin: () => Promise<string | null>;
}

export const RETRY_MS = 100;
const MAX_RETRY_MS = 1000;
export const REFRESH_MS = 1000;

const sameFrame = (a: Frame, b: Frame) => a?.split('#')[0] === b?.split('#')[0];
const keyOf = (path: Property) => JSON.stringify([path].flat());

/** What stays the same on the next document; component: the id that does not, null for a service in a root container */
interface Target { component: string | null; container?: string; service?: string }

function targetOf(id: string): Target {
  const [kind, container, ...name] = id.split('#');
  if (kind !== 'service') return { component: id };
  const service = name.join('#');
  return container.startsWith('root:') ? { component: null, container, service } : { component: container, service };
}
const idOn = ({ container, service }: Target, component: string | undefined) => (service === undefined ? component! : `service#${container ?? component}#${service}`);
const sameTarget = (a: Target, b: Target) => a.container === b.container && a.service === b.service;
const pathTo = (apps: ComponentNode[], { component }: Target): PathStep[] | null => (component === null ? [] : selectionPath(apps, component));

/** Log and Pause watches of the open DevTools, set again by name path on the next document; memory only, so they end with DevTools */
export function createWatchKeeper({ readTree, setWatch, installIn, onRestored, readOrigin }: WatchKeeperOptions) {
  let watches: KeptWatch[] = [];
  let load = 0;
  let origin: string | null = null;
  let deadline: ReturnType<typeof setTimeout> | undefined;
  let refreshTimer: ReturnType<typeof setTimeout> | undefined;

  const drop = (gone: (watch: KeptWatch) => boolean) => {
    watches = watches.filter((watch) => !gone(watch));
  };

  const refreshSoon = () => {
    refreshTimer ??= setTimeout(() => void refresh(), REFRESH_MS);
  };

  async function report({ frameURL: frame, componentId, path, state }: Pick<PropertyWatchReport, 'frameURL' | 'componentId' | 'path' | 'state'>): Promise<void> {
    const current = load;
    const [tree, from] = await Promise.all([readTree(frame), readOrigin()]);
    if (current !== load) return;
    origin = from;
    const known = watches.find((w) => w.frame === frame && w.id === componentId)?.steps ?? [];
    const target = targetOf(componentId);
    const steps = tree && (tree.apps ? pathTo(tree.apps, target) : known);
    const at = JSON.stringify(steps);
    drop((w) => w.frame === frame && keyOf(w.path) === keyOf(path) && (w.id === componentId || (!w.id && sameTarget(w.target, target) && JSON.stringify(w.steps) === at)));
    if (!tree || !steps || !(state.log || state.break)) return;
    watches.push({ frame, id: componentId, target, document: tree.document, steps, path, state });
    if (!tree.apps) refreshSoon();
  }

  /** The names and positions on the way to a component change with the page, and it can go while nothing is streamed */
  async function refresh(): Promise<void> {
    clearTimeout(refreshTimer);
    refreshTimer = undefined;
    const current = load;
    for (const frame of new Set(watches.filter((w) => w.id).map((w) => w.frame))) {
      const tree = await readTree(frame);
      if (current !== load) return;
      if (!tree) continue;
      // A new top document is a reload on its way; an iframe that loaded alone has lost its watches
      if (frame) drop((w) => w.frame === frame && !!w.id && w.document !== tree.document);
      if (!tree.apps) continue;
      for (const watch of watches.filter((w) => w.frame === frame && w.id && w.document === tree.document)) {
        const steps = pathTo(tree.apps, watch.target);
        if (steps) watch.steps = steps;
        else drop((w) => w === watch);
      }
    }
  }

  function treeChanged(frame: Frame, removed: TreeChangedPayload['removed']): void {
    drop((w) => sameFrame(w.frame, frame) && !!w.id && removed.includes(w.target.component!));
    if (watches.some((w) => sameFrame(w.frame, frame) && w.id)) refreshSoon();
  }

  function stopped(frame: Frame, { componentId, path }: WatchStoppedPayload): void {
    drop((w) => sameFrame(w.frame, frame) && w.id === componentId && keyOf(w.path) === keyOf(path));
  }

  function reloaded(): void {
    const current = ++load;
    clearTimeout(deadline);
    clearTimeout(refreshTimer);
    refreshTimer = undefined;
    if (!watches.length) return;
    watches.forEach((watch) => (watch.id = null));
    deadline = setTimeout(() => drop((w) => !w.id), RESTORE_MS);
    void compareOrigin(current);
  }

  async function compareOrigin(current: number): Promise<void> {
    const next = await readOrigin();
    if (current !== load || !watches.length) return;
    if (next === null) return void setTimeout(() => current === load && void compareOrigin(current), RETRY_MS);
    // 'null' is the origin of every sandboxed page and error page
    if (next !== origin || next === 'null') watches = [];
    new Set(watches.map((w) => w.frame)).forEach((frame) => void look(frame, current));
  }

  async function look(frame: Frame, current: number, installed = false, wait = RETRY_MS): Promise<void> {
    const waiting = () => watches.filter((w) => w.frame === frame && !w.id);
    if (!waiting().length) return;
    const tree = await readTree(frame);
    if (current !== load) return;
    if (tree === null && frame && !installed) {
      installed = true;
      installIn(frame);
    }
    for (const watch of tree?.apps ? waiting() : []) {
      if (!watches.includes(watch)) continue;
      const found = matchPath(tree!.apps!, watch.steps);
      if (!watch.target.container && found?.depth !== watch.steps.length) continue;
      const id = idOn(watch.target, found?.id);
      const result = await setWatch(frame, id, watch.path, watch.state);
      if (current !== load) return;
      // Not observed yet: observers appear while the bindings bind. A service may not be created yet, and is never created for this
      if (!result || isHookCallError(result)) continue;
      watch.id = id;
      watch.target = targetOf(id);
      watch.document = tree!.document;
      // The answer came after the deadline: the watch is on, so it is kept
      if (!watches.some((w) => w.frame === frame && w.id === id && keyOf(w.path) === keyOf(watch.path))) watches.push(watch);
      onRestored(frame, id);
    }
    if (waiting().length) setTimeout(() => current === load && void look(frame, current, installed, Math.min(2 * wait, MAX_RETRY_MS)), wait);
  }

  return { report, refresh, treeChanged, stopped, reloaded };
}
