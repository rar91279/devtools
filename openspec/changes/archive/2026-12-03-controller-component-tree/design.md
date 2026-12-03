# Design

## Context

See proposal.md (Why). Current state that shapes the approach:
- `src/hook/install.ts` already has the `aui-N` registry (`getInstanceId`, `getControllerByInstanceId`, lines 23-58). `getControllerByInstanceId` treats `host.isConnected === false` as detached, which is wrong for containerless controllers (their host is replaced by a comment).
- `getComponentTree` (install.ts:100) scans `querySelectorAll('*')` and keys nodes by DOM path. It stays for the old sidebar paths and export/import.
- `attachPropertyWatchers` (install.ts:1512) never attaches in v2 because the observer-locator keys are not real DI keys. In `@aurelia/runtime`, `getObserverLookup` creates `obj.$observers` and `ObserverLocator.getObserver` caches every observer there (`observer-locator.ts:94-100`). Bindables are observed by the controller at hydration (`controller.ts:1411`), and every property bound in a template is observed by its binding, so `$observers` already holds the observers we need.
- Public controller API used here (survives mangling, architecture §1.4): `children`, `viewModel`, `definition` (`name`, `isTemplateController`, `containerless`), `vmKind`, `host`, `location`, `isActive`, `parent`. Template-controller view models: `If.view`, `Repeat.views` (public fields). `$au` keys `au:resource:custom-element` and `au:resource:custom-attribute:<name>` are public strings.
- The fixture `counter` exposes its number as the bindable `value` (rendered in `.counter-value`), not `count`. The roadmap's "count" means this value. The specs use `value`, so no fixture rename is needed.

Contracts (architecture §4): `HookBatchMessage`, `RuntimeHookBatch`, `ComponentNode`, `ComponentTreeSnapshot`, `HookEvent` kinds `tree-changed` and `property-changed`, and §4.1 methods `setStreaming`, `getComponentTreeV2`, `watchComponent`/`unwatchComponent`, `setPropertyById`. `HookEventKind`/`HookEvent` come from `main-world-early-hook`, which keeps its buffer pull-only and leaves push streaming to this change (its Non-Goals). This change owns the whole push path (D0): `stream.ts`, hook method `setStreaming`, `HookBatchMessage`/`RuntimeHookBatch`, the contentscript `au-devtools:events` forwarder, the debug host's filtered receive path and the visibility wiring, because it is the first push consumer in architecture §9 order. `app-timeline-tab`, `router-tab` and `state-store-tab` only call `stream.emit`. Panel, tab, split pane, `inspector-view`, `state-notice`, the live region, `au-devtools:visibility` and `HookCallError`/`isHookCallError` come from `aurelia-panel-shell`.

`types.ts` additions (one block commented `// controller-component-tree`). The `ComponentNode`/`ComponentTreeSnapshot` types are added only if the shell has not already added them:
```ts
export interface HookBatchMessage { source: 'aurelia-devtools-hook'; v: 1; events: HookEvent[]; dropped: number }
export interface RuntimeHookBatch { type: 'au-devtools:events'; batch: HookBatchMessage }   // contentscript -> UI
export interface TreeChangedPayload { added: string[]; removed: string[] }
// componentKey (domPath) belongs to the old path; the new path keys by componentId only
export type PropertyChangedPayload = Omit<PropertyChangeRecord, 'componentKey'> & { componentId: string };
// AureliaHooks (optional members); HookCallError is the shell's { error: string }
setStreaming?: (on: boolean) => void;
getComponentTreeV2?: () => ComponentTreeSnapshot | HookCallError;
watchComponent?: (componentId: string) => boolean;
unwatchComponent?: (componentId: string) => boolean;
setPropertyById?: (componentId: string, name: string, value: unknown) => { ok: true } | HookCallError;
```

## Goals / Non-Goals

**Goals:**
- Pure, fake-testable hook modules: `stream.ts` (ring, batch, gate), `tree.ts` (walk, build, adapt v1, diff) and `watch.ts` (subscribe, set; both get `emit` from the stream). `install.ts` only wires them in.
- One push path for all later tabs (architecture §5).
- One controller traversal (`walkControllers`) for all later hook modules.
- Streaming is on exactly while the Aurelia panel or the Elements sidebar pane is visible.
- One generic `tree-view` component with no hook calls, reusable later by the Router and Store tabs.

**Non-Goals:**
- Virtualisation (>500 rows; tracked as a follow-up of this change, see Open Questions), "Show template controllers" setting, context menu, expand/collapse-all buttons (named in UX spec §3.7).
- Hover highlight on focus (comes with `overlay-highlight-and-reveal`; `tree-view` already emits `focus(id)` for it).
- Removing `getComponentTree`, `ComponentTreeNode`, `attachPropertyWatchers` or the `aurelia-devtools:tree-change|property-change` CustomEvents. The change that removes their last user deletes them.
- iframes (top frame only, architecture §5).

## Decisions

0. **Push stream (architecture §5), built here.**
   - `src/hook/stream.ts`: `createStream({ post, now, setTimeout, clearTimeout, cap = 500 })` returns `{ emit(kind, payload), setStreaming(on), isStreaming() }`. `install.ts` builds it with `post = (b) => window.postMessage(b, '*')`, exposes `hooks.setStreaming`, and injects `emit` into feature modules. `emit` while off returns after one boolean check (no queue, no clock read). `emit` while on pushes `{ kind, seq: ++seq, t: now(), payload }` into a ring of `cap` (500) events; above `cap` the oldest is dropped and `dropped` is incremented. A flush runs 100 ms after the first queued event, or at once when 50 events are queued, and posts `{ source: 'aurelia-devtools-hook', v: 1, events: <≤ 50>, dropped }`, resets `dropped` to 0 and re-schedules if events remain. `setStreaming(false)` clears the queue and the timer; `seq` is never reset. Feature modules keep their own pull buffers for catch-up (for example `getTimeline(sinceSeq)`). Tests use fake timers.
   - shortcut: no 256 KB batch-size check (architecture §6). Payloads are sanitised and capped by each producer; add a size split if a producer sends large payloads.
   - `contentscript.ts`: one `window` `message` listener accepts `event.source === window && data.source === 'aurelia-devtools-hook' && data.v === 1 && Array.isArray(data.events)` and calls `chrome.runtime.sendMessage({ type: 'au-devtools:events', batch: data })` with the batch unchanged. Everything else is ignored. The existing `aurelia-devtools:*` CustomEvent forwarders stay.
   - `SidebarDebugHost`: `setStreaming(on)` evals `hook.setStreaming(<JSON>)` with the usual error wrapping. `onRuntimeMessage` handles `au-devtools:events` only when `sender.tab?.id === chrome.devtools.inspectedWindow.tabId` and `sender.frameId === 0`, then calls `consumer.onHookEvents?.(batch.events, batch.dropped)`. Consumers filter by `kind`.
   - Alternative: a long-lived `runtime.connect` port. Rejected for now (architecture §5 upgrade path; only `contentscript.ts` and `onRuntimeMessage` would change).
   - Streaming on/off from visibility:
     - `devtools.ts` is the one owner of both visibilities: it already gets the panel's `onShown`/`onHidden` (shell D10) and the sidebar pane's. It keeps `panelVisible`/`sidebarVisible`, dispatches `au-devtools:visibility` on the panel window (shell) and on the sidebar window (added here), and calls `setStreaming(panelVisible || sidebarVisible)` through a `SidebarDebugHost` instance whenever that value changes and again after each hook (re)install, because a page reload resets the hook.
     - Why one owner: the hook's `setStreaming(on)` is a single boolean. If the panel and the sidebar each called it, hiding the panel would stop the sidebar's live updates. Computing the OR in `devtools.ts` keeps the architecture §4.1 `setStreaming(on: boolean)` contract and avoids a race between two windows.
     - Tree observers (D5) start when the stream turns on and stop when it turns off: `hooks.setStreaming` calls `stream.setStreaming(on)` and the tree module's `setActive(on)`.
     - `panel-app` and `sidebar-app` keep using `au-devtools:visibility` only to pause their own timers (shell D10).
     - Rejected: a per-consumer `setStreaming(on, consumer)` called from `panel-app` and `sidebar-app`. It adds hook state and a second call site for a case one OR in `devtools.ts` covers.
1. **Controller walk first, DOM pass second.** `walkControllers(roots)` (exported from `tree.ts`) yields every active controller reachable from the roots, depth-first, with its logical parent. It recurses `controller.children`. For a template controller it recurses into its view model's `view`/`views` (and, generically, any own `view`/`views` field holding objects with `children`), flattening synthetic views so CE children hang directly under the TC row (UX §1). Every controller or view with `isActive === false` (when the field exists) is skipped with its subtree. This matters because `If` keeps its cached `ifView`/`elseView` as public fields next to `view` (`cache = true`), and the generic field rule would otherwise descend into the inactive cached view. `buildTree(roots, getId)` uses `walkControllers` for the controller part. `getId` is `install.ts`'s `getInstanceId(controller)` (install.ts:27, the registry behind `ComponentInfo.instanceId`, install.ts:2811): ids are keyed by the controller, never by the view model, so every node id equals today's `instanceId`. Every other id consumer (`router-tab` `componentId`, `app-timeline-tab` rows, the overlay's `picked`) mints ids with `getInstanceId(controller)` too, or its links would never match a tree row; `app-timeline-tab` and `router-tab` use the same export instead of their own walker. A second pass walks each app host with `TreeWalker(SHOW_ELEMENT | SHOW_COMMENT)`, descends into `shadowRoot`s, and reads `$au` refs; refs whose controller has `isActive === false` are skipped the same way. Any controller the walk did not reach (for example `au-compose` or router viewport content) is attached under its nearest ancestor via the `controller.parent` chain. A `Set` of seen controllers prevents duplicates.
   - Why: `children` gives correct logical parents (the DOM parent of a containerless or TC node is wrong). The DOM pass gives the acceptance's "refs on elements and comment nodes incl. shadow roots" and catches dynamic content.
   - Rejected: DOM-only (today's bug class) and `children`-only (misses dynamic composition).
2. **Roots.** Roots are `record.aurelia.root.controller` for each `version === 2` record of `getAppRecords()` (main-world-early-hook D4, `src/hook/apps.ts`), which already falls back to the `$aurelia` scan without a pre-hook; this change does not repeat that fallback. `appIndex` is the index in that list. With `refs.hideProp` the DOM pass finds nothing, and the controller walk still works.
3. **Kind mapping.** `vmKind === 'customElement'` maps to `custom-element`. `customAttribute` maps to `template-controller` when `definition.isTemplateController`, otherwise `custom-attribute`. `synthetic` views are flattened and never become rows. Controllers with `isActive === false` never become rows (D1). `containerless = !!definition.containerless`. `id = getId(controller)` with `getId = getInstanceId` (D1), for CE, CA and TC rows alike. `inShadowRoot = (host ?? location).getRootNode() instanceof ShadowRoot`.
4. **Detached = `!controller.isActive`.** `getControllerByInstanceId` changes to check `isActive` when the field exists and keeps the `isConnected` check only when it does not (v1). This is the one-line fix for containerless controllers. The tree walk applies the same rule (D1), so snapshots and id lookups agree.
5. **Tree change detection: `MutationObserver`, not prototype patches.** One observer (`childList`, `subtree`) is attached to each app host and to each shadow root found during the DOM pass, and only while streaming is on. Mutations are debounced for 100 ms. The hook then re-collects the id set, diffs it against the last one, and emits `tree-changed` only when the sets differ. Each re-collect also returns the shadow roots it found; any root not yet observed (for example a `@useShadowDOM` CE added later by `if` or `repeat`) gets an observer, and observers on roots that are no longer found are disconnected. This keeps "including inside shadow roots" true after the first snapshot.
   - Why: no patch on `Controller.prototype.activate` (owned by `app-timeline-tab`), no cost on text-only updates (the diff is empty, so nothing is emitted), and it covers comment-located nodes, because their DOM siblings change.
   - Rejected: patching activate/deactivate, which conflicts with the timeline's patch and makes the per-call cost higher.
6. **Watching via `$observers` only.** `watchComponent` iterates `Object.keys(vm.$observers)` and subscribes `{ handleChange(n, o) }`. `propertyType` is `bindable` when `definition.bindables[key]` exists, otherwise `property`. Values go through `sanitizeForTransport`. Subscriptions are kept in `Map<componentId, unsubscribers[]>`. Re-watching the same id is a no-op. It returns `false` for v1, an unknown or detached id, or empty `$observers`, and the UI then uses the existing 500 ms poll.
   - Rejected: resolving `IObserverLocator` through `di.getByName` and observing every own key. That creates observers for properties nothing binds to, mutates page state and costs more. It is a possible follow-up if "plain field" coverage matters.
7. **`setPropertyById`** runs `const o = vm.$observers?.[name]; if (o) o.setValue(value); else vm[name] = value;` inside `try` and returns `{ ok: true }` or a `HookCallError`. An explicit branch is required: `setValue` returns `void` (runtime `setter-observer.ts`), so a `?? (vm[name] = value)` fallback would always assign the field as well and bypass the observer. Arguments are embedded with `JSON.stringify` by the debug host, never by string concatenation.
8. **UI data flow.** `SidebarDebugHost` gets `getComponentTreeV2()`, `watchComponent(id)`, `unwatchComponent(id)` and `setPropertyById(...)` eval wrappers. Results are mapped with the shell's `isHookCallError`. The `consumer.onHookEvents(events, dropped)` call from D0 (already filtered to the inspected tab and `frameId` 0) is routed: `tree-changed` to the Components tab, `property-changed` to the shared inspector. The Components tab maps `ComponentNode` to `tree-view` rows `{ id, label, level, hasChildren, badges, parentId }` and keeps `selectedId`, `focusedId`, `expanded: Set<string>` and `ancestorsOfSelected` (used by "Select parent").
9. **`tree-view` is flat.** It renders one `repeat` over the visible rows with `aria-level`/`setsize`/`posinset` (UX §5, which allows the flat pattern), keeps the roving tabindex, type-ahead buffer and filter state, and emits `select` and `focus`. Template logic lives in getters (CLAUDE.md). Keyboard code is moved from today's `sidebar-app` `onTreeKeydown` into `tree-view` (the shell removes it from the sidebar).
10. **property-list additions** (no fork): `tabindex` roving over rows with Up/Down, Enter/F2 to start editing, a `changed` bindable (a `Set` of names) for the 600 ms flash class, `holdWhileEditing`, and a pending state after commit. The 600 ms flash and confirm-before-show rule come from the UX spec. They are kept here and flagged for PO sign-off. They do not change the hook contract.
11. **Fixture additions** (in `e2e/fixtures/aurelia-app/src/components/`):
    - `plain-note` (`@containerless`) in `app.html`.
    - `toggled-panel` under `<template if.bind="showPanel">` with a `.toggle-panel-btn` button.
    - `shadow-card` (`@useShadowDOM`) whose template contains a `shadow-child` CE.

    No new `counter` or `user-card` instances. Playwright locators pierce open shadow roots, and the existing count tests must stay at 2/2.
12. **Testing split** (architecture §8):
    - Hook behaviour is tested with unit-test fakes plus Playwright `injectHook(page)` on the production fixture. Pushes are captured with a page-side `message` listener for `source: 'aurelia-devtools-hook'`.
    - UI behaviour is tested with unit tests (`tree-view`, `property-list`, debug host) plus Playwright on `panel.html`/`sidebar.html` with the debug host and fixture-shaped snapshots.
    - Real DevTools wiring is checked manually.
13. **Shell method `selectComponent(componentId)`.** This change owns it, because it owns `aui-N` ids and the Components tab selection. `panel-app` gets `selectComponent(id)`: it activates the Components tab, then sets the tab's `selectedId`, expands `ancestorsOfSelected` and focuses the row. It is the one entry point for cross-tab links (`router-tab` D8, `app-timeline-tab` D8) and for the sidebar's "Open in Aurelia panel" link: the shell's `au-devtools:open-panel` handler (aurelia-panel-shell D10) keeps its `tabId` and `componentId` filters but now calls `selectComponent(componentId)` instead of calling `selectComponentByKey` directly. The sidebar key is already `customElementInfo.instanceId` (`aui-N`) for v2, so it matches the tree row id with no mapping. `selectComponent` still calls `debugHost.selectComponentByKey(id)` once internally to fill `<inspector-view>`, so the shell's scenario (`selectComponentByKey` called once with the id) stays true; this change adds the row selection, reveal and focus, so the tree's `selectedId` always equals the inspector's component. `aurelia-panel-shell` defines no such method.

## Risks / Trade-offs

- [The `view`/`views` field names are public but not a formal API; other TCs (`switch`, `promise`, `portal`, `with`) differ] → generic "own field holding controller-like objects" detection, and the DOM pass catches anything missed. Unit tests cover `if` and `repeat` shapes only.
- [MutationObserver fires on every DOM change in large apps] → 100 ms debounce, and the id diff is cheap. The observer is detached when streaming is off.
- [`$observers` misses plain fields nobody binds to] → the poll fallback and notice. Acceptable because the inspector already shows their values on refresh.
- [Production mangling of `definition.isTemplateController`/`containerless`] → these are public, non-underscore fields and therefore not mangled. The e2e runs on the prod build to prove it.
- [Real DevTools-to-page wiring is not e2e-testable] → manual checklist items in task 7.5, and unit tests on the debug host's eval strings.
- [`runtime.sendMessage` from the content script reaches every extension page, including DevTools of other tabs] → the mandatory `tabId`/`frameId` filter in `onRuntimeMessage` (D0), tested in unit tests.
- [Push volume on busy pages] → batches of ≤ 50 events every 100 ms, a 500-event ring with a `dropped` count, and streaming only while a view is visible (D0).
- [UI depends on `aurelia-panel-shell` landing first] → hook groups (1-3) can be built and merged before the shell. The UI groups wait.

## Migration Plan

Additive. The old sidebar tree path (`getComponentTree`) keeps working until the shell removes its last user. Rollback is a revert of this change. No stored data changes.

## Open Questions

- UX §8.1: should arrow focus also select after an idle delay? Decided **no** for this change (specs say focus is not selection). Revisit with the overlay change.
- UX §8.2: the "Show template controllers" setting is deferred until users give feedback.
- Virtualisation for trees over 500 rows (roadmap "Rejected or deferred"): follow-up of this change. Trigger: the 1,000-controller perf smoke (task 2.5) or user reports of slow scrolling. `tree-view` already renders a flat row list, so a windowed `repeat` can replace it without changing the row model.
- UX §8.3: v1 copy is limited to the existing "Live updates unavailable" line. This needs Architect confirmation, and confirming it does not change the specs.

## Implementation notes

- D0 size flush: the 50-event flush runs on a 0 ms timer instead of inside `emit`, so a synchronous burst still queues and can overflow the 500-event ring (the "501 events before a flush" scenario). Latency is unchanged in practice.
- D0 visibility: `devtools.ts` evaluates `hook.setStreaming(<JSON>)` itself instead of going through a `SidebarDebugHost` instance, because `devtools.js` is a classic script that may only import types.
- D5 debounce: the first mutation starts a 100 ms timer and later mutations inside that window join it (leading-edge window, not trailing reset), which keeps the 300 ms budget under constant DOM churn.
- D8 routing: `DevtoolsShell.onHookEvents` routes `property-changed` to the selected component's rows and `tree-changed` to listeners registered with `onTreeChanged` (the Components tab).
- Inspector polling fallback: the notice line renders at the top of the inspector sections rather than under the Properties header, so it also shows for components that only have bindables. "No timers while hidden" relies on the existing `SidebarDebugHost.setActive` poll pause.
- Selection does not keep its viewport position on sibling insertion beyond what the keyed `repeat` gives; no scroll anchoring code was added.
- Task 7.2's rendered test lives in `tests/component-search.spec.ts`, because the sidebar search is the extracted `component-search` element.
