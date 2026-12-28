import { moreThan } from './answer';
import type { AgentToolDeps, AreaAnswer } from '../hook/agent-tools';
import { HIDDEN } from '../shared/hide-secrets';
import type { StoreActionRecord, StoreSnapshot } from '../shared/types';
import { cut, fromOf, hides, MAX_SHORT, MAX_TEXT, type Hide } from './cut';

const MAX_ACTIONS = 50;
const MAX_CHANGES = 50;

/** A value whose JSON ends with "…" where it was cut */
function short(value: unknown, hide: Hide, max: number) {
  const { value: shown, truncated } = cut(value, hide, max);
  return truncated ? `${shown}…` : shown;
}

/** What one action changed, as Changes in the Store tab lists it */
function changesOf(deps: AgentToolDeps, { store, index, prev, tooLarge }: StoreActionRecord, hide: Hide) {
  if (prev === undefined) return { note: 'Recording began with this state, so there is none before it to compare.' };
  if (tooLarge) return { note: 'The state is too large to compare.' };
  const [from, to] = [prev, index].map((at) => deps.parts.storeRoot(store, at));
  if (from.error || to.error) return { note: 'The state before or after this action is no longer kept, so its changes are not known.' };
  const { changes, total } = deps.parts.diffStates(from.root, to.root, MAX_CHANGES);
  return {
    changed: changes.map(({ path, before, after }) => {
      const hidden = path.split(/[.[\]]/).some((key) => hides(key, hide));
      const shown = (value: unknown) => (hidden && value !== undefined ? HIDDEN : short(value, hide, MAX_SHORT));
      return { path: path || '(whole state)', before: shown(before), after: shown(after) };
    }),
    more: total - changes.length || undefined,
  };
}

/** The current state once and the last actions without theirs; with store#index, what that action changed */
export const store: AreaAnswer = (deps, id, hide) => {
  const [, name, index] = /^(.*)#(\d+)$/s.exec(id ?? '') ?? [];
  const snapshot = deps.hooks.getStoreSnapshot((index ? name : id) || undefined);
  if (snapshot.error) return snapshot;
  const { store, stores, state, actions, paused } = snapshot as StoreSnapshot;
  if (index) {
    const record = actions.find((action) => action.index === Number(index));
    if (!record) return { error: `No action ${index} in this store. Read the area store for the indexes.` };
    return { store, index: record.index, action: short(record.action, hide, MAX_TEXT), changes: record.changes, ...changesOf(deps, record, hide), from: fromOf(deps, record), cause: record.cause };
  }
  const { value, ...rest } = cut(state, hide, MAX_TEXT);
  return {
    store,
    stores: stores.map((info) => info.name),
    state: value,
    ...rest,
    actions: actions.slice(-MAX_ACTIONS).map(({ index, action, changes, cause }) => ({ index, action: short(action, hide, MAX_SHORT), changes, cause })),
    more: moreThan(MAX_ACTIONS, actions),
    note: paused && 'Actions are not recorded now. Start aurelia_timeline, unless the user paused the log in the Store tab.',
  };
};
