# Angular DevTools analysis: what applies to Aurelia

Owner: Project Owner. Status: decided, input for the Analyst (openspec changes) and the roadmap section "Next: inspired by Angular DevTools".
Sources:
- Angular DevTools source, a shallow sparse clone of `angular/angular` (`devtools/` only) in `tmp/angular/devtools`. Paths below are relative to `tmp/angular/devtools/projects/`.
- Public docs: angular.dev/tools/devtools and its pages `/component`, `/profiler`, `/injectors`, `/router`, `/signals`. The repo also has `docs/overview.md`, `docs/settings.md` and `docs/injector-tree.md`.
- Aurelia runtime in `tmp/aurelia` at af62886, and `docs/team/aurelia-capabilities.md`.
- What we ship: `docs/user-guide.md`. Deferred items: `docs/team/roadmap.md` and `docs/team/backlog.md`.

Stack rules for every item: the UI is Aurelia 2, built with bun, and adds no heavy dependencies. Angular draws its injector, router and signal graphs with d3 (`ng-devtools/src/lib/shared/tree-visualizer`). We would hand-roll SVG or canvas instead and take no charting or graph-layout library.

## 1. Feature matrix

Have: **yes** (shipped), **part** (partly shipped), **no**.
Aurelia equivalent: **yes**, **part** (a partial or different concept), **no**.
Effort: **S** (a few days), **M** (about a week), **L** (more than a week).

### Components tab (`ng-devtools/src/lib/devtools-tabs/directive-explorer`)

| # | Angular feature (source) | Have | Aurelia equivalent | Value | Effort | Decision |
|---|---|---|---|---|---|---|
| C1 | Component/directive tree (`directive-forest`) | yes | yes, the controller tree | - | - | exists |
| C2 | Tree search with match count, Enter/Shift+Enter for next/previous match (`shared/filter`, `directive-forest.component.html`) | part: we filter and count, but Enter jumps to the first match and Shift+Enter to the last, without cycling | yes | med | S | adopt-later (A9) |
| C3 | Search grammar `<element>[directive]` (`directive-forest-filter-fn-generator.ts`) | part: badge words (`attr`, `containerless`) | yes | low | S | reject |
| C4 | Virtual scrolling of the tree (`cdk-virtual-scroll-viewport`) | no | n/a | med | M | already deferred in the roadmap, not re-decided |
| C5 | "Show comment nodes" setting (`settings.ts` `showCommentNodes`) | no: synthetic views and template controllers are always shown | yes, a toggle to hide `tc` and synthetic rows | med | S | adopt-later (A10) |
| C6 | Breadcrumbs of parents (`breadcrumbs`) | yes | yes | - | - | exists |
| C7 | Property pane with sections and edit (`property-pane`, `object-tree-explorer/property-editor`) | yes | yes | - | - | exists |
| C8 | Property filter in the inspector (`prop-filter`) | no | yes | med | S | adopt-later (A11) |
| C9 | Component metadata: view encapsulation and change detection strategy (`component-metadata`) | part: Template tags show slots, shadow mode and containerless | part: the definition has `shadowOptions`, `containerless`, `capture`, `strict`, `aliases`, `dependencies`, `watches` and `processContent` (`runtime-html/src/resources/custom-element.ts`). There is no CD strategy. | low-med | S | adopt-later (A12), definition metadata only |
| C10 | Property actions: "Log to console" (`prop-actions-menu`) | no: copy only | yes | high | S | **adopt** (P1) |
| C11 | `$ng0..$ng4` console references to recently selected instances (`ng-devtools-backend/src/lib/console/set-console-reference.ts`, CAPACITY 5) | no | yes: view-models through the `aui-N` registry | high | S | **adopt** (P1) |
| C12 | Navigate to the host node with a double click | yes | yes | - | - | exists |
| C13 | Navigate to source | yes (Open in Sources) | yes | - | - | exists |
| C14 | Inspect-element picker | yes | yes | - | - | exists |
| C15 | Hover highlight overlay (`backend shared/highlighter`) | yes | yes | - | - | exists |
| C16 | Injected Services per component with DI flags (Optional/Self/SkipSelf/Host) and a resolution path (`dependency-viewer`, `resolution-path`) | part: available services and the container chain | part: `resolve()` in field initialisers leaves no metadata, and only `static inject` or paramtypes are visible (roadmap, services-tab out of scope) | med | M | reject for now, see R6 |
| C17 | `@defer` block view: rendered block, placeholder/loading/error, triggers (`defer-view`) | no | no `@defer`. The nearest is the `promise` template controller (`runtime-html/src/resources/template-controllers/promise.ts`), which the Template section already lists | low | - | reject (R4) |
| C18 | `@for` block view: track expression and collection (`for-loop-view`) | yes (Template section: repeat items) | yes: `repeat` | - | - | exists |
| C19 | Hydration status per node and hydration errors in the tree (`tree-node.component.html`) | no | part, see H1 | low | M | reject (R1) |
| C20 | "Show change detection data next to nodes": per-node update count and duration (`showCdInExplorer`, `tree-node` pills) | no | yes: binding target updates per controller | med | S on top of A3 | **adopt** within A3 |
| C21 | Signal graph pane: signals, computed, effects, linked signals, template, resource clusters, upstream/downstream highlighting, search (`signal-graph-pane`, `shared/signal-graph`) | no | part: an observer dependency graph. Every binding and `ComputedObserver` keeps `obs.o`, a Map of the observers it reads, under a short public name that is not mangled (`runtime/src/connectable.ts:38-50`, `runtime/src/computed-observer.ts`). Observers keep `_obj`/`_key`, which become `o`/`k` through the namecache. Observer subscribers are `observer.subs` (`runtime/src/subscriber-collection.ts:26`). | high | M (list) / L (graph) | **adopt** (P2, A5) |
| C22 | Signal details: watch updates to the console, set a breakpoint on update (`/signals` docs, `toggleWatchSignal` message) | no | yes: `vm.$observers[prop].subscribe(...)` (capabilities §2), with a handler that logs or runs `debugger` | high | S | **adopt** (P1, A4) |

### Profiler tab (`ng-devtools/src/lib/devtools-tabs/profiler`, `ng-devtools-backend/src/lib/profiling`)

| # | Angular feature | Have | Aurelia equivalent | Value | Effort | Decision |
|---|---|---|---|---|---|---|
| P1 | Record/stop, discard (`profiler.component.html`) | part: the Timeline records | yes | - | - | in A6 |
| P2 | Change detection cycle bars, frame selector, Shift range select, prev/next (`frame-selector`) | no | part: Aurelia has no CD cycle. A "frame" would be the activation and binding work in one macrotask, grouped by the hook | med | L | adopt-later (A6) |
| P3 | Frame-rate estimate and the 60 fps marker (`calculate-frame-rate.ts`) | no | yes, from frame duration | med | S in A6 | adopt-later (A6) |
| P4 | Bar chart per frame (`bargraph-visualizer`) | no | yes | med | M in A6 | adopt-later (A6) |
| P5 | Flame graph per frame, zoom on double-click, colour by time (`flamegraph-visualizer`) | no | yes: nested `activate` spans (`runtime-html/src/templating/controller.ts`, public `activate/deactivate`) plus binding updates | high | M in A6 | adopt-later (A6), hand-rolled SVG |
| P6 | Tree map (`tree-map-visualizer`) | no | yes | low | M | reject (R7) |
| P7 | "Highlight only change detection" (OnPush debugging) | no | no OnPush: Aurelia observation is fine-grained | low | - | reject (R3) |
| P8 | Execution details: directive, method, time, parent hierarchy (`execution-details`) | part: Lifecycle rows have a duration | yes | med | S in A6 | adopt-later (A6) |
| P9 | Frame filter by duration and source (`recording-timeline-controls/filter.ts`) | part: the Timeline text filter | part: durations yes. There is no "source", because Aurelia has no zone to say what triggered the work | med | S in A6 | adopt-later (A6), duration only |
| P10 | Save/import profile JSON (`file-api-service.ts`, `profiler-import-dialog`) | part: sidebar session export | yes | med | S in A6 | adopt-later (A6) |
| P11 | Chrome Performance panel track (`performance-track.ts`: `performance.mark/measure` with `detail.devtools` track entries, setting `performanceTrack`) | no | yes: wrap the activate/deactivate patch we already ship, plus router and store events. Aurelia emits no marks of its own (capabilities §8) | high | S-M | **adopt** (P1, A2) |
| P12 | Highlight components undergoing change detection, a "render flash" overlay (`cd-analyzer/highlighting.ts`, setting `highlightChangeDetection`) | no | yes: patch `PropertyBinding.prototype.updateTarget` and `InterpolationBinding.prototype.updateTarget` (`runtime-html/src/binding/property-binding.ts:84`, `interpolation-binding.ts:101`), which are public. Map binding to controller through the bindings of the controllers in the tree | high | M | **adopt** (P2, A3) |
| P13 | What triggered a cycle (`source`: setTimeout, click and so on) | no | no zone.js. The Timeline Events layer shows the click that came before | low | - | reject (R5) |

### Injector Tree tab (`devtools-tabs/injector-tree`, `backend injector-tree`)

| # | Angular feature | Have | Aurelia equivalent | Value | Effort | Decision |
|---|---|---|---|---|---|---|
| I1 | Two hierarchies, environment and element, drawn as graphs | part: the Services tab container tree | part: Aurelia has a single container hierarchy | low | - | reject the dual graph (R8). The tree exists |
| I2 | Highlight the resolution path from the selected injector to the root | no | yes: `container.parent` chain | med | S | adopt-later (A8) |
| I3 | Hide injectors without providers, hide framework injectors | yes: only containers with own registrations, App/Framework chips | yes | - | - | exists |
| I4 | Providers panel: token, type, multi, view provider, search by token or type (`injector-providers`) | yes: name, lifetime, origin, filter | yes | - | - | exists. A lifetime filter goes into A8 |
| I5 | Log a provider to the console (`logProvider` message) | no | yes, when the service is instantiated (`Resolver._state`) | med | S | **adopt** within A1 |
| I6 | "Where does key X resolve from component Y" | no | yes: walk `listRegistrations` up the chain without resolving | med | S | adopt-later (A8) |

### Router Tree tab (`devtools-tabs/router-tree`, `backend router-tree`)

| # | Angular feature | Have | Aurelia equivalent | Value | Effort | Decision |
|---|---|---|---|---|---|---|
| R-1 | Route config tree with active routes highlighted | yes | yes | - | - | exists |
| R-2 | Route search with next/previous | no | yes | med | S | **adopt** within A7 |
| R-3 | "Show full path" toggle | part: the detail has the final path | yes | low-med | S | **adopt** within A7 |
| R-4 | Detail: path or matcher, component or redirectTo, pathMatch, data, resolvers, guards, providers, title, runGuardsAndResolvers, active, auxiliary, lazy | part: path, final path, component, title, params, query, data | yes: `RouteConfig` has `id, path, title, redirectTo, caseSensitive, transitionPlan, viewport, data, routes, fallback, nav` (`router/src/route.ts:39-51`). Guards are the component hooks `canLoad/loading/loaded/canUnload/unloading` (`router/src/component-agent.ts:18-22`) and `@lifecycleHooks`. Lazy route factories landed in af62886 | med | S-M | **adopt** (P2, A7) |
| R-5 | View source on the component, guards and resolvers | part: Select in Components | yes: `inspect(definition.Type)` for the component, and for hook functions | med | S | **adopt** within A7 |
| R-6 | Navigate to a route | yes | yes | - | - | exists |

### Other tabs and shell

| # | Angular feature | Have | Aurelia equivalent | Value | Effort | Decision |
|---|---|---|---|---|---|---|
| H1 | Hydration overlays on the page (`backend hydration/hydration-overlays.ts`, setting `showHydrationOverlays`) | no | part: `aurelia.hydrate()` with an AOT definition and an SSR manifest is new (`runtime-html/src/aurelia.ts:89-128`, `templating/ssr.ts`). There is no public per-controller hydration or mismatch status | low today | M | reject (R1), revisit when SSR is common |
| H2 | Transfer State tab: key, type, size, value (`transfer-state`) | no | no equivalent service. The SSR manifest is framework-internal | low | - | reject (R2) |
| S1 | Settings: theme, component toggles, profiling toggles, active tab persisted, `chrome.storage` with versioned migrations (`settings.ts`, `settings_versions.ts`) | yes: theme, follow, highlight, buffer, synced live | yes | - | - | exists. A2, A3 and A10 each add one toggle |
| S2 | Info menu: framework version, extension version, guide/GitHub/issues links | no | Aurelia exposes no runtime version export (grep in `tmp/aurelia/packages/*/src`). The extension version is trivial | low | S | adopt-later (A13), extension version and links only |
| S3 | Docs-reference buttons next to concepts (`docs-ref-button`) | no | yes | low | S | reject (R9) |
| S4 | Multiple frames: iframe selector (`frame_manager.ts`, `enableFrameConnection`) | no | yes: apps in iframes, `inspectedWindow.eval(..., {frameURL})` | med | M | adopt-later (A14) |
| S5 | "Not detected / production build" diagnostics | yes: detection notices | yes | - | - | exists |
| S6 | Deep link to an instance id (`deep_link.ts`) | yes: cross-tab selection by id | yes | - | - | exists |
| S7 | Responsive split panes | yes | - | - | - | exists |
| S8 | Firefox and Safari shells (`docs/firefox.md`, `docs/safari.md`) | no | - | - | - | out of scope, as already decided in the roadmap |
| S9 | Mascot (`shared/angie`) | no | - | - | - | reject (R10) |

## 2. Candidate features, in priority order

Each candidate is a future openspec change. All of them work on the production fixture build, because e2e already serves `vite build && preview`. They read only names that survive mangling (capabilities §0.1), and they add no dependency.

### A1. `console-references` (P1, S)
Angular: `$ng0` and the "Log to console" actions. Selecting a component in either surface assigns its view-model to `$au0` in the page. The previous four selections shift to `$au1..$au4`. The hook defines these as getters on `window` that resolve through the `aui-N` WeakRef registry, and a detached component returns `undefined`. Property rows (inspector, Services state, Store state) get a "Log to console" action. It logs the live value through `console.log` in the page, so the Console shows it as an object you can expand and use.
Acceptance hints: after selecting `counter` and then `app`, `page.evaluate(() => [$au0?.constructor.name, $au1?.constructor.name])` returns the two classes. Re-selecting the same component does not duplicate it, and the capacity is 5 (unit test). The tree row shows `== $au0` on hover or selection. "Log to console" on `count` produces a page console message with the value. The globals are not defined when the opt-out flags are set. v1 works through `element.au.controller.viewModel`.

### A2. `performance-track` (P1, S-M)
Angular: `performance-track.ts`. A setting, "Show Aurelia in the Chrome Performance panel", off by default. While it is on, the hook emits `performance.measure` entries with `detail.devtools = { dataType: 'track-entry', track: 'Aurelia', color }`. It does this for custom element activate and deactivate (from the existing lifecycle patch), router navigations (start to end), store dispatches, and event-bus publishes as markers. The Chrome Performance panel then draws an "Aurelia" track as a flame chart next to the browser's own tracks. This gives us a real profiler view without building one, and it covers most of the deferred "Render/performance profiler" item.
Acceptance hints: with the setting on, after clicking the fixture counter, `performance.getEntriesByType('measure')` has an entry named `counter#activate` or the click handler, with `detail.devtools.track === 'Aurelia'`. With the setting off, the patched functions do no work beyond one flag check (unit test, same pattern as the Timeline). Marks are cleared after measuring, so they do not grow without bound. The setting is stored like the other settings and passed to the page through the hook.

### A3. `update-highlighting` (P2, M)
Angular: "Highlight components undergoing change detection" and the CD pills in the tree. A setting, "Flash components when their bindings update", off by default. While it is on, the hook patches `PropertyBinding.prototype.updateTarget` and `InterpolationBinding.prototype.updateTarget`. It reaches the prototypes through instances in `controller.bindings`, matched by `constructor.name` with the prototype fallback described in capabilities §0.1. It maps each binding to its owning controller through a WeakMap that is filled while the tree is walked. Updated components briefly flash a box in the existing closed-shadow-root overlay, coalesced per animation frame. The panel tree shows an `×N` update count per row while the setting is on. Clicking the count clears the counters.
Acceptance hints: clicking the counter `+` flashes `counter` only, not `app`. The overlay host's shadow root gets a box whose rect matches `counter`, and it is gone after 600 ms. The tree row for `counter` shows `×1`, then `×2`. With the setting off, the patched methods do one flag check and nothing else (unit test). The overlay never mutates page elements. 100 updates in one frame produce one box per component (unit test).
Note: this is the "binding-update tracing" the roadmap deferred for overhead. The gate is the setting flag, and it records counts only, without values.

### A4. `property-watch-and-break` (P1, S)
Angular: "Watch signal" and "Set breakpoint" in the signal details. Each property row of an observable view-model property gets "Watch" and "Break on change". Watch subscribes to `vm.$observers[prop]` and logs `[au] counter.count: 1 → 2` in the page console until it is toggled off or the component detaches. Break on change subscribes with a handler that runs `debugger`, so the debugger pauses in the page with the call stack of the write.
Acceptance hints: watch `count`, click `+`, and the page console gets one message with the old and new values. Toggling it off unsubscribes, so the observer's `subs` no longer holds the subscriber (unit test). Break is offered only when `$observers[prop]` exists, and it is otherwise disabled with the reason as its title. Detaching the component removes the subscriptions. The active watches show as a badge on the row and survive tree refreshes.

### A5. `reactivity-graph` (P2, M for the list, L for the graph)
Angular: the signal graph. For the selected component, the panel shows which template bindings, `@watch` watchers and computed getters depend on each view-model property, and what each computed getter reads. The hook builds this from `binding.obs.o` and `ComputedObserver.obs.o` (observers each binding reads) and each observer's `o`/`k` (object and key, stable through the namecache). The first version is an inspector section "Dependencies" with "used by" and "reads" lists and links to the binding expressions in the Template section. A hand-rolled SVG graph with upstream and downstream highlighting comes as a second step and reuses the same data.
Acceptance hints: on the fixture, `count` lists the interpolation `${count}` and any computed that reads it. A getter `double` lists `count` under reads. Observers on other objects (a service) show the object's class name. It works on the production build, with a unit test that reads `obs.o` and `o`/`k` from mangled-shaped fakes. A component without bindings shows "No reactive dependencies".

### A6. `profiler-tab` (adopt-later, L)
Angular: the Profiler tab. A Profiler tab in the panel records "frames": all lifecycle spans and binding updates (from A2 and A3) that run in one macrotask, closed by a `setTimeout(0)` after the first span. The UI shows frame bars (height = duration, 16 ms line, prev/next, Shift for a range), and per frame a flame graph (nested activate spans, colour by relative time, double-click zoom) and a sorted bar chart. A details pane shows the component, time per hook and the parent chain, and a duration filter (`>5ms`) is available. Profiles can be saved and imported as JSON. Everything is drawn in hand-rolled SVG with tokens from `tokens.css`.
Why later: A2 gives the flame chart in Chrome's own panel for a fraction of the cost. A3 gives the "who updates" signal. Build this only if users ask for an in-panel view after A2 and A3 ship.
Acceptance hints (for later): a recording around three counter clicks shows three frames, and the flame graph of the first frame has `counter` with a non-zero width. A saved profile reloads with the same frames. No charting library appears in `package.json`.

### A7. `router-route-details` (P2, S-M)
Angular: the router tree details and search. The route detail gains `id`, `redirectTo`, `viewport`, `transitionPlan`, `caseSensitive`, `nav`, `fallback`, a "lazy" marker for routes whose component is a factory or a promise, and "Hooks", meaning which of `canLoad/loading/loaded/canUnload/unloading` the component implements. Component and hook rows get "Open in Sources". The tree gets a search box with match count and next/previous, and a "Show full path" toggle.
Acceptance hints: the fixture's `/users/:id` route shows its viewport and the hooks it implements. A lazy fixture route shows `lazy` before activation. "Open in Sources" calls `inspect(...)` with the component class (eval-string unit test). Search `user` with Enter cycles through the matches.

### Adopt-later, small items (pull in when touching the area)
- **A8 `services-resolution-path`**: selecting a container highlights its chain to the root. Picking a registration name answers "resolved from which container for this component", walking `listRegistrations` up the chain and never calling `get`. Adds a lifetime filter.
- **A9 `tree-search-cycling`**: in the Components search, Enter and Shift+Enter cycle to the next and previous match, with an "n of m" counter.
- **A10 `hide-synthetic-rows`**: a setting that hides template controllers and synthetic views in the tree and reparents their children (Angular "Show comment nodes").
- **A11 `inspector-property-filter`**: a filter box over the inspector sections.
- **A12 `definition-metadata`**: a header expander with the custom element definition (`shadowOptions`, `containerless`, `capture`, `strict`, `aliases`, `dependencies`, `watches`).
- **A13 `about-menu`**: the extension version and links to the user guide and issues.
- **A14 `iframe-apps`**: detect Aurelia apps in same-origin and cross-origin iframes and pick the frame, using `inspectedWindow.eval` `frameURL`.

## 3. Rejected

| Id | Angular feature | Reason |
|---|---|---|
| R1 | Hydration overlays and hydration status in the tree | `aurelia.hydrate()` exists at af62886 but is new and AOT-only. Controllers expose no public hydrated, skipped or mismatched status, so the overlay would guess. Revisit when Aurelia SSR is in common use and exposes a status. |
| R2 | Transfer State tab | There is no Aurelia equivalent of `TransferState`. The SSR manifest is framework-internal. |
| R3 | OnPush debugging, the "Highlight only change detection" filter and CD strategy metadata | Aurelia has no change-detection pass or strategy. Updates are fine-grained per observer. A3 shows what actually updates. |
| R4 | `@defer` block view | Aurelia has no `@defer`. The `promise` template controller and lazy routes are covered by the Template section and A7. |
| R5 | Cycle source ("triggered by setTimeout") | Angular learns this from zone.js. Aurelia has no zone, and patching every async API is too invasive. The Timeline Events and Event bus layers show the preceding trigger. |
| R6 | Per-component "Injected services" with DI flags and a resolution path per dependency | Modern Aurelia code injects through `resolve()` in field initialisers, which leaves no metadata. A list built from `static inject` or paramtypes would be wrong by omission (the same reason "used by" was cut from services-tab). Revisit with a resolve-time tap. A8 answers the container-side question. |
| R7 | Tree map visualization | It duplicates the flame graph and bar chart with less readable labels in narrow panels. |
| R8 | Separate environment and element injector graphs | Aurelia has one container hierarchy, which the Services tab already shows. A d3-style node graph adds no information over the indented tree. |
| R9 | Docs-reference buttons | Low value, and the links rot. The user guide covers the concepts. |
| R10 | Mascot illustrations | Off-palette, and the design constraints use plain DevTools styling. |
| R11 | Search grammar `<element>[directive]` | Our badge-word search covers the cases, and a mini-parser is not worth the code. |
| - | d3 or any charting or graph-layout library | It breaks the "no heavy dependencies" rule. Graphs and charts are hand-rolled SVG. |
