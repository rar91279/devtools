# Proposal: app-timeline-tab

Feature id: `app-timeline-tab` (roadmap feature 5, P2). Dependencies: `main-world-early-hook` (pre-hook, `di.ts` with `getByName`/`protoOf`, `getApps()`), `aurelia-panel-shell` (Timeline tab slot, `split-pane`, `tab-bar`, `state-notice`, settings gear, live region, `tokens.css`), `controller-component-tree` (`aui-N` component ids, `walkControllers`, the whole push path: `stream.ts`, `setStreaming`, the contentscript forwarder and the filtered receiver; the shell method `selectComponent(componentId)`) and `overlay-highlight-and-reveal` (the `highlight-source` attribute and `HighlightService` for row hover and focus). Dependents: `router-tab` (runs after this change, which deletes `installRouterEventTap`; it writes no Timeline rows), `state-store-tab` (buffer-size setting).

## Why

A timeline already exists, but it sits inside the per-component inspector and in practice records no template listeners: `tryPatchListenerBindingPrototype` looks for a `ListenerBinding` global that ESM apps never set, the `EventTarget.prototype.addEventListener` fallback misses every listener bound before the hook is injected, and `isAureliaListener` checks `_scope`, which production builds mangle (capabilities §4, defect 5). The event bus and lifecycle are not recorded at all. App-wide events belong in an app-level tab (Vue's Timeline), and the runtime offers stable, unmangled prototypes for all three sources (`ListenerBinding`, `EventAggregator`, `Controller`), so patching them is highly feasible.

## What Changes

- New hook module `src/hook/timeline.ts`. It records four layers into one ring buffer of `TimelineRow`s:
  - **Events**: `ListenerBinding.prototype.handleEvent`.
  - **Event bus**: `EventAggregator.prototype.publish`, every channel except `au:router:*`.
  - **Lifecycle**: `Controller.prototype.activate/deactivate` for custom-element controllers, with duration.
  - **Navigation**: `au:router:*` publishes on v2. On v1, the `history.pushState/replaceState`/`popstate` wrap.
- Each prototype is reached from a live instance by `constructor.name` (`di.protoOf`), never from a global. A patch is installed the first time its layer is recorded and never removed. While a layer is not being recorded, the patched function does one boolean check and calls the original.
- New hook methods `configureTimeline`, `getTimeline` and `clearTimeline` (architecture §4.1, updated by this change to the `TimelineSnapshot` and `Partial<TimelineConfig>` shapes). New rows are pushed as `HookEvent` kind `timeline` through the existing stream (architecture §5). `src/shared/types.ts` gets the full timeline block (`TimelineLayer`, `TimelineRow`, `TimelineConfig`, `TimelineSnapshot`); no earlier change adds it. The early `pre.buffer` is not replayed into the timeline (design D10, architecture §3.2 updated). The buffer size comes from the settings: default 500, clamped to 50–5000. When it is full, the oldest rows are dropped first and counted.
- New panel tab `src/panel/tabs/timeline-tab.{ts,html,css}`, built from the UX spec `docs/team/ux/app-timeline-tab.md`:
  - The toolbar has Record, Clear, a text filter, a `shown/buffer` count and four layer chips.
  - The event list is a `listbox`. The detail pane has Event, Payload and Component sections, rendered with `<property-list>`.
  - The tab covers the empty, loading, error, dropped, Aurelia 1, detached and narrow states, plus keyboard shortcuts, row hover highlight through the shared `highlight-source` attribute and a component link through the shell's `selectComponent`.
- `src/sidebar/format.ts` gains `toProperties(value)`. `tokens.css` gains `--warn` and four `--layer-*` alias tokens. The settings gain "Timeline buffer size".
- **BREAKING (extension-internal)**: `aurelia-panel-shell` already removes the per-component Timeline section's markup. This change deletes what is left of it: the view-model state and handlers in `sidebar-app.ts`, the `.timeline-*` CSS and the old timeline tests. The old interaction recorder in `install.ts` is removed too: `recordInteraction`, `logInteraction`, `replayInteraction`, `applyInteractionSnapshot`, `getInteractionLog`, `start/stopInteractionRecording`, the `addEventListener` wrap, the global `ListenerBinding` lookup, the v1 listener patch and `installRouterEventTap`. Also removed: the matching `SidebarDebugHost` methods, the `aurelia-devtools:interaction` forwarding in `contentscript.ts`, and the `EventInteractionRecord`/`InteractionPhase`/`InteractionTargetHint` types, which then have no users. This drops the before/after property snapshots and event replay that the old section offered. No other code uses them, and the roadmap does not carry them over.
- E2e fixture: the `Counter` component publishes `counter:changed` on `IEventAggregator` from `increment()`, so the Event bus layer has something to record on the production build.

## v1 behaviour

On v1 pages, only the Navigation layer records (`history` wrap, as today). The Events, Event bus and Lifecycle chips are disabled with "Not supported in Aurelia 1" (architecture §7). The v1 inspector loses its Timeline section like v2 does. The v1 tree and inspector work as before.

## Capabilities

### New Capabilities
- `timeline-recording`: page-side recording of template events, event-bus messages, controller lifecycle and navigation. It covers prototype patching through instances, the recording and layer flags, the capped ring buffer and the `configureTimeline`/`getTimeline`/`clearTimeline` contract.
- `timeline-tab-ui`: the Timeline tab in the Aurelia panel. It covers the controls, list, detail, states, keyboard, accessibility, component link and hover highlight, and the removal of the per-component timeline from the inspector.

### Modified Capabilities
- None. `openspec/specs/` is empty.

## Impact

- New files: `src/hook/timeline.ts`, `src/panel/tabs/timeline-tab.{ts,html,css}`, `tests/hook-timeline.spec.ts`, `tests/timeline-tab.spec.ts`, `e2e/tests/timeline.spec.ts`.
- Changed:
  - `src/hook/install.ts`: wires `timeline.ts` and deletes the old recorder.
  - `src/shared/types.ts`: the timeline block, plus the old interaction types and hook members.
  - `src/sidebar/sidebar-debug-host.ts`: three new eval calls and the `timeline` push handling. The interaction methods are deleted.
  - `src/sidebar/sidebar-app.{ts,css}`: the remaining timeline view-model state, handlers and CSS are deleted (the markup is already gone with the shell).
  - Also changed: `src/sidebar/format.ts`, `src/sidebar/tokens.css`, the panel settings, `src/contentscript/contentscript.ts`, `e2e/fixtures/aurelia-app/src/components/counter.ts`, `tests/helpers.ts`, `tests/sidebar-app.spec.ts` and `tests/sidebar-debug-host.spec.ts`. In the two spec files, the timeline tests are replaced, not dropped.
- Runtime: three prototype patches and one `history` wrap, installed only after DevTools opens and only for layers that have been recorded. When not recording, each costs one boolean check per call and no allocation (architecture §6).
