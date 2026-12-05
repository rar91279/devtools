# Design

## Context

- `lifecycleWrapper('activate')` in `src/hook/timeline.ts` wraps `Controller.prototype.activate` for custom elements; it runs the original and, when the result is a thenable, attaches `end` to it. It is a no-op unless `gate.lifecycle`, `deps.onError` or the profiler is on.
- Aurelia 2 `controller.state` is a bit field; `activating` is `1` and `activated` is `2` (the update highlighter already uses `2`).
- The tree snapshot (`tree.ts`) walks controllers from the app roots; `ComponentNode` has `componentId`, `name`, `kind`, `children`.
- `promise.bind` renders through a `promise` template controller whose view-model has `pending`, `fulfilled` and `rejected` fields pointing at the branch controllers' view-models, each with a `view` while rendered (public field names, not mangled; confirm in a spike against `aurelia-core` `resources/template-controllers/promise.ts`).
- Streaming (`syncStreaming` in the devtools page) is on while the panel or the pane is visible.

## Decisions

**D1 Tracking.** A new `gate.pending` is set by the hook's streaming switch (on with streaming, off without). The wrapper's guard becomes `gate.lifecycle || gate.pending || deps.onError || profiler?.on`. When `gate.pending` is on and `activate` returns a thenable, the wrapper does `pending.set(this, now())` before attaching handlers and `pending.delete(this)` in `end`. Only custom-element controllers are tracked (as today).

**D2 Reporting.** One timer runs only while `pending` is not empty: every 500 ms the hook emits `activations-pending { items: [{ componentId, since }] }` for entries at least 500 ms old that were not announced before, and marks them announced. When an announced entry settles, the hook emits `activation-settled { componentId, after }`. Turning `gate.pending` off clears the map and the timer.

**D3 Snapshot.** `tree.ts` adds `pendingSince` from the map when the controller is in it and at least 500 ms old, `pending: true` when `(state & 1) === 1` but the controller is not tracked (it started before tracking), and `branch` for `promise` template controllers: `'pending'` when `vm.pending?.view` is active, `'resolved'` for `fulfilled`, `'rejected'` for `rejected`, nothing when none is rendered.

  Spike result (runtime-html 2.0.0-rc.2, `resources/template-controllers/promise.ts`, `templating/controller.ts`): `PromiseTemplateController` has public `pending`, `fulfilled` and `rejected` fields holding the `pending`, `then` and `catch` view-models, each with a public `view` (`ISyntheticView | undefined`) whose `isActive` is true while rendered; `activating = 0b01` and `activated = 0b10` in the controller state. The branch is read as `resolved` before `rejected` before `pending`, because the swap activates the new branch while the old one deactivates. A branch swap adds no controller, so the tree observer also compares the rendered branches and emits an empty `tree-changed` when they change.

**D4 Tree.** `badgesOf` adds, before counts, `{ text: 'pending <s> s', word: 'activation pending for <s> seconds', className: 'pending', title: 'Activation has not finished for <s> s. A lifecycle hook (binding, attaching, loading …) is still waiting.' }` or `{ text: 'pending', word: 'activation pending', title: 'Activation has not finished.' }`; seconds have one decimal. `branch` adds `{ text: branch, word: 'promise <branch>', title: 'Promise state as shown by promise.bind' }`. The tab merges `activations-pending` and `activation-settled` into a local map, so badges change without a tree reload, and runs one 1 s interval only while that map is not empty.

**D5 Pending only.** A toggle button in the Components toolbar, after the tree search (chip position in `toolbar-consistency` D1): text "Pending only", `aria-pressed`, `aria-label` "Show only components with pending activations". On, the tree shows pending rows and their ancestors (built: the Components tab prunes its items to pending rows and their ancestors, as it already does for hidden rows; the tree view is unchanged). Empty: "No pending activations. Every component has finished activating.". Aurelia 1: disabled, title "Pending activations need Aurelia 2.".

**D6 Inspector.** Under the header, for a pending selected component: "Activation pending for <s> s." and, when a descendant is pending, "Waiting for <child>." where <child> is the deepest pending descendant (first in tree order) as a link `aria-label` "Select <child> in Components" (panel: select; pane: `openPanel(id)`). When the selected component settles: announce "<name> finished activating after <s> s". Built: the hook answers `getPendingActivation(id)` with `{ since, waitingFor? }` or `false`, pulled on selection and on activation events; "Activation pending." when the start is unknown. A pending id without a tree row reloads the tree, since a component waiting in `binding()` has not touched the DOM.

## Contracts (architecture §4)

- `ComponentNode`: `pendingSince?: number; pending?: true; branch?: 'pending' | 'resolved' | 'rejected'`.
- Events: `activations-pending` (`ActivationsPendingPayload`), `activation-settled` (`ActivationSettledPayload`).

## Aurelia 1 vs 2

Aurelia 2 only. Aurelia 1's controllers are not wrapped by this tap; the toggle is disabled with its title and no badges appear.

## Performance

One `Map.set` and one `delete` per async activation while DevTools is open; the timer exists only while something is pending; at most two events per second.

## Risks

- Ancestors are pending while a child waits: shown as such; the inspector names the deepest child.
- A never-settling activation stays pending until reload (correct; cleared on reload with the map).
- Branch field names differ in some Aurelia 2 version: no `branch` (no badge), never an error.

## Out of scope

Router waits without a component, Aurelia 1, forcing branches, Timeline rows for slow activations.
