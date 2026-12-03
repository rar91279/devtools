# Proposal

Feature id: `controller-component-tree` (roadmap feature 3, P1).
Depends on: `main-world-early-hook` (pre-hook `apps`, the `HookEventKind`/`HookEvent` types, `di.ts`, the `injectHook` e2e helper) and `aurelia-panel-shell` (Aurelia panel, Components tab split pane, shared `inspector-view`, `state-notice`, polite live region, `tokens.css`, panel debug host, `HookCallError`/`isHookCallError`, the `au-devtools:visibility` event).
Blocks: `overlay-highlight-and-reveal` (needs tree ids, row focus events and `controller.nodes` from the tree registry), `app-timeline-tab` and `router-tab` (consume the push stream built here and `walkControllers()` from `tree.ts`), `state-store-tab` (consumes the push stream).

## Why

The component tree is the core of a Vue-DevTools-class tool, and today's is wrong: it is a full-document `querySelectorAll('*')` scan keyed by DOM path, so it misses containerless custom elements and template controllers (their `$au` refs live on comment nodes) and everything inside shadow roots, and ids shift when siblings change (capabilities §12 defects 6 and 8). The inspector is not live in Aurelia 2 because `attachPropertyWatchers` looks up the observer locator with keys that do not exist, so watchers never attach (defect 4). The panel shell now gives the tree a home, so this is the next change in the build order.

Live tree and property updates need a push path from the page to the UI. `main-world-early-hook` keeps its buffer pull-only, and this change is the first consumer in the architecture §9 order, so it builds the push stream (architecture §5) that later tabs reuse.

## What Changes

- Push streaming (architecture §5), owned by this change: `src/hook/stream.ts` (ring buffer of 500 events, batch flush every 100 ms or at 50 events, `dropped` count) posts `HookBatchMessage`s with `window.postMessage`. New hook method `setStreaming(on)`. `contentscript.ts` gets a `message` listener that checks `source`/`v` and forwards each batch as a `RuntimeHookBatch` (`au-devtools:events`). `SidebarDebugHost.onRuntimeMessage` drops messages whose sender is not the inspected `tabId` with `frameId` 0. `devtools.ts`, which receives `onShown`/`onHidden` for both the panel and the sidebar pane (and dispatches the shell's `au-devtools:visibility`), turns streaming on while either is visible and off only when both are hidden. `app-timeline-tab`, `router-tab` and `state-store-tab` only consume this.
- New page-side tree builder (`src/hook/tree.ts`): `walkControllers(roots)` yields the active controllers reachable from each app root (`controller.children` plus template-controller views), and `buildTree` uses that traversal, adds a DOM pass over elements, comment nodes and shadow roots for `$au` refs it did not reach, and returns a `ComponentTreeSnapshot` whose node ids are `aui-N` from the existing WeakRef registry. It is exposed as hook method `getComponentTreeV2()`. `walkControllers` is exported so the timeline and router changes do not write a second walker.
- Tree change detection in the hook: a `MutationObserver` on app hosts and every shadow root found (re-checked after each re-collect), debounced, emits a `tree-changed` `HookEvent` with added/removed `componentId`s when streaming is on.
- Live state (`src/hook/watch.ts`): `watchComponent(id)` / `unwatchComponent(id)` subscribe to `vm.$observers[prop]` and push `property-changed` events. `setPropertyById(id, name, value)` writes through `$observers[prop].setValue` when present, otherwise assigns the field. The broken observer-locator lookup in `attachPropertyWatchers` is no longer used by the new paths.
- New shared UI component `tree-view` (WAI-ARIA tree: flat rows with `aria-level`/`aria-setsize`/`aria-posinset`, roving tabindex, Up/Down/Left/Right/Home/End, `*`, type-ahead, in-place filter) used by the panel Components tab.
- Components tab: tree pane with search (`role=searchbox`, 150 ms debounce, Ctrl/Cmd+F), loading/empty/error states, selection kept by `componentId` across refreshes, "Component was detached" stale header with "Select parent".
- `property-list`: focusable rows, Enter/F2 to edit, change flash, incoming values held while editing, edits shown as pending until the page confirms. The sidebar inspector gets live values through the same shared inspector.
- Elements-sidebar search input becomes `role=combobox` with `aria-activedescendant` and stable option ids (a11y fix only; the sidebar does not get the tree back).
- Fixture: adds a containerless CE, an `if`-toggled CE with a toggle button, and a shadow-DOM CE with a child CE. `repeat` (`user-card`) already exists.
- `src/shared/types.ts`: adds `HookBatchMessage`/`RuntimeHookBatch` (architecture §4), the `ComponentNode`/`ComponentTreeSnapshot` block (if not already added by the shell), the payload types, and `setStreaming` plus the three tree/live-state methods as optional `AureliaHooks` members. Errors reuse the shell's `HookCallError`.

Not breaking: `getComponentTree`, `ComponentTreeNode` and `domPath` keys stay for the old sidebar paths and export/import. The existing `aurelia-devtools:*` CustomEvent forwarders in `contentscript.ts` stay.

## Capabilities

### New Capabilities
- `hook-event-stream`: batched, gated push of `HookEvent`s from the page hook to the DevTools UI, with ring buffer, drop count and tab/frame filtering.
- `component-tree`: page-side discovery of the Aurelia component hierarchy (custom elements, custom attributes, template controllers, containerless, shadow DOM), stable component identity and tree-change notifications.
- `component-live-state`: live observation and editing of a selected component's properties through Aurelia's own observers, with a polling fallback.
- `component-tree-ui`: the Components tab tree and inspector behaviour (keyboard, ARIA, search, selection persistence, stale/empty/error states) and the sidebar search combobox.

### Modified Capabilities
- None (no main specs exist yet).

## Impact

- Code: `src/hook/stream.ts` (+), `src/hook/tree.ts` (+), `src/hook/watch.ts` (+), `src/hook/install.ts` (wires the new methods only), `src/contentscript/contentscript.ts` (`message` listener forwarding `au-devtools:events`), `src/shared/types.ts`, `src/sidebar/components/tree-view.{ts,html}` (+), `src/sidebar/components/property-list.{ts,html}`, `src/panel/tabs/components-tab.{ts,html}` (from the shell), `src/sidebar/sidebar-app.{ts,html}` (search markup), `src/devtools/devtools.ts` (sidebar pane `onShown`/`onHidden` also dispatch `au-devtools:visibility`; `setStreaming(panelVisible || sidebarVisible)`), `src/sidebar/sidebar-debug-host.ts` (new eval calls incl. `setStreaming`, filtered `au-devtools:events` routing of `tree-changed`/`property-changed`).
- Fixture: `e2e/fixtures/aurelia-app/src/app.{ts,html}` and three new components. Existing e2e counts of `counter` and `user-card` stay unchanged.
- Tests: new unit specs for `stream.ts`, the contentscript forwarder, `tree.ts`, `watch.ts`, `tree-view`, `property-list` additions and debug-host eval strings and message filter; new Playwright specs for hook contract and panel UI.
- Other changes: `main-world-early-hook` (Non-Goals) and `app-timeline-tab` (prerequisites) now point at this change for streaming.
- Aurelia v1: the tree works as before. `getComponentTreeV2` adapts the existing DOM-scan tree to `ComponentTreeSnapshot`, with no `tc`/`containerless`/`#shadow` badges. `watchComponent` returns `false`, so the inspector shows "Live updates unavailable; refreshing every 500ms." and uses the existing 500 ms poll. Editing works as today.
