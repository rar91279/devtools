# Design: app-timeline-tab

## Context

See proposal.md (Why). Current state:

- `install.ts` (lines ~650–1300) has an interaction recorder that never sees Aurelia listeners in ESM or production apps (capabilities §4, defect 5). Its only UI consumer was the sidebar's per-component Timeline section, fed by `aurelia-devtools:interaction` CustomEvents that `contentscript.ts` forwards. `aurelia-panel-shell` already removes that section's markup from `sidebar-app.html` and does not move it into `<inspector-view>` (shell tasks 4.4 and 5.3). It leaves the timeline view-model state, handlers, CSS and tests in place for this change to delete.
- The prerequisite changes provide the following. This change only consumes them.
  - `di.getByName` / `di.protoOf`, `getAppRecords()` in `src/hook/apps.ts` and the pre-hook (main-world-early-hook)
  - the push path (architecture §5), built by controller-component-tree (its design D0): `stream.emit`, `hooks.setStreaming`, the contentscript `au-devtools:events` forwarder, and `SidebarDebugHost.onRuntimeMessage` with the `tabId`/`frameId === 0` filter. `devtools.ts` already calls `setStreaming(panelVisible || sidebarVisible)` on visibility changes (controller-component-tree D0); the panel does not.
  - the panel shell (`tab-bar`, `split-pane`, `state-notice`, settings, the live region, `tokens.css` and its contrast test)
  - from controller-component-tree: the `aui-N` registry with `getComponentTreeV2`, `walkControllers(roots)` exported from `tree.ts`, and the shell method `selectComponent(componentId)` (its design 13, requirement "Shell selects a component by id")
  - from overlay-highlight-and-reveal: the shared `highlight-source` custom attribute and `HighlightService` (rAF coalescing, the highlight setting, blur rules). Its task 6.3 leaves timeline rows to this change.
- Runtime facts used:
  - `ListenerBinding.prototype.handleEvent(event)` is public. Its `target`, `targetEvent` and `ast` members are public too, and listeners are registered with `addEventListener(type, this)`, so a prototype patch also covers already-bound listeners.
  - `EventAggregator.prototype.publish(channelOrInstance, message)` and its public `eventLookup` (subscriber count).
  - `Controller.prototype.activate/deactivate`, which return `void | Promise`. Controllers expose public `vmKind`, `definition.name`, `bindings` and `parent`. Template-controller view models expose `view` (`If`) and `views` (`Repeat`), whose synthetic-view controllers hold the bindings of repeated or conditional markup.
  - `keep_classnames` keeps `constructor.name` stable in production builds (capabilities §0.1, §3, §4).

## Goals / Non-Goals

**Goals:**
- One page-side recorder (`src/hook/timeline.ts`) built as a pure factory, unit-testable over fakes, with no reach into `install.ts` internals beyond what is passed in.
- Reuse the shell's components, `highlight-source`, `selectComponent`, and the existing `property-list`, `formatTimestamp`, `.text-btn`, `.recording-dot`, `.empty`, `.notice-error`.
- Delete the old recorder and whatever is left of the per-component timeline outright, not deprecate them.

**Non-Goals:**
- Building any part of the push path. It comes from controller-component-tree.
- Per-hook lifecycle timing (`binding`/`attached` ...). Only whole-subtree `activate`/`deactivate`.
- Binding-update tracing, flame view, grouping, export, time-range selection, list virtualisation (UX §6, roadmap "Rejected or deferred").
- Plugin timeline layers (`aurelia-devtools-timeline-event`). Deferred to Plugin API v2.
- Replaying `pre.buffer` into the timeline (D10).
- iframes (architecture §5 shortcut).
- Deferred UX items (follow-up, not in this change): none. Per-chip counts, row copy (Ctrl/Cmd+C as TSV), the < 400px rules and the dropped-counter reset on Clear are specified in timeline-tab-ui.

## Decisions

### D1. Recorder as a factory with injected dependencies
`createTimeline(deps)` gets:
- `getAppRecords`: `getAppRecords()` from `src/hook/apps.ts`, returning `{ aurelia, container, host, version }[]` (main-world-early-hook, page-prehook "App roots"). It already covers the non-stopped `pre.apps` entries, the `$aurelia` DOM-scan fallback and v1 records (`aurelia: null`). Like controller-component-tree D2 and router-tab D1, the recorder SHALL NOT read `pre.apps` or repeat the fallback. The dep is not named `getApps`: that is the JSON-safe `AppSummary` hook method.
- `walkControllers`: `tree.ts`'s export
- `getInstanceId`, `sanitize` (`sanitizeForTransport`) and `unparse` (the existing AST unparser in `install.ts`, may be undefined)
- `emit`: `stream.emit`
- `protoOf`, `getByName`: from `di.ts`
- No separate `version` dep or probe. The recorder derives the version from the records: any `version === 2` record means v2, only `version === 1` records mean v1, no records means unknown (patches stay pending, D3).
- `now`: `performance.now`

It returns `{ configure, get, clear, onTreeChanged }`. `install.ts` exposes the first three as `configureTimeline`, `getTimeline` and `clearTimeline`, and calls `onTreeChanged()` where it emits `tree-changed`.
- Why: unit tests can test the recorder with fake classes named `ListenerBinding`, `EventAggregator` and `Controller` without loading the 3.9k-line `install.ts`. This follows architecture §2: new logic goes in sibling modules.
- Alternative rejected: putting the recorder inside `install.ts`. That keeps the hot spot growing and cannot be tested in isolation.

### D2. Patch once, gate with per-layer booleans
The recorder holds `on = { events: false, bus: false, lifecycle: false, nav: false }`. `configure` sets `on[layer] = recording && layers.includes(layer)`. Each wrapper starts with `if (!on.events) return orig.apply(this, arguments);`. The `publish` wrapper checks one precomputed `on.busOrNav`.
- Patches are installed lazily the first time a layer turns on, are marked on the prototype with a symbol (`Symbol.for('au-devtools:timeline')`) so they never double-wrap, and are never removed. Unpatching would race with other wrappers.
- Why: this meets the "one flag check" budget (architecture §6) with the smallest code.
- Alternative rejected: unpatching on stop. It is fragile when other tools also wrap the same method.

### D3. Controllers that own bindings, and prototype discovery
`bindingControllers(roots)` is a local generator over `deps.walkControllers(roots)`. It yields each walked controller and, for a template controller, also its view model's active synthetic-view controllers (`vm.view`, each of `vm.views`), deduplicated with a `Set`. This is needed because the bindings of `repeat`/`if` content live on those synthetic views, and `walkControllers` is specified around the tree's non-synthetic nodes. If `walkControllers` already yields synthetic views, the `Set` makes the extra step a no-op.
- **ListenerBinding**: the first `controller.bindings` entry over `bindingControllers` whose `protoOf(b, 'ListenerBinding')` resolves gives the prototype.
- Only `version === 2` records are used here. v1 records (`aurelia: null`, `container: null`) are skipped, so nothing dereferences null. v1 has only the `history` Navigation source (D5).
- Roots: `record.aurelia.root.controller` of each v2 record, passed to `walkControllers`.
- **EventAggregator**: `getByName(record.container, 'IEventAggregator')`, then `protoOf(ea, 'EventAggregator')`.
- **Controller**: `protoOf(record.aurelia.root.controller, 'Controller')`.
- Mangled names (found while implementing): the production fixture is a Vite build whose esbuild minifier renames Aurelia classes (`ListenerBinding` becomes `Ps`), so `keep_classnames` in Aurelia's own dist does not survive app bundling. Each lookup falls back to the prototype that owns the method on a known instance: `publish` on the DI `IEventAggregator`, `activate` on the root controller, and `handleEvent` on a binding that has a string `targetEvent` and an `ast` (public members whose names survive minification).
- If a prototype is not reachable yet, the recorder keeps a `pending` set and retries on the next `configure` and on each `onTreeChanged()`.

### D4. Component attribution without `_scope`
- **ListenerBinding to component**: on the first lookup miss, the recorder walks `bindingControllers` once and fills a `WeakMap<binding, customElementController>`. A binding of a synthetic view maps to its nearest custom-element ancestor via `controller.parent`. If the binding is still not found, the row has no component. At most one re-index runs per event dispatch.
- **Lifecycle**: `this` is the controller. Only `vmKind === 'customElement'` is recorded.
- **Event bus and navigation**: no component, because a publish has no owner.
- Why: `controller.bindings` and `parent` are public, so this survives mangling and `hideProp`.
- Handler errors (feasibility note): `ListenerBinding.handleEvent` already catches errors from `callSource` and passes them to `_options.onError` (runtime-html `renderer.ts` ~638). The default `onError` dispatches a cancelable `au-event-error` window event and re-throws only when nobody calls `preventDefault` on it. So the `handleEvent` wrapper sees a throw, and sets `detail.error`, only with the default options and no app handler. When the app handles `au-event-error`, `handleEvent` returns normally and the row has no `detail.error`. This is accepted. The implementer SHALL NOT patch `callSource` or `onError` to catch it.
- `.self` and key/mouse modifiers: the wrapper runs before `handleEvent`'s own checks, so a row is recorded even when `.self` (`target !== composedPath()[0]`) or a modifier stops the call before `callSource`. This is accepted: the row means the listener received the event, not that the handler ran.
- Alternative rejected: walking `binding.target` up the DOM to `$au`. It fails with `refs.hideProp` and with containerless elements.

### D5. Router channels go to Navigation (one mechanism, one title format)
The `publish` wrapper sends channels starting with `au:router:` to the `navigation` layer and everything else to `event-bus`. The row `title` is the channel **without** the `au:router:` prefix (`navigation-start`, `navigation-end`, `navigation-cancel`, `navigation-error`), as in the UX spec. Architecture §4 uses the same format.
- The dead `installRouterEventTap` is deleted by this change. A `subscribe`-based tap would only see channels it knows, and only after the EA is found. The `publish` patch sees all channels.
- On v1, the existing `history` wrap moves into `timeline.ts` and becomes the only Navigation source. It is installed when the navigation layer first turns on, no longer at hook install.
- Coordination (agreed with `router-tab` D6): this `publish` patch is the only source of Timeline Navigation rows. The timeline emits only `timeline` HookEvents, never `navigation` ones. `router-tab` owns a separate `subscribe` tap in `src/hook/router.ts` that only calls `stream.emit('navigation', evt)` for Router History, because History must work while Timeline recording is off. That tap never writes Timeline rows, so each router event gives exactly one row. Until `router-tab` lands, no `navigation` HookEvent is emitted, and nothing consumes one.

### D6. Buffer and catch-up
- The buffer is a plain array with `seq` and `dropped`. On push, while `rows.length > bufferSize`, the recorder calls `shift()` and increments `dropped`. At ≤ 5000 rows, `shift` cost is irrelevant.
  - shortcut: array `shift`. Upgrade to a ring index if profiling shows it.
- `getTimeline(sinceSeq)` filters by `seq`.
- Each new row is passed to `deps.emit('timeline', row)`. The stream itself does nothing while streaming is off (controller-component-tree D0), so the recorder does not check the streaming state.
- On the UI side, `timeline-tab` keeps its own array with the same cap. It counts its own evictions plus the `dropped` value from catch-up results for the banner. Clear resets that counter to 0.
- On first show, the UI sends `configureTimeline({ layers, bufferSize })` from persisted settings, without `recording`, before `getTimeline`. Otherwise a persisted size (say 1000) would stay 500 in the hook, and in the state-store-tab ring that reads it (state-store-tab D5), until the user records or changes the setting. The UI then adopts `recording` and `layers` from the returned config (and the snapshot's `config`), so reopening the panel while recording shows Record pressed.

### D7. Payload shaping
- Events: a fixed whitelist of `Event` fields (`type`, `isTrusted`, `key`, `code`, `button`, `clientX`, `clientY`, `target.value`, `target.checked`) goes through `deps.sanitize`. Sanitizing the whole `Event` is avoided: it is huge and cyclic.
- Bus: `deps.sanitize(message)`.
- Navigation: `deps.sanitize(msg)`, projected to `RouterNavigationEvent` fields in `detail` (`instructions`, `trigger`, `id`, `error`).
- `detail.handler` comes from `deps.unparse(binding.ast)`. If `deps.unparse` is undefined or throws, the field is omitted.
- `detail.error` on Events rows is set only when the wrapped `handleEvent` throws, which happens only under the default `onError` with no `au-event-error` handler (D4). The error is re-thrown unchanged.

### D8. UI structure
- `src/panel/tabs/timeline-tab.{ts,html,css}` is one custom element inside the shell's `split-pane`. It uses `SidebarDebugHost` methods `configureTimeline`, `getTimeline` and `clearTimeline`. Each method evals with `JSON.stringify` arguments and returns `{ error }`. Pushed rows arrive through the shell's `onRuntimeMessage('au-devtools:events')` path (already tab and frame filtered), filtered on `kind === 'timeline'`.
- Detail sections use `<property-list editable.bind="false" copyable.bind="true">` with a new `toProperties(value)` from `format.ts`.
- Each row option carries `highlight-source.bind="row.componentId"`. The attribute and `HighlightService` own hover, focus, blur, the setting check and rAF coalescing, so the tab has no highlight code of its own. Rows without a `componentId` request nothing.
- The component link and Alt+Enter call the shell's `selectComponent(row.componentId)` (controller-component-tree). The tab does not switch tabs or touch the tree itself.
- Keyboard handling is one `keydown` listener on the tab root, so shortcuts are scoped to the tab.
- The dropped banner's "Change buffer size" button opens the shell's settings popover and focuses the "Timeline buffer size" field.
- If the selected row is evicted, the detail shows "This event was dropped from the buffer." until the next selection.
- The duration warn class applies at `duration >= 16` ms (one frame, UX §1).

### D9. Contracts (`types.ts`, architecture §4 and §4.1)
No earlier change adds the timeline types, so this change adds the whole block once (no declaration merging):
```ts
// app-timeline-tab
export type TimelineLayer = 'events' | 'event-bus' | 'lifecycle' | 'navigation';
export interface TimelineRow {
  id: string; layer: TimelineLayer; t: number; duration?: number;
  title: string;                          // 'click', 'counter:changed', 'navigation-end', 'activate'
  componentId?: string; componentName?: string;
  payload?: unknown;                      // sanitized
  seq: number;                            // strictly increasing, for catch-up
  detail?: Record<string, string | number | boolean | null>;  // target, handler, channel, subscribers, instructions, trigger, id, error, from, to
}
export interface TimelineConfig { recording: boolean; layers: TimelineLayer[]; bufferSize: number }
export interface TimelineSnapshot { rows: TimelineRow[]; dropped: number; config: TimelineConfig }
// AureliaHooks:
configureTimeline?(cfg?: Partial<TimelineConfig>): TimelineConfig | { error: string };
getTimeline?(sinceSeq?: number): TimelineSnapshot | { error: string };
clearTimeline?(): true | { error: string };
```
- `HookEventKind` `'timeline'` comes with main-world-early-hook's full union.
- `getTimeline` returns `TimelineSnapshot`, and `configureTimeline` takes a `Partial` so that calling it with no argument reads the current config. Architecture §4 and §4.1 are updated to these shapes, because `router-tab` and `state-store-tab` read them.
- Removed: `EventInteractionRecord`, `InteractionPhase`, `InteractionTargetHint`, the six interaction members of `AureliaHooks`, and `TimelineEvent` if a grep shows no remaining users.

### D10. `pre.buffer` is not replayed into the timeline
Architecture §3.2 said the `pre.buffer` contents are replayed into the timeline at install time. Dropped:
- The pre-hook buffers only `app-started`/`app-stopped`. None of the four layers shows them, and adding a fifth layer for two event kinds is not worth it.
- Apps are already read through `getAppRecords()` (which covers `pre.apps`), and the sidebar shows the buffer count as the early-events note (main-world-early-hook).
- The timeline records only after Record is pressed, so rows from before DevTools opened would be out of place.

Architecture §3.2 is updated to say this. If a later layer needs early events, `createTimeline` can read `pre.buffer` once at install.

## Risks / Trade-offs

- [The patch misses `ListenerBinding` subclasses or a second Aurelia copy on the page] → `protoOf` matches by name up the chain, so subclasses resolve to the base prototype. A second copy has its own prototype and is found when its app's controllers are walked: patching is per discovered prototype, keyed by the symbol.
- [Re-index on miss costs O(controllers) during recording] → it runs at most once per dispatch and only while the `events` layer is on. 500-row UI budgets are unaffected.
- [Synthetic views of template controllers other than `if`/`repeat` (`switch`, `promise`, `with`)] → `bindingControllers` reads only `view`/`views`. Listeners inside other template controllers still record, but without a component, until the walker covers them.
- [Patched `activate` that returns a promise] → it returns the original promise. Timing is attached with `.then(end, end)` on a side branch, so rejections are not swallowed or re-thrown twice.
- [Wrappers change `Function.length`/`name`] → acceptable. Aurelia does not read them.
- [Ctrl+E and Ctrl+L may clash with DevTools shortcuts] → the handlers call `preventDefault` only inside the tab. This is checked manually per the UX note. If DevTools wins, the buttons still work.
- [`--warn` contrast is unverified] → the token contrast test from aurelia-panel-shell is extended to `--warn` in both themes before the token is added.
- [Removing replay and snapshots loses a niche feature] → accepted, see the proposal. It never worked on production builds.

## Migration Plan

This is extension-internal, with no user data. Steps in order:
1. Land `timeline.ts` and the hook methods.
2. Land the tab.
3. Delete the old recorder and the timeline leftovers in the sidebar in the same change.

Rollback is reverting the change. The prerequisite changes are unaffected.

## Open Questions

- Should lifecycle rows for very short activations (< 0.1 ms) be collapsed to reduce noise? This can be decided after first use without changing the contract.
