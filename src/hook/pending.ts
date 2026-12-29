import type { ActivationSettledPayload, ActivationsPendingPayload, ComponentNode, PendingActivation } from '../shared/types';
import type { WalkedController } from './tree';
import { isCustomElement } from './natives';

type Controller = any;

export const PENDING_AFTER_MS = 500;
const ACTIVATING = 1;

export interface PendingActivationsDeps {
  getInstanceId: (controller: Controller) => string;
  walkControllers: (roots: Controller[]) => Iterable<WalkedController>;
  emit: {
    (kind: 'activations-pending', payload: ActivationsPendingPayload): void;
    (kind: 'activation-settled', payload: ActivationSettledPayload): void;
  };
  now: () => number;
  setInterval: (fn: () => void, ms: number) => unknown;
  clearInterval: (handle: any) => void;
}

export interface PendingActivations {
  readonly on: boolean;
  setOn(on: boolean): void;
  start(controller: Controller): void;
  end(controller: Controller): void;
  annotate(controller: Controller, node: ComponentNode): void;
  get(controller: Controller): PendingActivation | false;
}

// Tracks custom element activations that return a promise, only while a DevTools surface streams
export function createPendingActivations(deps: PendingActivationsDeps): PendingActivations {
  const started = new Map<Controller, { since: number; reported: boolean }>();
  let on = false;
  let timer: unknown = null;

  const stopTimer = () => {
    if (timer !== null) deps.clearInterval(timer);
    timer = null;
  };

  const tick = () => {
    const now = deps.now();
    const items: ActivationsPendingPayload['items'] = [];
    for (const [controller, entry] of started) {
      if (entry.reported || now - entry.since < PENDING_AFTER_MS) continue;
      entry.reported = true;
      items.push({ componentId: deps.getInstanceId(controller), since: entry.since });
    }
    if (items.length) deps.emit('activations-pending', { items });
  };

  // since for a tracked activation pending long enough, null for one activating before tracking began, undefined otherwise
  const sinceOf = (controller: Controller): number | null | undefined => {
    const entry = started.get(controller);
    if (entry) return deps.now() - entry.since >= PENDING_AFTER_MS ? entry.since : undefined;
    return isCustomElement(controller) && (controller.state & ACTIVATING) === ACTIVATING ? null : undefined;
  };

  return {
    get on() {
      return on;
    },
    setOn(next) {
      on = next;
      if (on) return;
      started.clear();
      stopTimer();
    },
    start(controller) {
      if (!on) return;
      started.set(controller, { since: deps.now(), reported: false });
      timer ??= deps.setInterval(tick, PENDING_AFTER_MS);
    },
    end(controller) {
      const entry = started.get(controller);
      if (!entry) return;
      started.delete(controller);
      if (entry.reported) deps.emit('activation-settled', { componentId: deps.getInstanceId(controller), after: deps.now() - entry.since });
      if (!started.size) stopTimer();
    },
    annotate(controller, node) {
      const since = sinceOf(controller);
      if (since === null) node.pending = true;
      else if (since !== undefined) node.pendingSince = since;
    },
    get(controller) {
      const since = sinceOf(controller);
      if (since === undefined) return false;
      const depth = new Map<Controller, number>([[controller, 0]]);
      let deepest: Controller = null;
      for (const { controller: c, parent } of deps.walkControllers([controller])) {
        if (c === controller) continue;
        const d = (depth.get(parent) ?? 0) + 1;
        depth.set(c, d);
        if (sinceOf(c) !== undefined && (!deepest || d > depth.get(deepest)!)) deepest = c;
      }
      const result: PendingActivation = { since };
      if (deepest) result.waitingFor = { componentId: deps.getInstanceId(deepest), name: String(deepest.definition?.name ?? '') };
      return result;
    },
  };
}
