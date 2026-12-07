# Roadmap: iteration 1 (Vue-DevTools-class features for Aurelia)

Owner: Project Owner. Inputs: `docs/team/aurelia-capabilities.md` (Inspector), `docs/team/design-constraints.md` (UI/UX), README.md, TODO.md, `src/sidebar`, `src/hook`.
Status: decided. Each feature id is the OpenSpec change name. Local only: no push, no PR, no publish.

## Architecture decision (UI placement)

Add a top-level **Aurelia** DevTools panel (`chrome.devtools.panels.create`, new `panel.html`) as the primary surface, with tabs Components, Timeline, Router, Services, Store. Keep the existing **Elements sidebar** as a quick `$0` inspector only (no tree split, no timeline), with an "Open in Aurelia panel" link. Both surfaces are Aurelia 2 apps from the same codebase and render the **same inspector custom element**, which is extracted from `sidebar-app`, not forked. The two surfaces share one token stylesheet and keep selection in sync through the existing background/devtools message bridge.

On the page side, a small **MAIN-world content script at `document_start`** (pre-hook) captures `au-started`/`au-stopped`, buffers early events and installs the Redux-DevTools shim. The existing `install.ts` hook attaches to it instead of being the first code in the page. Hook code relies only on members that survive production mangling: public Controller API, the namecache short names, `Resolver._state`, `constructor.name`, and DI lookup through interface `friendlyName`.

Why: one column cannot hold tree, inspector, timeline, router and store (see the audit in design-constraints §1). Global features belong in a global panel. Late injection through `inspectedWindow.eval` breaks detection, the router tap, listener patching and the store shim (capabilities §0.4, §12), so it has to be fixed first.

## What already exists (not re-specified)

The following already exist: the component tree via a DOM scan, the property inspector with edit, bindables, custom attributes, computed, DI, lifecycle, slots, template and bindings sections, expression evaluation, search dropdown, picker, follow-Elements selection, an in-inspector event timeline, export/import of debugging sessions, v1+v2 detection, light/dark themes, opt-out flags, and the `aurelia-devtools-panel-*` plugin event bridge. This iteration fixes or upgrades these and does not rebuild them.

## Features (in build order)

### 1. `main-world-early-hook` (P1)
Vue equivalent: `__VUE_DEVTOOLS_GLOBAL_HOOK__` injected before app boot.
Rationale: foundation for everything else. It fixes defects 1, 2, 3, 6 and 7 from capabilities §12: dead router tap, empty DI in prod, `[au-started]` selectors, late injection.
Acceptance:
- `manifest.json` has a content script with `"world": "MAIN"` and `run_at: "document_start"`. On the fixture page, `page.evaluate(() => !!window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__)` is true before any DevTools window is opened.
- The hook records every app from the `au-started` event: `hook.apps.length === 1` on the fixture, including when the fixture sets `refs.hideProp = true` (test variant via query flag).
- `detector.ts`, `contentscript.ts` and `devtools.ts` no longer use `[au-started]` attribute selectors. The extension icon switches to the coloured v2 icon on the fixture (existing detection e2e stays green).
- DI lookup by `friendlyName` returns the `IEventAggregator` instance on the fixture production build (`vite build && preview`, which is what e2e already serves). No code path reads `_resolvers`/`_resolver`.
- Opt-out flags (`__AURELIA_DEVTOOLS_DISABLED__`, meta, html attribute) still prevent hook installation (e2e asserts the hook global is absent).
- 244 existing unit tests still pass. New unit tests cover the DI-by-name helper and the event-buffer cap.

### 2. `aurelia-panel-shell` (P1)
Vue equivalent: the Vue DevTools top-level panel with feature tabs and split pane.
Rationale: the layout foundation for the Timeline, Router and Store tabs. It extracts the shared inspector.
Acceptance:
- DevTools shows an "Aurelia" panel. `chrome-extension://<id>/panel.html` loads in Playwright with a debug host (like `sidebar.html` today) and renders `role=tablist` with tabs Components, Timeline, Router, Services, Store. Left/Right arrows move between tabs, and `aria-selected` follows.
- Components tab: tree pane left and inspector right, separated by a `role=separator` splitter with `aria-valuenow`. Arrow keys resize it by 16px and Enter resets it. At pane width < 720px the layout stacks vertically, checked by resizing the viewport and asserting the layout changes through a container query.
- The inspector is one custom element used by both `sidebar.html` and `panel.html`. A Playwright check finds the same element tag in both.
- The Elements sidebar no longer renders the tree or timeline sections. It shows an "Open in Aurelia panel" link and still works at 200px width with no horizontal scroll (`scrollWidth <= clientWidth`).
- Every view has the state notices: detecting (after 300ms), not detected, disabled, empty and per-section error with Retry. One `aria-live=polite` region announces status.
- Both themes: with `.light` and with `.dark` on `<html>`, text tokens meet 4.5:1, asserted via computed colours in a unit test of the token values. `--text-faint` is fixed and the duplicated dark block is merged.
- Gear opens settings for follow selection, hover highlight on/off and theme override, persisted with try/catch-wrapped `localStorage`.

### 3. `controller-component-tree` (P1)
Vue equivalent: the Components tree plus inspector with live state editing.
Rationale: the core feature. Today's DOM scan misses containerless components, template controllers and shadow DOM, and live property watchers never attach (defects 4, 6 and 8).
Acceptance:
- The tree is built from `controller.children` and `$au` refs on elements **and comment nodes**, including shadow roots. On the fixture (extended with a containerless CE, an `if`/`repeat` and a shadow-DOM CE), each appears as a node in the panel tree with the correct parent.
- Node ids come from the `aui-N` WeakRef registry. Selection survives a refresh and a sibling insertion, and a removed selected node shows the "Component was detached" stale header.
- The tree follows the WAI-ARIA pattern: roving tabindex (exactly one `treeitem[tabindex="0"]`), Up/Down/Left/Right/Home/End, type-ahead, `aria-expanded`, `aria-level`, `aria-selected`.
- In the panel, search filters the tree in place: matches are marked, ancestors are kept and non-matches are hidden, with a 150ms debounce. Ctrl/Cmd+F focuses it. The sidebar search becomes `role=combobox` with `aria-activedescendant`.
- Live update: clicking the fixture counter's increment button updates the displayed `count` in the inspector within 500ms without manual refresh, using `vm.$observers[prop].subscribe`. Editing `count` in the inspector updates the page text, using `$observers[prop].setValue` when present.
- The tree updates when components are added or removed (toggle an `if` in the fixture) without a manual refresh.

### 4. `overlay-highlight-and-reveal` (P1)
Vue equivalent: hover-to-highlight, the component picker and "scroll to / open in editor (Sources)".
Rationale: high value, high feasibility, and it replaces the picker that mutates page CSS.
Acceptance:
- Hovering or keyboard-focusing a tree row, search result or timeline row with a target shows a fixed-position overlay in a closed shadow root on the page, with the component name and size. The page element's `className` is unchanged (asserted in Playwright).
- Containerless and synthetic components are highlighted through the `Range` bounding rect of `controller.nodes`, and the overlay box is non-zero for the fixture containerless CE.
- The overlay clears on mouseleave, on blur and when the panel hides. The settings toggle disables it.
- The picker uses the same overlay. Escape cancels, and click selects and focuses the tree row.
- Inspector actions: "Reveal in Elements" calls `inspect(host)` and "Open in Sources" calls `inspect(definition.Type)`. Unit tests assert the eval strings, and the hook exposes `getComponentType(id)`.

### 5. `app-timeline-tab` (P2)
Vue equivalent: the Timeline with layers for mouse/keyboard events, component events, lifecycle and router.
Rationale: there is already a timeline, but it sits at the wrong level and misses all listeners in practice (defect 5). Prototype patches are high feasibility.
Acceptance:
- The Timeline tab has record/clear buttons, a text filter and layer toggles for **Events** (template `ListenerBinding`), **Event bus** (`EventAggregator.publish`, every channel), **Lifecycle** (`Controller.prototype.activate/deactivate` with duration) and **Navigation**.
- With recording on, clicking the fixture counter button logs a `click` row whose target links to the `counter` component. Selecting the row shows type, target, payload and a component link that selects in the Components tab. This works on the production fixture build (no reliance on `_scope`).
- Patches come from prototypes reached through instances (`constructor.name`), not globals. When recording is off, the patched functions do no work beyond one flag check (unit test).
- The buffer is capped by the settings value (default 500), with the oldest entries dropped. Unit tests cover the cap.
- The Timeline section is removed from the per-component inspector.

### 6. `router-tab` (P2)
Vue equivalent: the Vue Router tab, with routes, current route and navigation history.
Rationale: High feasibility for `@aurelia/router`. The current route extraction guesses at v1-style props and the tap is dead.
Acceptance:
- The fixture gains `@aurelia/router` with 2–3 routes, one parameterised (`/users/:id`). The Router tab shows the route tree (`RouteNode`: path, params, query, component), with the active path marked, and a current-route header (`ICurrentRoute`: path, url, title).
- Navigating in the page updates the tab and logs `au:router:navigation-start/end/cancel/error` rows (also visible in the Timeline Navigation layer).
- Selecting a route shows params, queryParams, data, title and its component, with a link to select it in Components.
- A "Navigate" input calls `router.load(path)`. Entering `/users/2` changes the page URL (Playwright `expect(page).toHaveURL`).
- When no router is registered, the tab shows "No router registered" as an empty state, not an error. `router-direct` and v1 show "Not supported in this version".

### 7. `services-tab` (P2)
Vue equivalent: none built in (Angular DevTools' injector tree is the closest). Requested by the user.
Rationale: DI is central to Aurelia and the per-component "available services" list is flat, unordered and empty in prod (defect 3). One shared hook helper serves both surfaces.
Feasibility (verified in `kernel/src/di.ts`, `rollup-utils.mjs`): registrations come from the §0.3 resolver-map recipe (`$isResolver`). `_state` is reserved and readable. `_strategy` is mangled, so lifetime is read as `r._strategy ?? <the one own integer property 0-5>`. A singleton becomes strategy 0 (instance) after first resolve and keeps a non-null cached factory (own property holding an object with `construct`), which is how "instantiated singleton" is told apart from a registered instance. There is no module origin at runtime, so app vs framework is a heuristic: framework = key `friendlyName`/class name in a checked-in name list generated from `tmp/aurelia/packages` (`DI.createInterface` names and exported classes), or a string key starting `au:`. Everything else is app.
Acceptance:
- The hook exposes `listRegistrations(containerId)`. The per-component "available services" section uses the same helper (no second resolver walk; unit test). It works on the production fixture build.
- The fixture gains an app singleton, a transient, an instance registration and a component-level child-container registration. The Services tab, added to the panel `role=tablist`, shows a container tree (root, then the containers of components that own registrations, labelled with the component name) and, per container, a list of rows with name, lifetime (`singleton`/`transient`/`instance`/`callback`/`alias`/`array`) and an origin badge `app`/`framework`.
- The app singleton shows "not instantiated" before first use and "instantiated" after the fixture resolves it (Playwright clicks the button that uses it).
- Filter chips: App (default on), Framework (default off), Resources (`au:resource:*`, default off). Text filter matches names. The four fixture app registrations are visible with the defaults, and no `@aurelia/*` interface such as `IEventAggregator` is.
- Selecting an instantiated row shows its state in the shared property list (same element as the Components inspector, with expand and edit). A non-instantiated row shows "Not instantiated yet", and there is no "Instantiate" button (resolving has side effects).
- Selecting a component in Components and choosing "Show container" selects its container in the Services tab.
- v1 apps show "Not supported in this version".
Out of scope (v1): "used by" lists. Modern code injects through `resolve()` in field initialisers, which leaves no metadata, so a list built from `inject`/paramtypes would be wrong by omission. Revisit with a resolve-time tap. Also out: editing registrations and resolving on demand.

### 8. `state-store-tab` (P3)
Vue equivalent: the Pinia tab with state tree, action log and time travel.
Rationale: High feasibility through an `'after'` middleware and the Redux shim from feature 1. It depends on 1, 2 and 5, so it can slip to the next iteration without blocking anything.
Acceptance:
- The fixture gains `@aurelia/state` with one store and two actions. The Store tab lists stores (at least `default`), shows the current state as an expandable tree, and logs each dispatched action with the resulting state and a timestamp.
- Selecting an earlier action and choosing "Jump to state" restores that state in the page through the shim's `JUMP_TO_STATE`, which is visible in the page DOM. "Reset" restores the initial state.
- If a real Redux DevTools extension is present, the shim chains to it (unit test with a fake `__REDUX_DEVTOOLS_EXTENSION__`).
- If neither `@aurelia/state` nor store-v1 is present, the tab shows an empty state.

## Rejected or deferred

| Item | Decision | Reason |
|---|---|---|
| Open component in external editor | Reopened | No source-file metadata at runtime, so it depends on source maps. Now phase 2 of "Next: source navigation" below. |
| Render/performance profiler (flame chart) | Deferred | Medium feasibility, and the task-queue internals are mangled. Lifecycle durations in the Timeline give a first signal. Revisit with `performance.mark` once the timeline is stable. |
| Binding-update tracing ("why did this re-render") | Deferred | It patches hot paths (`PropertyBinding.updateTarget`) and needs a profiler-grade overhead budget. |
| i18n / validation / dialog custom inspector tabs | Done (round 6) | Delivered as built-in plugins on the plugin API (`plugin-api-v2`), Aurelia 2 only. |
| Plugin API v2 (timeline layers, custom inspector sections, `AppTask` package) | Done (round 6), in part | Custom panels and inspector sections shipped as `plugin-api-v2`; Timeline layers and an npm package are still deferred. |
| Store tab for store-v1 / aurelia-store v1 | Done | Shipped in deferred round 2 (`7aeb5c8`): action log, state and time travel through the Redux DevTools shim. |
| Aurelia v1 parity for new tabs (Router/Store/Timeline) | Deferred | The v1 notes come from memory and were not verified. v1 keeps today's tree and inspector. New tabs show "Not supported in this version". |
| `router-direct` support in the Router tab | Deferred | Medium feasibility, a less structured config, and declining use. |
| Tree virtualisation (>500 rows) | Done (round 6) | It is needed for large apps but is not a blocker. Roving tabindex and in-place filter come first. It will be tracked as a follow-up in `controller-component-tree`. |
| Firefox / Edge ports, Vitest migration, CI | Out of scope | These are not user-facing DevTools features (TODO.md). |
| Export/import sessions | Exists | Already shipped and not re-specified. |

## Dependencies

`main-world-early-hook` -> `controller-component-tree`, `app-timeline-tab`, `router-tab`, `services-tab`, `state-store-tab`.
`aurelia-panel-shell` -> `controller-component-tree` (UI parts), `overlay-highlight-and-reveal`, `app-timeline-tab`, `router-tab`, `services-tab`, `state-store-tab`.
`controller-component-tree` -> `services-tab` (container ids, property list, "Show container").
Features 1 and 2 can be built in parallel.

## Test notes

- The e2e fixture is served as a **production build** (`vite build && vite preview`, `e2e/playwright.config.ts`), so mangling-safety is exercised by default.
- Panel UI tests load `panel.html` directly with a debug host, as `sidebar.spec.ts` does today. Hook tests use `page.evaluate` on the fixture page.
- Fixture additions needed: a containerless CE, `if`/`repeat`, a shadow-DOM CE, `@aurelia/router` routes, an `@aurelia/state` store, and app DI registrations (singleton, transient, instance, component-level).

## Next: inspired by Angular DevTools

Full analysis, feature matrix and rejections: [angular-devtools-analysis.md](angular-devtools-analysis.md). Each id is the future OpenSpec change name. Build order:

1. `console-references` (P1, S): `$au0..$au4` for recent selections, plus "Log to console" on property, service and state rows.
2. `property-watch-and-break` (P1, S): per-property "Watch" (console log of changes) and "Break on change" through `$observers[prop].subscribe`.
3. `performance-track` (P1, S-M): an opt-in "Aurelia" track in the Chrome Performance panel through `performance.measure` with `detail.devtools`. It covers most of the deferred render profiler.
4. `update-highlighting` (P2, M): an opt-in flash on components whose bindings update, plus `×N` update counts in the tree. Gated by the setting, the way the deferred binding-update tracing was meant to be.
5. `router-route-details` (P2, S-M): route config fields, lazy marker, component router hooks, Open in Sources, route search and a full-path toggle.
6. `reactivity-graph` (P2, M): "used by" and "reads" per property and getter, built from `obs.o`. The SVG graph comes later.

Adopt-later: `profiler-tab` (hand-rolled flame graph and bar chart, after 3 and 4), `services-resolution-path`, `tree-search-cycling`, `hide-synthetic-rows`, `inspector-property-filter`, `definition-metadata`, `about-menu`, `iframe-apps`. Rejected: hydration overlay and Transfer State, OnPush/CD-strategy views, `@defer` view, cycle source, per-dependency DI flags, tree map, dual injector graphs.

## Next: message bus listeners

Full analysis, mechanism list and rejections: [message-bus-analysis.md](message-bus-analysis.md).

7. `message-bus-tab` (P2, M): a "Messaging" panel tab listing, per app, the `IEventAggregator` channels and message types with their subscribers (name, Open in Sources, empty channels dimmed to expose leaks, framework `au:`/`i18n:` channels behind a toggle) and the `ISignaler` signals with their listening bindings, owning component and a Dispatch button. Aurelia 2 only. It reads public fields (`eventLookup`, `messageHandlers`, `signals`) and shares the binding-to-controller map with `update-highlighting`.

Adopt-later: `@aurelia/state` subscriber count in the Store tab, Aurelia 1 `EventAggregator`/`BindingSignaler`, publishing a test message with a JSON payload. Rejected here: `@watch` and observer subscribers (owned by `reactivity-graph`), DOM listener bindings (already in the inspector Template section and the Timeline), lifecycle hooks and app tasks (not a bus).

## Next: source navigation

User feedback: in the Messaging tab, double-clicking a subscriber opens Sources, but it shows compiled code with no reference to the original class. Asked: "add to roadmap if fixable (link to project sources on hard drive maybe?)".

Verdict: **fixable, and mostly not by the extension.** Every Open in Sources action calls the Command Line API `inspect(fn)` (`src/sidebar/sidebar-debug-host.ts`). For a function, DevTools fetches the target function's location and reveals it through its `Revealer` (`RuntimeModel.inspectRequested`, [devtools-frontend](https://github.com/ChromeDevTools/devtools-frontend/blob/main/front_end/core/sdk/RuntimeModel.ts)), and DevTools maps generated locations to original sources whenever a source map is loaded ([Chrome: source maps](https://developer.chrome.com/docs/devtools/javascript/source-maps)). The user saw the bundle because the inspected build ships no source map: Vite's `build.sourcemap` defaults to `false` ([Vite build options](https://vite.dev/config/build-options)), and our fixture is served as a production build. Nothing the extension does can recover an original class from minified code without a map.

Options weighed:

| Option | What it gives | Extension work | Verdict |
|---|---|---|---|
| (a) Source maps in the app | Open in Sources lands on the original `.ts` class and method, for every tab, through the existing `inspect()` call | none in product code; fixture `build.sourcemap: true` (in progress in parallel), a CDP probe that asserts the opened file and line, and user-guide text | **adopt now** (phase 1) |
| (b) Chrome Automatic Workspace Folders | DevTools maps Sources to the project folder on disk and edits persist. The dev server serves `/.well-known/appspecific/com.chrome.devtools.json` with `workspace.root` (absolute path) and `workspace.uuid`; Chrome M135+, localhost origins only ([devtools-frontend docs](https://chromium.googlesource.com/devtools/devtools-frontend/+/main/docs/ecosystem/automatic_workspace_folders.md), [Chrome: automatic workspaces](https://developer.chrome.com/docs/devtools/automatic-workspaces)). For Vite, the `vite-plugin-devtools-json` plugin serves the file ([npm](https://npmjs.com/package/vite-plugin-devtools-json)) | none; it is app-side configuration. Document it, do not add the plugin to the fixture (no new dependencies) | **document** in phase 1 |
| (c) "Open in editor" links | Jump to the file and line in the user's editor. VS Code documents `vscode://file/{full path}:line:column` ([VS Code CLI](https://code.visualstudio.com/docs/configure/command-line)). JetBrains has no documented stable URL: `localhost:63342/api/file/...` needs the IDE Remote Control plugin and "Allow unsigned requests" (forum reports only, [JetBrains support](https://intellij-support.jetbrains.com/hc/en-us/community/posts/12555740233618/comments/12594788613138)), so it would be a user-supplied URL template | M-L: (1) find the generated location of a function without `chrome.debugger` (no debugger permission): match `fn.toString()` against script contents from `chrome.devtools.inspectedWindow.getResources()`; (2) fetch the script's source map and decode it (hand-rolled VLQ, no dependency); (3) join the original path with a user-configured project root and an editor URL template (VS Code preset plus custom). `chrome.devtools.panels.openResource(url, line, column)` ([Chrome API](https://developer.chrome.com/docs/extensions/reference/api/devtools/panels)) can also open the original source URL in Sources directly | **later** (phase 2), only after phase 1 is verified and a user asks for editor jumps |
| (d) Aurelia-specific hints | Guess the file from the custom element name (`user-detail` -> `user-detail.ts`) or search source-map `sources` for it | S on top of (c), but a guess: names collide and minified builds lose class names | **fold into phase 2** as a fallback when (c) cannot match a function, never on its own |

`source-navigation` (P2):
- **Phase 1** (S-M, adopt-next, first item of the deferred batch below). Fixture ships source maps; a new CDP probe in `e2e/helpers/devtools-cdp.ts` reads the file URL and line the Sources panel opened and asserts the original file for Messaging, Router and Components Open in Sources (this also closes the router-route-details backlog item). User guide: a Troubleshooting entry "Open in Sources shows compiled code" covering `build.sourcemap`, the DevTools "JavaScript source maps" setting, and Workspace folders. Product UI: at most a short hint linking that entry.
- **Phase 2** (M-L, later). "Open in editor" with a setting for project root and editor URL template, source-map resolution in the devtools page, (d) as the fallback.
- Risks: production apps often ship no maps or `hidden` maps, so phase 1 helps only dev and staging builds; `fn.toString()` matching fails for functions built at runtime and for identical bodies; editor URL schemes are user-configured and can open arbitrary local paths, so phase 2 links only to paths under the configured root; Workspace folders work on localhost only.

## Next: deferred batch

Every deferred, adopt-later and rejected-for-now item, triaged with value, effort, risk and a decision: [deferred-analysis.md](deferred-analysis.md). Build order:

1. `source-navigation` phase 1 (S-M)
2. `sidebar-search-controller-tree` (S-M)
3. `tree-search-cycling` (S)
4. `inspector-property-filter` (S)
5. `message-bus-publish` (S)
6. `maintenance-sweep` (S)

Dropped and "later" items with their promotion triggers are listed in that file.

## Next: feedback round 3

Full plan with designs and acceptance criteria: [feedback-round-3.md](feedback-round-3.md). Build order:

1. Groups in parallel: A inspector and UI polish (F1 expanded-value previews and JSON copy, F2 DevTools-style filter field, F5 Store newest on top, F10 live theme changes, F12 Router toolbar, F13 binding targets, F14 font size); B DevTools integration (F3 Console hint, F4 page-load and redirect navigation, F8 Alt+[ / Alt+] tab cycling); C Messaging redesign around a live message log (F6) with real subscriber sources (F9); D fixtures (F11 DI modes, F16 webpack Aurelia 1 fixture).
2. E Aurelia 1 support after D: Messaging, Services, Router, observer-based live values (F15).
3. F Antora user docs with screenshots after A-E (F7).

Deferred: filter regex toggle, switching to the Console (no extension API), v1 containerless tree, `aurelia-store`, subscription-to-component ownership.

## Next: deferred round 2

Decided 2026-12-04 by the Project Owner after the user said "proceed with deferred". Sources: `backlog.md`, the "deferred batch" above, `deferred-analysis.md`, `feedback-round-3.md` and the leftovers named in the request. Local only: no push, no PR, no publish. Rules per group: TDD for product code; `bun test`, `bun run lint` and `bun run build` green; e2e for the touched tab green; `openspec/specs/*`, `docs/user-guide.md` and the Antora pages updated in the same commit group as the behaviour; no new dependencies in the extension's `package.json`.

Already done, dropped from the list: the Console drawer after a log (`2232962`), the page-load redirect (`912b371`), Alt+[ / Alt+] tab cycling, minified marking in the Services tab (`254bbff`), fixture source maps and the Messaging source-file probe (`a34f37f`, `4329d26`), the v2 fixture on bun (`bab4df4`), the `globalThis.Aurelia.ListenerBinding` lookup (already gone from `src/hook`).
Still rejected (no new facts): render profiler, `router-direct`, `@aurelia/state` subscriber count, naming router subscribers, creating observers for Watch/Break, owning component of a subscription.

Ordered by user value. Groups run one after the other; each is about a day.

### GROUP 1: find things in the tree and the inspector

1. `sidebar-search-controller-tree`. The Elements-pane "Find component" search reads the controller tree (`getComponentTreeV2`, as the panel does) on Aurelia 2, so containerless (`plain-note`) and shadow-DOM (`shadow-child`) components are found, highlighted and selectable. Aurelia 1 keeps the DOM scan. Combobox, keyboard and 200px layout unchanged. Option badges `containerless` and `#shadow`, as in the panel tree.
   Acceptance: unit (debug host) returns both components from a fake V2 tree; e2e sidebar search for `plain` lists `plain-note`, Enter selects it and the inspector shows it; no horizontal scroll at 200px. Remove "The Elements-pane search does not find containerless components…" from Known limitations in the guide and the Antora troubleshooting page.
2. `tree-search-cycling`. Components tab "Find component": Enter goes to the next match after the focused one and wraps, Shift+Enter to the previous, using `nextMatch` from `tree-search.ts` like Find route. While text is non-empty the field shows `2 of 5` (first number only below 320px, as in Router) and ↑ ↓ buttons with `aria-label` "Previous match" / "Next match" and titles "Previous match (Shift+Enter)" / "Next match (Enter)"; with no matches it shows `0 of 0` and the buttons are `aria-disabled`. Each step announces "Match 2 of 5: user-card". The in-place filter is unchanged.
   Acceptance: unit: three matches, Enter ×3 cycles 1→2→3, a fourth Enter wraps to 1, Shift+Enter from 1 goes to 3; empty search renders no steppers; e2e on the fixture: typing `card` and pressing Enter twice focuses the second match.
3. `inspector-property-filter`. A filter field at the top of the inspector, in the panel and in the Elements pane: placeholder "Filter", `aria-label` "Filter properties", the shared `.search-input` look. It narrows rows by property name (case-insensitive substring) in Bindables, Properties, Computed and the other property sections; section headers show `n of m`; empty sections hide; names only, collapsed objects are not searched. Escape clears it; Ctrl/Cmd+F focuses it while focus is inside the inspector (the tree search keeps Ctrl+F when focus is in the tree). The filter resets when the selected component changes. No match at all: `No properties match "foo".` with a "Clear filter" text button.
   Acceptance: unit (inspector-view fixture): `val` keeps `value` and hides `label`, header shows `1 of 2`; a section with no match is hidden; Escape clears; switching components clears; e2e in the panel on `counter`.

### GROUP 2: messaging, router and services details

4. `message-bus-publish`. Messaging tab, Subscribers sub-tab: a channel's detail gets a "Publish…" button (`aria-label` "Publish a message on <channel>"). It opens an inline editor: label "Payload (JSON)", a textarea prefilled with `{}`, buttons "Publish" and "Cancel". Invalid JSON shows "Invalid JSON: <parser message>" under the field and sends nothing. Publish calls `ea.publish(channel, payload)` in the page, Aurelia 2 and Aurelia 1; the entry appears in Messages like any other publish. Ctrl+Enter in the textarea publishes; no single-key shortcut. Message-class rows get no Publish button (constructing an app class is not safe to guess). Framework `au:` channels get it with the note "This channel belongs to Aurelia. Publishing can change app state.".
   Acceptance: unit (hook): `publishMessage(channel, json)` calls the root EA's `publish` with the parsed payload, rejects invalid JSON without calling it, works with a v1-shaped EA; unit (tab): the invalid-JSON message, Ctrl+Enter; e2e v2: publish `{"value": 42}` on `counter:changed`, Messages shows a row with `{value: 42}` and 1 subscriber; same on the v1 fixture.
5. In-app redirect marker (F4 remainder). When an in-app navigation starts on one path and ends on another (link to `/old-users` ending on `/users/1`), the Timeline navigation-end row reads "Navigation end /users/1 (redirected from /old-users)" with the `redirect` badge, and the Router History entry gets the extra "redirected from /old-users", the same text page-load rows use. Match start and end by navigation id, else by the previous start. Aurelia 1: marked when `router:navigation:complete` carries a different fragment than the processing event; otherwise not marked, stated in the Aurelia 1 limitations table.
   Acceptance: unit (hook timeline and router tap) with start `/old-users`, end `/users/1`; e2e v2: following an in-app link to `/old-users` shows "redirected from /old-users" in Timeline and Router History.
6. Minified names in the inspector's Available services. `AvailableService` gets `minified?: true`, set by the same `className()` rule as the Services tab (`src/hook/services.ts`). The row shows " (minified)" after the name in the muted `services-minified` style, name title "Class names are minified in production builds".
   Acceptance: unit (hook): a 2-letter class key without a `$au` name is `minified`, a resource class with a definition name is not; unit (inspector-view) shows the suffix; e2e on the production v2 fixture: the minified class key row has it.
7. `source-navigation` phase 1 remainder. Move `expectAppSource` from `e2e/tests/messaging-devtools.spec.ts` into `e2e/helpers/devtools-cdp.ts` and assert that Open in Sources lands on `user-detail.ts` from the Router tab and on the class file from the Components inspector, never the bundle or `@aurelia/*`. Add the troubleshooting entry "Open in Sources shows compiled code" to the guide and Antora: ship source maps (Vite `build.sourcemap: true`, webpack `devtool: 'source-map'`), keep the DevTools "JavaScript source maps" setting on, optionally Automatic Workspace Folders to edit files on disk (localhost, Chrome 135+). No product UI change. Closes the router-route-details "Open in Sources does not check the file or line" backlog item.

### GROUP 3: Aurelia 1 containerless components

8. List containerless components in the Aurelia 1 tree. Build the v1 tree by walking controllers (`View.controllers` and each controller's `view.children`) from the app root instead of the DOM scan, keeping the scan as fallback when the walk finds no root. Containerless rows get the `containerless` badge; highlight uses the view's first-to-last node range like v2 synthetic rows; ids stay stable so `$auN` keeps working. The guide row "Containerless components are not listed" becomes "listed and marked `containerless`"; shadow-DOM wording unchanged.
   Acceptance: unit with v1-shaped fake views (a containerless element inside a repeat); e2e v1 fixture: the containerless static badge is in the Components tree, selecting it fills the inspector, hovering highlights it; the existing `aurelia1-*` specs stay green.

### GROUP 4: filter regex toggle and maintenance

9. Filter regex toggle (F2). A `.*` toggle inside the filter field of Timeline, Messaging (Messages and Subscribers) and Services; Components "Find component" and Router "Find route" stay plain because they step through matches. `aria-label` and title "Use regular expression", `aria-pressed`. Case-insensitive. An invalid pattern sets `aria-invalid`, shows the error border with title "Invalid regular expression" and hides no rows. The toggle state is per tab in `localStorage` (`au-devtools.filter-regex.<tab>`, wrapped in try/catch). One shared matcher helper.
   Acceptance: unit (helper): substring vs regex, an invalid pattern keeps all rows; unit per tab: `counter|wizard` with the toggle on keeps both channels; e2e on the Timeline filter.
10. `maintenance-sweep`, no user-facing change, one commit each: drop the stale `devtools-background.html` web-accessible resource from `manifest.json`; narrow `Property.expandedValue` to `{ properties: Property[] }`; extend `bun run lint` to `e2e/` and fix what it reports at zero warnings; switch the v2 Playwright `webServer` commands from `npm run …` to `bun run …` and the e2e docs with them.

### Ask user

- **`aurelia-store` for Aurelia 1.** Done: the user approved `aurelia-store` and `rxjs` in the Aurelia 1 fixture. The hook finds the v1 `Store` in the app container, logs actions with an after middleware and time travels through the connection the store makes to the Redux DevTools shim (`7aeb5c8`).
- **Larger "later" items** stay later unless the user names one: tree virtualisation with `hide-synthetic-rows`, `profiler-tab`, Plugin API v2 with i18n/validation/dialog sections, `iframe-apps`, child-container event aggregators, open-in-editor (source-navigation phase 2), the SVG reactivity graph, Watch on nested paths and getters, live Map/Set updates, `services-resolution-path`, `definition-metadata`, `about-menu`, the tree row following the picker pointer. Answered 2026-12-04 ("proceed with deferred"): planned in "Next: deferred round 3" below and the next-round list in `backlog.md`.
- **Manual QA pass** through every "Manual check" in `backlog.md` needs a person in real Chrome; not a developer group.

## Next: deferred round 3 (deferred items and competitive ideas)

Status: shipped (`19adab7`..`c4536f5`) and QA-verified. Changes from the plan: no "Hide synthetic views" checkbox (the hook already folds synthetic views into their parent), the `⋯` menu shows in every layout, and the fixture's broken widget throws in `binding` instead of rejecting.

Decided 2026-12-04 by the Project Owner after the user said "proceed with deferred, check dev tools of other frameworks for further ideas". This approves the "later" items of deferred round 2 and adds the best ideas from [competitive-research.md](competitive-research.md). Local only: no push, no PR, no publish. Rules per group as in round 2: TDD for product code; `bun test`, `bun run lint` and `bun run build` green; e2e for the touched tab green; `openspec/specs/*`, `docs/user-guide.md` and the Antora pages updated in the same commit group as the behaviour; no new dependencies in the extension's `package.json`; no `chrome.debugger` permission.

Already done, so not in the list: Store for `aurelia-store` (`7aeb5c8`), filter regex toggle (`9779c19`), Aurelia 1 containerless tree (`2e777a0`) and the rest of round 2. Still rejected (no new facts): render profiler as its own item, `router-direct`, `@aurelia/state` subscriber count, naming router subscribers, creating observers for Watch/Break, owning component of a subscription, R1-R9 of the Angular analysis. Newly rejected: Redux skip/reorder (see the research file).

Ordered by user value per effort. Groups run one after the other; each is about a day. Everything else is the ordered list "deferred-round-3: next round" in `backlog.md`.

### GROUP 1: Store diff, dispatch, export and import

1. **State diff per action.** The Store detail pane gets a "Changes" section above the state, collapsible like "Action payload" and open by default. It lists the paths the selected action changed against the previous kept state, one row each: `+ items[2]` (added), `− user.token` (removed), `~ counter 1 → 2` (changed); path in monospace, the sign with `aria-label` "added" / "removed" / "changed", values as short previews like the state tree. Each log row shows a muted `3 changes` after the label (title "3 state paths changed"); zero is not shown. Texts: no change "No state change"; previous state not kept "Changes unavailable: the previous state was not kept."; the first row (`@init`, `@attached`) has no section. A pure hand-written JSON diff in `src/shared/` (objects by key, arrays by index), capped at 200 paths, then "and 34 more".
   Acceptance: unit (diff helper): added, removed, changed, nested, array index, identical states, the cap; unit (store tab): section and row count render, the not-kept text; e2e v2: click the fixture's increment, select the `increment` row, Changes shows `~ counter` with old and new value; e2e v1: `addTodo` shows `+ todos[n]`.
2. **Dispatch an action.** A "Dispatch…" text button in the action log toolbar (`aria-label` "Dispatch an action", title "Dispatch an action to the selected store"). It opens an inline editor in the style of Messaging "Publish…". `@aurelia/state`: label "Action (JSON)", textarea prefilled `{ "type": "" }`. `aurelia-store`: a select "Action" with the registered action names and a textarea "Arguments (JSON array)" prefilled `[]`. Buttons "Dispatch" and "Cancel"; Ctrl/Cmd+Enter dispatches; no single-key shortcut. Invalid JSON: "Invalid JSON: <parser message>" under the field, nothing sent. A throwing or unknown action: "Dispatch failed: <message>". The action appears in the log like any other. Reuse the Publish editor markup and styles; extract a shared element only if both copies would be identical.
   Acceptance: unit (hook): v2 calls `store.dispatch` with the parsed object; v1 calls `dispatch(name, ...args)`; invalid JSON calls nothing; unit (tab): invalid-JSON text, Ctrl+Enter; e2e v2 `{ "type": "increment" }` and v1 `addTodo` add a log row and change the page.
3. **Export and import state.** Detail pane toolbar, next to "Jump to state": "Export" (title "Download the shown state as JSON") saves `<store>-state.json` from the panel through a Blob link; "Import…" (title "Replace the store state with JSON") opens the same editor with label "State (JSON)", prefilled with the shown state, buttons "Apply" and "Cancel". Apply uses the existing Jump to state path (shim `JUMP_TO_STATE` for `@aurelia/state`, the Redux connection for `aurelia-store`), so the same JSON limits apply and the guide says so. Disabled with the Jump reason as title when time travel is unavailable.
   Acceptance: unit: Apply sends the parsed state through the jump command, invalid JSON sends nothing; e2e v2: import a state with `counter: 5` and the page shows 5; export file name and content asserted through the download event.
4. **Filter actions.** A filter field above the log: placeholder "Filter actions", the shared filter look and `.*` toggle (`au-devtools.filter-regex.store`), plus a toggle "Hide matching" (`aria-pressed`, title "Hide matching actions instead of showing only them"). It changes what is shown, not what is recorded; the first row always stays. Ctrl+K "Clear action log" is unchanged.
   Acceptance: unit: `increment` shows only increment rows, "Hide matching" hides them, an invalid pattern hides nothing; e2e v2 once.

### GROUP 2: Errors

5. **Record errors in the hook.** From hook install, on Aurelia 1 and 2: `window` `error` and `unhandledrejection` (passive listeners, never `preventDefault`), router navigation errors from the existing router taps, and on Aurelia 2 throws and rejections of `Controller` `activate`/`deactivate` through the existing lifecycle wrapper, which then also runs when the Lifecycle layer is off. The wrapper returns the original promise and rethrows the original error; the app sees no difference. Each entry: time, message, `AURnnnn` code when the message has one, stack, source (`error`, `promise`, `lifecycle`, `navigation`), component id and name when known, and a docs URL only when the message itself contains one (R9 stands). Ring buffer of 200.
6. **Show them.** Timeline: a fifth layer chip "Errors" (tag `ERR`, hint "uncaught errors, failed lifecycle hooks and navigations"), enabled on Aurelia 1; rows use the `--error` token; the detail shows message, code, the docs link when present, the stack, "Open in Sources" for the top app frame (reusing the stack-to-`openResource` code) and the component link. Components tree: a red `!N` badge on the row of a component with errors (`aria-label` "N errors", title "N errors. Select to see them"), shown even when the Timeline is not recording. Inspector (both surfaces): an "Errors" section listing the component's errors newest first with time, message and Open in Sources, and a "Clear errors" text button. Errors without a component appear in the Timeline only.
   Acceptance: unit (hook): an `attaching` that throws and a `binding` that rejects record an error with the component id and code, and the original rejection still reaches the caller; a window `error` event is recorded; unit (timeline chips, tree badge, inspector section); e2e v2: the fixture gets a "Break widget" toggle that shows a component whose `binding` rejects with `new Error('AUR0000: fixture failure')`, and a "Throw" button whose click handler throws; the Errors chip shows 2, the widget row shows `!1`, its inspector Errors section lists the message; e2e v1: the "Throw" button records one error. Guide and Antora: "Errors" in the Timeline and Components pages.

### GROUP 3: Record from startup and test routes

7. **Reload and record.** A Timeline toolbar button "Reload and record" (title "Reload the page and record from the start"). It calls `chrome.devtools.inspectedWindow.reload({ injectedScript })` with the hook source plus a flag that starts recording in the hook before any page script runs (the Timeline layers that are on, the Store log, message recording). The second injection after navigation (`devtools.ts`) must find the existing hook and not patch twice. The hook must do nothing in frames without Aurelia. The Store log then starts with the app's first state instead of `@attached`, and subscriptions made at startup get their subscribe site. Shortcut Ctrl+Shift+E only if a CDP check shows DevTools does not take it inside the panel; otherwise none. The prehook is not touched (4096-byte budget). Guide limits for events before Record, `@attached` and Messaging subscribe sites get "or use Reload and record in the Timeline"; the Performance track limit stays unless the real-DevTools check shows the first activation measured.
   Acceptance: unit: the armed flag starts recording on install; installing twice patches once; e2e-cdp (`e2e/helpers/devtools-cdp.ts`): on the v2 fixture, Reload and record shows the root `activate` Lifecycle row and the initial route's Navigation row without pressing Record, and the Store's first row is not `@attached`; on the v1 fixture, the initial route's Navigation row.
8. **Test a path without navigating.** Router tab Navigate field: Shift+Enter or a "Test" text button (`aria-label` "Test path without navigating", title "Show which route matches this path without navigating (Shift+Enter)"). A result line under the field: "Matches `users/:id` · id = 2 · query tab = info", "Redirects to `/users/1`", or "No route matches /foo" (plus "Falls back to `<fallback>`" when one is configured). The matched route row in Routes is selected and scrolled into view with the Find route match style. Aurelia 2: the root route context's recognizer; Aurelia 1: the app router's recognizer, then the child router for the rest of the path. It never calls `load`, `navigate` or a hook; History gains no entry. Start with a short spike that confirms both recognizer calls against the Aurelia sources and records them in `docs/team/aurelia-capabilities.md`.
   Acceptance: unit (hook, fake recognizers): `/users/2` gives route `users/:id` and `{ id: '2' }`, an unknown path gives no match, a redirect gives its target; e2e v2 and v1: test `/users/2`, the result line shows, the page URL and History stay unchanged.

### GROUP 4: Tree and inspector polish from the deferred list

9. **`hide-synthetic-rows`.** Settings popover, new group "Components tree" with checkboxes "Hide template controllers (if, repeat, with…)", "Hide synthetic views", "Hide custom attributes", "Hide framework elements (au-viewport, au-compose, au-slot)", all off by default, stored through `src/sidebar/preferences.ts`. Children of hidden rows move up to the nearest shown ancestor; `aria-level`, roving tabindex, keyboard and the in-place filter follow the shown rows. When the selected component is hidden by a setting, the tree shows "The selected component is hidden by a tree setting." above the rows and the inspector still shows it. The Elements-pane search is not affected.
   Acceptance: unit (tree model): hiding template controllers reparents a `repeat` child and fixes `aria-level`; Down/Up skip hidden rows; the notice text; e2e v2: with "Hide template controllers" the `if` row is gone and its child sits one level higher.
10. **Tree row follows the picker pointer.** While picking, the overlay's hovered component is pushed to the panel; its tree row gets the hover background and is scrolled into view with `block: 'nearest'`; it clears on pick, Escape and page reload. Remove the matching Known limitations line.
    Acceptance: unit (push throttled to one per animation frame, cleared on stop); e2e v2: hovering `counter` during picking gives its row the hover class.
11. **`definition-metadata`.** An inspector section "Definition", collapsed by default: Name, Aliases, Containerless, Shadow DOM (`open` / `closed` / `none`), Has slots, Capture, Dependencies (count, names in the title), Watches (count). Aurelia 1: Name, Containerless, Shadow DOM from the behavior resource. Only public definition fields; anything missing shows "–".
    Acceptance: unit (hook) for a v2 definition with aliases and a v1 behavior; e2e v2 on `user-card`.
12. **`about-menu`.** The settings popover ends with a muted line "Aurelia DevTools 2.0.0" from `chrome.runtime.getManifest().version`, and "Aurelia 2 on this page" (or 1) from the detected version. No external links (R9).
    Acceptance: unit (popover renders the manifest version from the `chrome` mock).
13. **Scroll into view.** Inspector `⋯` menu item "Scroll into view" (no shortcut), both surfaces, v1 and v2: `scrollIntoView({ block: 'nearest', inline: 'nearest' })` on the host, or on the first rendered node for containerless components and template controllers (the overlay's node range). Hover highlighting still never scrolls.
    Acceptance: unit (hook picks the first node of a containerless range); e2e v2: with the page scrolled so `user-card` is out of view, the item brings its host into the viewport.

### ASK USER

- "This round does not build `profiler-tab`, the SVG reactivity graph, Plugin API v2 with i18n/validation/dialog sections, open-in-editor, tree virtualisation or `iframe-apps`; they sit at the end of the next-round list in `backlog.md`. Should any of them move ahead of the competitive ideas there?" Answered 2026-12-04: the user chose all six, in the order of "Next: round 6" below.
- "The command palette (next round #24) needs a key. Ctrl/Cmd+K is the Store's 'Clear action log' and Ctrl+Shift+P is DevTools' own menu. Which do you want: Ctrl/Cmd+Shift+K inside the Aurelia panel, a toolbar button only, or no palette?"
- The manual QA pass through every "Manual check" in `backlog.md` still needs a person in real Chrome; not a developer group.

## Next: round 6

Decided 2026-12-04 by the Project Owner with the Architect. The user chose these six items, in this build order. Architecture decisions: `architecture.md` §12 (R6-1 to R6-6). Each item is one OpenSpec change under `openspec/changes/<id>/` with `proposal.md`, `design.md`, delta specs and TDD `tasks.md`; the specs there are the binding acceptance criteria, the summaries below are for planning. Each item is sized for one developer in one session.

Rules per item, as in rounds 2 and 3: TDD for product code; `bun test`, `bun run lint` (zero warnings) and `bun run build` green; e2e for the touched tab green (headless); `openspec/specs/*`, `docs/user-guide.md` and the Antora pages updated in the same commit group as the behaviour; no new dependency in the extension's `package.json`; no new manifest permission (none of the six needs one); no `chrome.debugger`. Fixtures add packages only where noted. Local only: no push, no PR, no publish.

### 1. `tree-virtualisation` (M) - done

Shipped as designed, with three adjustments found in real DevTools: one full-height spacer with the rendered rows absolutely positioned over it (two spacers updated by separate bindings let Chrome clamp the scroll position mid-render), `overflow-anchor: none` on the tree body, and `preventScroll` focus in virtual mode. The fixture names the far row `last-item` and Find steps through `many-item` matches.

Design: `<tree-view>` renders only the rows in its scroll viewport plus 20 above and below, with two `aria-hidden` spacers, once more than 300 rows are visible; at 300 or fewer nothing changes. The flat row list is cached and rebuilt only when nodes, filter, regex or collapse state change, so scrolling never walks the tree. `scrollToRow(id)` brings any row into view for selection, Find component stepping, picker hover and keyboard moves; when the tabbable row is off-screen the tree body holds the single tab stop and hands focus to the row. The round 3 tree settings remove rows before the tree, so they combine with no extra work. Data flow unchanged (hook `getComponentTreeV2` -> debug host -> Components tab -> `withoutRows` -> `<tree-view>`). Aurelia 1 and 2 alike (UI only). Budget: ≤ 120 rendered rows and snapshot-to-paint ≤ 100 ms for 1,000 components. Risks: row height changes with the font-size setting (measured at runtime), scroll jumps on refresh (clamped, focus survivor kept). Out of scope: Timeline, Store and Messaging lists, variable row heights, lazy children from the hook.

Acceptance (no new UI copy):
- Unit: 300 rows render plainly; 2,000 rows render at most viewport + 40 rows with correct spacer heights; ten scrolls rebuild nothing; `scrollToRow`, End, type-ahead and picker hover reach far rows; the tree body is the tab stop only while the tabbable row is off-screen.
- E2E (v2 fixture `?many=1000`): at most 120 `treeitem`s; End focuses the last row; Find component `many-item-999` + Enter selects it in view; picking the last item on the page selects its row; "Hide template controllers" removes the `if` rows and End still works.

### 2. `profiler-tab` (L, one long session) - done

Shipped as designed, with three additions: a component's binding updates are drawn as an "update" bar in the flame graph (`ProfileUpdate` gained `start`), because a click that only updates bindings activates nothing and its frame would otherwise be empty; a recording stopped by a cap is still returned by the next `stopProfiling`, once; and the flame layout keeps at most 1,900 bars, merging the narrowest into the per-row "small spans" bar. The span-cap stop says "Recording stopped at the limit of 20,000 spans.".

Design: a pull-only recorder in the hook (`startProfiling`, `stopProfiling`, `getProfilingStatus`). While recording, the existing lifecycle wrapper records custom element `activate`/`deactivate` spans with their parent component, and the existing `updateTarget` wrapper records update count and time per component; records group into frames closed by `requestAnimationFrame`. Caps: 500 frames or 20,000 spans, then an automatic stop. Off: one flag check per wrapped call, as today. A new panel tab **Profiler** after Timeline shows a frame strip, a **Flame graph** and a **Ranked** chart of the selected frame in hand-rolled SVG, and a detail line with "Show in Components". Aurelia 2 only; Aurelia 1 shows "Not supported in this version". Risks: wall time includes awaited work (labelled "wall time"); the wrapper is shared with the Timeline and the Performance track (gate extended, not replaced). Out of scope: v1, export/import, compare, per-binding detail, recording from page start, live charts.

Acceptance, UI copy:
- Tab title "Profiler: how long components take to activate, deactivate and update while recording (Alt+[ / Alt+] to switch tabs)"; the tab list has seven tabs.
- Toolbar: "Record" toggle (`aria-pressed`, title "Record component activity (Ctrl+E)" / "Stop recording (Ctrl+E)", Ctrl+E only while the tab is active), "Clear" (title "Clear the profile"), view buttons "Flame graph" / "Ranked".
- States: "Press Record, use the app, then press Stop to see which components take time."; "Recording… 3 s, 12 frames" (polite, at most one update per second); "No component activity was recorded."; "Recording stopped at the limit of 500 frames."; Aurelia 1 "Not supported in this version" without Record.
- Frame strip `listbox` "Frames" with options like "Frame 2: 9.0 ms, 3 components", longest frame selected; flame bars "<name> <hook> <ms> ms", spans under 1 px merged into "<n> small spans"; Ranked options "<ms> ms (<k> updates)"; detail "<name> · <hook> · wall time <ms> ms · self <ms> ms · parent <name>", "Show in Components", disabled title "This component is no longer on the page.".
- Unit: recorder (nesting, rejection passes through, frames, caps, cost while off, DevTools closed), helpers (self time, ranking, flame layout), tab states and keyboard. E2E: Record, two increments, Stop, a `counter` bar, Ranked, Show in Components; the v1 fixture shows the notice.

### 3. `reactivity-graph-svg` (M) - done

Shipped as designed, as its own `<reactivity-graph-view>` element used by the inspector. Differences: vertices are nested `<svg>` elements placed by `x`/`y` (Aurelia cannot bind `transform` on a `<g>`); selection is `aria-current` (a `role="button"` has no `aria-selected`) and Enter or Space also selects; opening a property or getter vertex shows the list for that open without storing the choice; the List/Graph buttons add two tab stops before the list; the narrow check runs in e2e on the 220 px sidebar.

Design: step 2 of `reactivity-graph`. The Reactivity section gets "List" / "Graph" (`aria-pressed`); the graph draws the existing `getReactivity` snapshot (no hook change) as a layered SVG: properties and foreign paths on the left, getters in the middle by getter depth, bindings and `@watch` on the right, Bézier edges from what is read to what reads it. Pure model and layout in `src/sidebar/reactivity-graph.ts`. Hover or focus highlights neighbours; click selects; double click or Alt+Enter opens exactly like the list. Keyboard: Up/Down in a column, Left/Right along edges, Home/End. Only at ≥ 480 px inspector width (container query), so the narrow Elements pane keeps the list. Over 120 vertices no graph is drawn. The view is remembered in `au-devtools.reactivity.view`. Aurelia 2 only (as the section). Budget: layout of 120 vertices ≤ 10 ms. Out of scope: zoom and pan, cross-component graph, force layout, export.

Acceptance, UI copy:
- Group `aria-label` "Reactive dependencies graph"; vertex names reuse the list's spoken words ("initials, getter, 1 read, 1 used by").
- Cap: "Too many dependencies to draw (<n>). Use the list." with a "Show list" button.
- Unit: model, getter depth, cycle, barycenter order, cap, keyboard, highlight through keyed lookups, refresh keeps focus. E2E: Graph on `user-card` shows `name → initials → ${initials}`; double click on the binding opens the Template row; Right Right walks the chain.

### 4. `plugin-api-v2` (L, one long session) - done

Shipped as designed, with these changes: a fourth hook method `getPlugins()` lists the registry without calling any plugin, so the inspector can show collapsed plugin headers and the panel can decide on the Plugins tab without running plugin code; the panel asks again up to five times when detection finishes before the hook is installed. The built-ins read the instance behind the `IDialogService` alias through a new `registeredInstance` DI helper, and Validation is offered when an `IValidator` registration exists (`IValidationController` is a factory, not in the resolver map). The fixture's plugins, `/forms` route and Cart plugin are behind `?plugins`, so no existing e2e changed. Row hints are carried but not shown yet.

Design: a framework-neutral page API: `window.dispatchEvent(new CustomEvent('aurelia-devtools-plugin-register', { detail: { id, label, api: 2, order?, panel?, inspector?, onAction? } }))` and `aurelia-devtools-plugin-unregister`; plugins register again on the existing `aurelia-devtools-ready`. The hook calls providers only on pull (`getPluginPanels`, `getPluginSections(componentId)`, `runPluginAction`), isolated per plugin, sanitized and capped (20 sections, 200 rows, 64 KB), slow calls (> 50 ms) flagged; only the plugin list is pushed (`plugins-changed`). The old `aurelia-devtools-panel-*` events feed the same registry and finally show up. Built-ins on the same registry (Aurelia 2): **i18n** panel (locale, locales, fallback, namespaces; "Change locale"), **Dialogs** panel (open dialogs table), **Validation** inspector section (errors, objects; "Validate now"), read through `getByName` + `resolverInstance` or public view-model properties, never `container.get`. UI: plugin sections in the inspector (both surfaces, after the built-in sections, collapsed, provider called only when expanded) and a **Plugins** tab after Messaging, shown only while a plugin panel exists. The v2 fixture adds `@aurelia/i18n`, `@aurelia/validation`, `@aurelia/validation-html` and `@aurelia/dialog` (lockfile normalised) and a `/forms` route. Aurelia 1: page API and UI work; built-ins absent. Risks: a public API (marked experimental, `api: 2`); a plugin that throws or is slow (per-plugin errors). Out of scope: plugin Timeline layers, an npm helper package, editing values, custom rendering, missing-key tracking, closing dialogs, v1 built-ins.

Acceptance, UI copy:
- Tab title "Plugins: panels added by Aurelia plugins and by this app (Alt+[ / Alt+] to switch tabs)"; listbox "Plugin panels"; "Refresh" titled "Ask the plugin for fresh data"; tab removal announces "Plugins tab closed: no plugin panels on this page.".
- Section header = plugin label + muted `plugin` badge. Errors "<label> failed: <message>" with Retry; "Took <n> ms"; "Some content was left out (limit reached)."; "Action failed: <message>"; empty dialogs row "No open dialogs".
- Unit: registry, handshake, isolation, caps, legacy events, built-ins with fakes, `<plugin-content>` text-only rendering, inspector pulls only when expanded, conditional tab. E2E: the Plugins tab lists `cart`, `i18n` and `Dialogs`; "Change locale" to `de` changes the page; an opened dialog is listed; "Validate now" on the empty form shows "Errors 1" and a `name:` row; a page-API plugin shows on the v1 fixture.

### 5. `open-in-editor` (M-L) - done

Shipped as designed, with these changes: JetBrains IDEs is the default preset (user decision), listed first, and its hint names Settings > Build, Execution, Deployment > Debugger > "Allow unsigned requests". The script and map caches live in `src/sidebar/source-locator.ts` (fed by the debug host, so it is tested without `chrome.*`), and the settings state plus the one open path all views use in `src/sidebar/editor-opener.ts`. Maps are decoded once on the first lookup instead of per line, because the deltas carry across lines. The Router route component also gets the name fallback, the inspector's Errors rows get the action, and a Custom URL without a valid template is unavailable with "Set a URL template in Settings to open files in your editor.". The e2e runs in real DevTools against a local server, since extension-page requests do not reach `context.route`. Spike: `window.open('vscode://…')` from the panel returns a window and leaves the panel working; the OS prompt could not be observed headless.


Design: source-navigation phase 2. An "Open in editor" action next to every Open in Sources (inspector `⋯` menu, Router route detail, Messaging subscribers, Timeline error detail). The page returns the function's text (`Function.prototype.toString`) or the stack site it already has; the debug host finds the text in the page's scripts through `chrome.devtools.inspectedWindow.getResources()` / `getContent`, reads `sourceMappingURL` (inline or fetched under the existing host permissions), decodes it with a hand-rolled VLQ decoder (`src/shared/source-map.ts`), joins the original path with the configured project root (never outside it, `src/shared/editor-link.ts`) and fills the editor URL template. `http(s)` templates are fetched (`no-cors`), other schemes opened with `window.open`, the clipboard is the fallback. Name fallback for components (`user-card` -> `user-card.ts`) when the text is not found. Settings: an "Editor" group in both surfaces. Aurelia 1: wherever Open in Sources works (v1 stack sites). Budget: first open ≤ 1.5 s, cached ≤ 100 ms. Risks: custom schemes from DevTools pages (spike, clipboard fallback), duplicate function text, functions built at runtime. Out of scope: native launching, the `SourceMap:` header, index maps, inline scripts, HTML views.

Acceptance, UI copy:
- Settings fieldset "Editor": "Project root" (placeholder `C:\dev\my-app`), "Open with" (VS Code, JetBrains IDEs, Custom URL), "URL template" (Custom only), hint "Placeholders: {path}, {relativePath}, {line}, {column}" plus "Needs the IDE's built-in server with 'Allow unsigned requests' on." for JetBrains; invalid template title "The template needs {path} or {relativePath}". Presets: `vscode://file/{path}:{line}:{column}` and `http://localhost:63342/api/file/{path}:{line}:{column}`.
- Action disabled title "Set a project root in Settings to open files in your editor."; Aurelia 1 component "Not supported in Aurelia 1".
- Announcements: "Opened <relative path>:<line> in <editor>"; "Copied <relative path>:<line>. Open it in your editor."; errors "No source map for <script file>. Ship source maps to open the original file.", "Could not find this code in the page's scripts.", "Several files match <name>: <paths>", "The source file is outside the project root.", "Unsupported source map (index map)".
- Unit: VLQ and positions, path rules (Vite, webpack, `/@fs/`, Windows drive, `..` escape), template fill, debug host flow with a `getResources` mock, settings. E2E: with a Custom URL intercepted by Playwright, `user-card`, the Router `UserDetail` route and the `counter:changed` subscriber open `src/...` paths with the right line.

### 6. `iframe-apps` (M-L): done

Built as planned with these changes (details in `openspec/changes/iframe-apps/design.md`, "As built"): the Elements sidebar follows the selected element into its frame (user decision), so `au-devtools:frame` carries the surface and the DevTools page keeps one frame per surface; switching re-mounts every tab instead of running the navigation path; the receiver also follows the frame by `frameId` and takes its new URL after pushState; only top-frame detections mark the page detected. The spike showed that `frameURL` evals reach cross-origin iframes. Left in backlog #31.

Design: inspect one frame at a time. Every debug-host eval goes through one `evalIn` helper that adds `{ frameURL }`; frames are discovered from `getResources()` documents plus one probe eval per frame reading the pre-hook's `apps` (the pre-hook already runs in all frames). A **Frame** select in the panel toolbar appears only when an iframe has an Aurelia app; switching sends `au-devtools:frame` to the devtools page, which installs the hook, streaming and stored settings in that frame, and the shell reloads every tab as after a navigation. The stream receiver accepts the selected frame by `sender.url`. Overlay, picker, Reveal and Open in Sources work inside the frame. The Elements sidebar stays on the top frame. Fixture: `public/frames.html` with a same-origin and a cross-origin (4174) iframe; no packages. Aurelia 1 and 2. Risks: cross-origin (out-of-process) frames may reject `frameURL` evals (spike first; listed "(cannot inspect)"); two iframes with the same URL (first wins). Out of scope: a merged multi-frame tree, the sidebar in iframes, `about:blank`/`srcdoc`, workers.

Acceptance, UI copy:
- Select `aria-label` "Frame", title "Choose which frame's Aurelia app to inspect"; options "Top frame" / "Top frame (no Aurelia)", "<host><path>" with the full URL as title, disabled "… (cannot inspect)".
- Announcements: "Inspecting <label>."; "The selected frame is gone. Showing the top frame.".
- Unit: no eval outside `evalIn`; every method passes `frameURL`; discovery and debounce; receiver filter by `sender.url`; the devtools page installs per frame. E2E (real DevTools over CDP): on `frames.html`, choosing the same-origin frame shows its tree, editing `counter` updates the iframe, hover highlights inside it; the cross-origin frame per the spike.

### ASK USER

Each question has a default the team uses if there is no answer; nothing blocks on them.

- "Open in editor: which editor preset should be selected by default: VS Code (`vscode://file/…`) or JetBrains IDEs (WebStorm and others, through the IDE's built-in server on port 63342, which needs 'Allow unsigned requests')?" Answered 2026-12-04: JetBrains IDEs by default, VS Code and Custom URL offered; the hint names the IDE setting.
- "Should the Plugins tab always be visible, or only when the page has at least one plugin panel?" Answered 2026-12-04: always visible. With no plugin panel it says "No plugin panels on this page", explains plugin panels, shows a register example and links to the Plugin API docs; built after item 4.
- "Should the Elements sidebar also follow elements inside iframes this round, or is the panel's Frame select enough?" Answered 2026-12-04: the sidebar follows elements inside iframes (evaluates in the selected element's frame); built in `iframe-apps`.
- "Profiler: activation times are wall-clock times and include awaited work such as data loading in `loading`/`binding`. Is that what you want, or should awaited time be shown separately?" Answered 2026-12-04: separately. Built: spans carry `awaited`, flame bars end in a dashed awaited segment, the detail lines add "awaited <ms> ms", and Ranked has an Awaited column; self time excludes the wait.

## Next: round 7

Decided 2026-12-05 by the Project Owner with the Architect and the UX designer. Inputs: the user's round 7 goals (better UX and DevEx, plainer words, fewer dead ends, interoperation between the DevTools panels and with Chrome Workspaces, preferring the workspace file over the source-mapped one when navigating to code), the two items the user planned in `backlog.md` "## round-7", `ux-audit-round-7.md` and `workspaces-interop.md`. Six items, in build order: the navigation foundation first, then what builds on it. Architecture decisions: `architecture.md` §13 (R7-1 to R7-6). Each item is one OpenSpec change under `openspec/changes/<id>/` with `proposal.md`, `design.md`, delta specs and TDD `tasks.md`; the specs there are the binding acceptance criteria with the exact UI copy, the summaries below are for planning. Each item is sized for one developer in one session. Everything left out is listed in `backlog.md` "## round-8 candidates".

Rules per item, as in round 6: TDD for product code; `bun test`, `bun run lint` (zero warnings) and `bun run build` green; e2e for the touched tab green (headless, never `HEADED`, never ports 4180/4181); `openspec/specs/*`, `docs/user-guide.md` and the Antora pages updated in the same commit group as the behaviour; no new dependency in the extension's `package.json`; no new manifest permission (none of the six needs one); no `chrome.debugger`; no `file://` URL passed to `openResource`. Fixtures add no packages this round. Local only: no push, no PR, no publish.

How "prefer the workspace" works (R7-1): DevTools itself shows the bound workspace file for any request aimed at the page file or the source-map original, so the extension navigates to the **original** URL (or the function, through `inspect()`), never to the bundle when a map exists. Order: workspace (implicit, when the user connected the folder) -> source-mapped original -> bundle -> a plain error.

### 1. `workspace-first-sources` (M)

Design: stack sites (error rows, Timeline rows, Messaging subscribers, page lookups that return a site) are mapped with the existing `SourceLocator` and opened with `openResource(originalUrl)`; on an error status the bundle position opens; `openSite` finally reads the `openResource` callback status. Every open announces what was opened. Inspector navigation errors say why and what to do, with a "Why?" link; Open in Sources and Open in editor are disabled up front when the hook cannot report the class (`DefinitionInfo.hasType`), which removes a documented known limitation. Function targets keep `inspect(fn)`. New `workspace-devtools.spec.ts` seeds `devtools.file_system_paths` into the temp profile and checks that Sources shows the `file:///…/src/...` workspace file. Aurelia 1 and 2. Budget: as open-in-editor (first ≤ 1.5 s, cached ≤ 100 ms). Risks: DevTools' original URL differs (fallback to bundle, honest message); preference format for the seeded folder (own spec, loud failure). Out of scope: `file://` URLs, `setOpenResourceHandler`, clickable stack frames (item 5).

Acceptance, UI copy: "Opened src/components/broken-widget.ts:12 in Sources"; "Opened index-a1b2.js:1 in Sources. This is compiled code: the script has no source map."; "… This is compiled code: DevTools has not loaded the original file."; "Could not open broken-widget.ts:12 in Sources. Reload the page with DevTools open and try again."; inspector errors "Could not open the component class in Sources. Reload the page with DevTools open and try again.", "This component is no longer on the page. Select it again.", "This component has nothing rendered to scroll to." + "Why?"; disabled title "This Aurelia version does not report the component class, so there is nothing to open.". E2E: error row opens `src/components/broken-widget.ts`; workspace file wins for `user-card` and the error row; v1 subscriber opens `src/components/message-log.js`.

### 2. `workspace-editor-root` (M)

Design: for local origins (`localhost`, `*.localhost`, `127.0.0.1`, `[::1]`) the debug host fetches `/.well-known/appspecific/com.chrome.devtools.json` once per origin and page load (`fetchText`, existing host permissions), validates `workspace.root` (absolute, ≤ 1,024 chars, no `..`, not a drive root or UNC) in pure `src/shared/workspace-root.ts`, and `EditorOpener` uses the saved root, else the detected one, never saving it by itself. Settings > Editor shows the detected folder with "Use this folder" and how to connect it in Sources > Workspace. The editor messages get a next step. Both fixtures serve the file (inline Vite plugin, one Bun route). Aurelia 1 and 2. Risks: CORS on the extension fetch (spike; hook fallback in the design); wrong root (guard and Settings override). Out of scope: connecting the folder (only the user can), detecting a connection (no API), pick buttons for several files.

Acceptance, UI copy: "Detected from your dev server: <root>." / "Your dev server reports a different folder: <root>." + "Use this folder" -> "Project root set to <root>"; "To edit files on disk from Sources, connect this folder in Sources > Workspace."; "Opened <path>:<line> in <editor> (project folder from your dev server)"; "Open in editor needs your project folder. Set it in Settings, or let your dev server publish it in com.chrome.devtools.json."; "Could not find this code in the page's scripts. Reload the page with DevTools open, or turn on source maps in your build."; "Several files are named <name>: <paths>. Turn on source maps so the exact file can be found."; "No source map for <script>. Turn on source maps in your build to open the original file."; "The file <path> is outside the project folder <root>. Check the project root in Settings.". E2E: with no saved root, `user-card` (v2) and the `message-log` subscriber (v1) open through the detected root; Settings show the fixture folder.

### 3. `lifecycle-hook-navigation` (M) - backlog round-7 #1

Design: new hook lookup `getLifecycleHookSource(componentKey, hook)` (own instance function, then the prototype chain below `Object.prototype`, lifecycle names only). Each implemented hook row gets Open in Sources (`inspect(fn)`, so the workspace or original file opens) and Open in editor (function text through `SourceLocator`, no name fallback). The inspector header shows Open in editor as its own icon with the new shortcut Alt+Shift+O; the `⋯` menu shows shortcuts. Aurelia 1 and 2 (both use `controller.viewModel`). Out of scope: bindings, custom attribute hooks, text labels beside header icons.

Acceptance, UI copy: row buttons `aria-label` "Open <hook> in Sources" / "Open <hook> in editor", titles "Open <name>.<hook>() in Sources" / "Open <name>.<hook>() in your editor"; error "Could not open <hook> in Sources. Reload the page with DevTools open and try again."; header title "Open the component class in your editor (Alt+Shift+O)"; menu "Reveal in Elements  Alt+E", "Open in Sources  Alt+O", "Open in editor  Alt+Shift+O". E2E: `broken-widget` `binding` row opens `broken-widget.ts`; v1 `message-log` `attached` row opens `src/components/message-log.js` in the editor.

### 4. `settings-page` (M-L) - backlog round-7 #2

Design: the gear swaps the content area for a full-height Settings page (`region` labelled "Settings", Back button, fieldsets General, Components tree, Timeline (panel), Editor, Keyboard shortcuts, About). Tab views stay alive under the page (`hidden` attribute, laid out with `visibility: hidden` in the panel), so selection, scroll and expanded rows survive; polling tabs pause while it is open. One shortcut table `src/shared/shortcuts.ts` drives the Keyboard shortcuts section, and a unit test keeps `shortcuts.adoc` in sync. `?` opens the shortcuts. Setting and pref keys unchanged. Aurelia 1 and 2. Out of scope: `options_page`, rebinding, search. User decision 2026-12-05: no Theme group; the theme always follows DevTools (816d6a2).

Acceptance: as backlog round-7 #2, plus "Back to <tab name>", announcements "Settings" / tab name, "Keyboard shortcuts" tables (caption = area, columns "Keys", "Action"), link "All shortcuts and docs", `?` (de-DE Shift+ß) opens it outside text fields. E2E: open, change Theme, Escape returns to the same selected component; "Change buffer size" focuses the field; `?` opens the shortcuts.

### 5. `cross-panel-links` (M) - done

Design: one stack parser `src/shared/stack.ts` (the hook's `siteFromStack` uses it too) and a `<stack-trace>` element: each Timeline stack frame is a link that opens Sources (item 1 order), Shift opens the editor. Injected dependencies in the panel's inspector get "Show in Services" (registration selected, ancestor fallback). The Profiler detail gets Open in Sources / Open in editor. The pane's early-events note gets "Show in Timeline" (`OpenPanelMessage.tab`). Stack links and the pane link on Aurelia 1 and 2; Services and Profiler links Aurelia 2 only. Out of scope: owners, Route, Slots, DOM event targets, navigation rows, Store to Timeline.

Acceptance, UI copy: list "Stack trace"; frame button `<file>:<line>`, `aria-label` "Open <file> line <line> in Sources", title "Open in Sources (Shift+click: open in your editor)"; "… <n> more frames"; "Show in Services" / "Show <key> in Services" / "<key> is not registered in this container or its parents."; Profiler "Open in Sources", "Open in editor", gone title "This component is no longer on the page."; pane "Show in Timeline". E2E: a frame link opens `broken-widget.ts`; Show in Services selects the registration; Profiler opens `counter.ts`; the pane link shows the Timeline.

### 6. `plain-words` (M)

Design: one change for copy and consistency. Glossary in `design-constraints.md` ("Select in Components", "Show in <Tab>", "Loading …", "Filter <things>", Ctrl+L to clear). Renames across tabs, Ctrl+L in Timeline, Store (Ctrl+K alias for one release), Messaging and Profiler; plain Messaging, Store, live-updates and early-events texts; Aurelia 1 marks Profiler and Messaging "needs Aurelia 2" with notices that offer "Open Timeline"; the "No Aurelia app" notice lists three checks and links Troubleshooting. UI only. Out of scope: toolbar order, tree badges, header version label.

Acceptance, UI copy: see `openspec/changes/plain-words/specs/*` (every new string is quoted there). E2E: v1 tab notes and "Open Timeline"; Ctrl+L clears Messaging; existing specs with renamed strings green.

Done (2026-12-05). Built as planned with one change: only the Profiler is marked "needs Aurelia 2" on Aurelia 1. Messaging already works on Aurelia 1 (Messages, Subscribers, Publish), so it keeps no note and no v1 notice. Below 720px the tab list now scrolls and the note moves to the tooltip.

### ASK USER

Answered by the user on 2026-12-05: use the default for every question below.

- "Open in editor: when your dev server publishes its project folder (com.chrome.devtools.json), should the extension use it automatically while no project root is saved, or only after you click 'Use this folder' in Settings?" Default: use it automatically, never save it on its own, and show it in Settings.
- "Clear: should Ctrl+L clear the recording in every tab (as in the DevTools Console), with the Store's Ctrl+K kept as an alias for one release and then removed?" Default: yes.
- "Aurelia 1 pages: keep the Profiler and Messaging tabs visible with a 'needs Aurelia 2' mark, or hide them?" Default: keep and mark, so the tab set does not change between apps.
- "Should `?` open the keyboard shortcuts list (it is typed with Shift+ß on a German keyboard)?" Default: yes, only outside text fields.
- "Should the root detection also read com.chrome.devtools.json on 127.0.0.1 and [::1], which Chrome's own automatic workspace folders ignore?" Default: yes; the value is only used as the editor root.

## Next: round 8

Decided 2026-12-05 by the Project Owner with the Architect and the UX designer. Inputs: the user's choice of `backlog.md` "## round-8 candidates" 1, 4 and 6, `ux-audit-round-7.md` findings [4] and [11], `workspaces-interop.md` §2.6 and §8.5, and a check of `setOpenResourceHandler` against the Chrome reference and devtools-frontend main (`ExtensionAPI.ts`, `ExtensionServer.ts`, `Linkifier.ts`). Candidate 4 is too large for one session, so it is split into item 2 (links that start in the inspector and Services, "4a") and item 3 (links that start in the Timeline and the Store, "4b"). Four items, in build order. Architecture decisions: `architecture.md` §14 (R8-1 to R8-4). Each item is one OpenSpec change under `openspec/changes/<id>/` with `proposal.md`, `design.md`, delta specs and TDD `tasks.md`; the specs there are the binding acceptance criteria with the exact UI copy, the summaries below are for planning. Round 8 starts after round 7 (including `plain-words` and its QA) is merged.

Rules per item, as in round 7: TDD for product code; `bun test`, `bun run lint` (zero warnings) and `bun run build` green; e2e for the touched tab green (headless, never `HEADED`, never ports 4180/4181); `openspec/specs/*`, `docs/user-guide.md` and the Antora pages updated in the same commit group as the behaviour; new UI copy follows the glossary in `design-constraints.md` §10; no new dependency in the extension's `package.json`; no new manifest permission (none of the four needs one); no `chrome.debugger`; no `file://` URL passed to `openResource`. Local only: no push, no PR, no publish.

### 1. `devtools-link-handler` (S) - backlog round-8 #1

Design: the devtools page (never the panel or the pane) registers one `chrome.devtools.panels.setOpenResourceHandler` handler per DevTools window. When the user picks "AureliaDevTools" in DevTools Settings > Preferences > Extensions > "Link handling", clicks on DevTools source links (Console stack traces and messages, Network initiators, Performance frames) call it with `(resource, lineNumber, columnNumber)`, 1-based (missing = 1). Pure `src/devtools/link-handler.ts`: editor not set up -> Sources; page script with a source map -> mapped original; compiled `.js` without a map -> Sources; same-origin or `webpack://` URL -> project path; outside the project folder or another origin -> Sources (`openResource`, status read, so a click is never lost). Project root: saved, else the dev server's `com.chrome.devtools.json` root (read by the devtools page itself). Editor URL as Open in editor (`editorUrl`); `http` presets by `no-cors` fetch, custom schemes by `window.open` or, if spike 1.1 shows Chrome blocks that without a gesture, by the background's `tabs.update` on the inspected tab. Settings > Editor gets one hint line. Interplay with round 7: our own Open in Sources and stack links do not go through the handler (`openResource` reveals directly), so nothing loops; the workspace-first order still applies to fallbacks. Several DevTools windows: each registers for itself; the Link handling choice is one DevTools setting for all windows. Aurelia 1 and 2 (framework-independent, also pages without Aurelia). Size S: one pure module, a registration, a hint, one e2e.

Acceptance, UI copy: Settings > Editor "To open links from the Console and other DevTools panels in your editor, choose AureliaDevTools in DevTools Settings > Preferences > Extensions > Link handling."; DevTools itself shows "Open using AureliaDevTools" in every link's context menu (not our copy). No other new strings: fallbacks open Sources silently. Budget: first click per script ≤ 1.5 s, cached ≤ 100 ms; `build/devtools.js` +10 KB at most. Risks: the undocumented column argument (optional); custom-scheme launch without a gesture (spike, background fallback); workspace-bound `file:` locations are not forwarded to extensions without file access (spike 1.2, documented limit); clicks no longer reveal in Sources while the extension is chosen ("Reveal in Sources panel" stays in the context menu; user guide says how to switch back to "Auto"); a stale registration after an extension update until DevTools is reopened. Out of scope: an own on/off switch, `urlScheme` registrations, feedback for fallbacks, `file://` access. E2E: new `link-handler-devtools.spec.ts` sets the frontend setting `open-link-handler` through CDP, runs the "Open using AureliaDevTools" action for a Console link to `broken-widget.ts` and asserts the intercepted JetBrains request (`…/src/components/broken-widget.ts:<line>`); a link to another origin opens Sources; Settings shows the hint.

### 2. `inspector-links` (M) - backlog round-8 #4, part 4a

Design: Container hierarchy owners become links (hook adds `ContainerInfo.ownerId` from the controller parent chain): panel selects the owner in Components, pane opens the panel with it selected. Route section gets "Show in Router" (panel only; Router selects the node whose `componentId` matches, else the current route). Filled Slots rows get a Reveal icon (new hook `getSlotNode`, `inspect()` in Elements, both surfaces). Services detail gets Open in Sources and Open in editor icons for the selected registration's class (new hook `getServiceSource`; resolver `_state` function or instance constructor). Aurelia 1: Route and Slots links where those sections show; owners and Services Aurelia 2 only.

Acceptance, UI copy: owner link text = owner name or "Root", `aria-label`/title "Select <name> in Components"; gone "This component is no longer on the page. Select it again."; "Show in Router", `aria-label` "Show <path> in Router", fallback "This component has no route of its own. Showing the current route."; slot icon `aria-label` "Reveal <slot> slot content in Elements", title "Reveal in Elements", "Revealed the <slot> slot content in Elements", "This slot has no content on the page anymore."; Services `aria-label` "Open <name> in Sources" / "Open <name> in editor", titles "Open the <name> class in Sources" / "Open the <name> class in your editor", "<name> is registered as a value, so there is no class to open.". Risks: containers owned outside the inspected chain stay text; slot index drift (honest message). Out of scope: Timeline and Store links (item 3), custom-attribute owners, Log to console for services. E2E: owner link selects the parent in Components; Show in Router selects the routed component's route; slot Reveal selects the projected element in Elements; `ScopedCounter` opens `src/services.ts` in Sources.

### 3. `timeline-store-links` (M) - backlog round-8 #4, part 4b

Design: the hook keeps a `WeakRef` to each DOM event row's target element (map pruned with the ring buffer and on clear; `getTimelineTarget(rowId)`); the Timeline detail's target line gets a Reveal icon. Navigation rows get "Show in Router" (History item with the same navigation id, else the route matching the path, else the current route). The Store's selected action gets "Show in Timeline" (nearest row within 1 s; filter and layer cleared if they hide it); store records move to the Timeline clock. Aurelia 1: navigation and Store links; DOM event targets Aurelia 2 only (v1 records no DOM event rows).

Acceptance, UI copy: target icon `aria-label` "Reveal <target> in Elements", title "Reveal in Elements", "This element is no longer on the page."; "Show in Router", fallback "This navigation is no longer in the Router history. Showing the current route."; "Show in Timeline", `aria-label` "Show <action> in Timeline", "The Timeline has no events from this moment. Record in the Timeline, then dispatch again.", disabled title on `@init` "This is the initial state, so there is no moment to show.". Budget: one `Map.set` per DOM event row, at most buffer-size entries. Risks: pruning misses (unit test on overflow, clear, reload); paths with query or hash (stripped). Out of scope: a Store layer in the Timeline, Timeline to Store links, non-element targets, Messaging. E2E: a recorded click's Reveal selects the button in Elements; a navigation row selects its History item; a Store action selects a nearby Timeline row; v1 navigation row opens the Router.

### 4. `toolbar-consistency` (M, then a screenshot pass) - backlog round-8 #6

Design: one toolbar order everywhere: scope selector, primary actions, Clear, filter + regex (or tree search with count and match buttons), chips and view options, spacer, count, Refresh (per-tab table in the change's design D1). A shared `<refresh-button things>` with the existing icon; Router and Store get Refresh (Router announces "Routes reloaded", Store "<n> actions"); Plugins' text Refresh becomes the icon. Services and Store merge their two toolbar rows into one wrapping row (container query < 480px). Services detail "Registration" and "State" headers become toggle buttons (expanded by default). Then regenerate the Antora screenshots (`e2e/docs/playwright.config.ts`) and check them in light and dark. Aurelia 1 and 2. Starts only after round 7 `plain-words` is merged (same templates).

Acceptance, UI copy: `aria-label` "Refresh <things>", title "Reload <things> from the page" with <things> = "components", "services", "channels and signals", "routes", "store state", "plugin data"; "Routes reloaded". Risks: e2e selectors on old labels ("Refresh component tree", Plugins "Refresh"); wrapped heights at narrow widths (checked in the screenshot pass at 360 px and 720 px). Out of scope: new counts, text labels beside icons (candidate 5), overflow menus, a Refresh shortcut. E2E: every reloading tab ends with a "Reload … from the page" button; narrow Store has no horizontal overflow; Aurelia 1 Store Refresh keeps the log.

### ASK USER

Answered by the user on 2026-12-05: use the default for every question below.

- "DevTools links in your editor: register the handler always (choosing AureliaDevTools in DevTools Settings > Extensions > Link handling is the opt-in, and 'Open using AureliaDevTools' then also appears in every link's context menu), or only after a new switch in our Settings > Editor?" Default: always; Chrome's setting is the opt-in.
- "When a clicked DevTools link cannot open in the editor (no project folder, compiled code without a source map, another site), open it in Sources as DevTools would, without a message?" Default: yes.
- "Item 4 is split into two sessions: 4a links from the inspector and Services, 4b links from the Timeline and the Store. Keep that split?" Default: yes.
- "Container owner links in the Elements pane: open the Aurelia panel with the owner selected (like 'Open in Aurelia panel'), or show them only in the panel?" Default: open the panel.
- "Store 'Show in Timeline': when no Timeline event is within one second of the action, announce it and leave the Timeline as it is, or jump to the nearest row however far away?" Default: announce and leave it.
- "Toolbars: merge the two-row Services and Store toolbars into one row that wraps on narrow panels?" Default: yes.

## Next: round 9

Decided 2026-12-05 by the Project Owner with the Architect and the UX designer. The user named no items; the team chose them from `backlog.md` "## round-8 candidates" (2, 3, 5, 10, 11, 12, 13) and "## deferred-round-3: next round" (1, 2, 3, 10), ranked by user value per effort. Six items, in build order. Architecture decisions: `architecture.md` §15 (R9-1 to R9-6). Each item is one OpenSpec change under `openspec/changes/<id>/` with `proposal.md`, `design.md`, delta specs and TDD `tasks.md`; the specs there are the binding acceptance criteria with the exact UI copy, the summaries below are for planning. Each item is sized for one developer in one session.

Round 9 starts after round 8 is merged (all four items and their QA). Every item touches files that round 8 changes, so none starts earlier; the per-item "After" line names the round 8 change it builds on.

Rules per item, as in round 8: TDD for product code; `bun test`, `bun run lint` (zero warnings) and `bun run build` green; e2e for the touched tab green (headless, never `HEADED`, never ports 4180/4181); `openspec/specs/*`, `docs/user-guide.md` and the Antora pages updated in the same commit group as the behaviour; new UI copy follows the glossary in `design-constraints.md` §10; no new dependency in the extension's `package.json`; no new manifest permission (none of the six needs one); no `chrome.debugger`. The v2 fixture gains one component (`slow-panel`, item 2) and no package. Local only: no push, no PR, no publish.

### 1. `recent-updates` (M) - backlog deferred-round-3 #2 "why did this update"

After: round 8 complete (the inspector gains sections in `inspector-links`).

Design: while "Flash components on update" is on, the update highlighter's existing `onUpdate` also keeps, per component, the last 20 updates as `{ t, binding }` (no values). The text is built only when asked: new hook method `getRecentUpdates(componentId)` returns `{ t, target, expression }[]`, newest first, where `target` is `<tag>.<property>` for an element property or attribute, "text" for a text node, `<name>.<bindable>` for a child component's bindable, and `expression` is `unparseExpression(binding.ast)` (cut at 120 characters). Entries go with `drop(ids)`, Clear counts and turning the setting off. The inspector gets a "Recent updates" section (after Bindables and properties, collapsed by default, refreshed on each `update-counts` event for the selected component); the tree's `×N` badge title adds the last update. Aurelia 2 only (the update highlighter is Aurelia 2 only).

Acceptance, UI copy: section "Recent updates"; rows "<time> <target> ← <expression>" with time as `HH:MM:SS.mmm`; setting off: "Turn on Flash components on update to record why this component updates." + button "Turn on"; empty: "No updates yet. They appear here when a binding of this component writes to the page."; Aurelia 1: "Recent updates needs Aurelia 2. Property changes show in the Timeline." + "Show in Timeline"; badge title "Updated <n> times. Last: <target> ← <expression>". Budget: one array push per update while on, at most 20 entries per counted component; no extra work while off. Risks: a binding kept alive by the list after its view is gone (bounded, dropped with the component's counts); minified ASTs still unparse (shared `unparseExpression`). Out of scope: old and new values, a "why" for activations (item 2), per-binding counts, the Elements pane's `×N`. E2E: click + on the fixture's Main Counter with the setting on; its Recent updates section lists "text ← value" and the `×N` badge title ends "Last: text ← value".

### 2. `pending-activations` (M) - backlog deferred-round-3 #1

After: `toolbar-consistency` (the Components toolbar gets a toggle in its order).

Design: the existing `Controller.activate` wrapper (Timeline and Profiler) also tracks activations that return a promise, in `Map<controller, start>`, gated by a new `gate.pending` that is on while a DevTools surface streams. One hook timer runs only while the map is not empty: every 500 ms it emits `activations-pending` with the ids pending for at least 500 ms; a settle of an announced activation emits `activation-settled`. `ComponentNode` gains `pendingSince?: number` (and `pending: true` with no time for controllers found in the activating state before tracking began), and `promise` template controllers gain `branch: 'pending' | 'resolved' | 'rejected'` from which branch view is active. The tree shows a "pending 2.3 s" badge (one 1 s interval while any row is pending), a "Pending only" toggle in the Components toolbar, and the inspector a line naming the deepest pending child. Aurelia 2 only; Aurelia 1 shows the toggle disabled.

Acceptance, UI copy: badge "pending <s> s" (one decimal), `aria` word "activation pending for <s> seconds", title "Activation has not finished for <s> s. A lifecycle hook (binding, attaching, loading …) is still waiting."; badge "pending" with title "Activation has not finished." when the start is unknown; promise badges "pending" / "resolved" / "rejected" with title "Promise state as shown by promise.bind"; toggle `aria-label` "Show only components with pending activations", text "Pending only", Aurelia 1 title "Pending activations need Aurelia 2."; empty with the toggle on "No pending activations. Every component has finished activating."; inspector "Activation pending for <s> s." and "Waiting for <child>." (link "Select <child> in Components"). Announcement "<name> finished activating after <s> s" for the selected component. Budget: one `Map.set`/`delete` per async activation while DevTools is open; at most two events per second. Risks: parents are pending while a child is (shown as such; the inspector names the deepest); Aurelia 2 private field names for the promise branches (read the public `pending`, `fulfilled`, `rejected` view-model fields; spike against `aurelia-core`); a never-settling activation (stays pending, cleared on reload). Out of scope: router `canLoad`/`loading` waiting without a component (Router tab), Aurelia 1 router activation, forcing branches (backlog #6), a Timeline row for slow activations. E2E: new fixture `slow-panel`, rendered only after a "Show slow panel" button so the app start never waits, whose `binding()` awaits a "Finish loading" button; the tree shows "pending", "Pending only" leaves it and its ancestors, clicking the button removes the badge; the fixture's `promise.bind` row shows "pending" then "resolved".

### 3. `console-interop` (M) - backlog deferred-round-3 #10 and round-8 candidate 7

After: `devtools-link-handler` (both touch `src/devtools/devtools.ts`).

Design: the hook defines `window.inspectAurelia(target)` (non-enumerable, same ownership rule as `$auN`: never replaces a page's own). It accepts an element (nearest component, as the picker), a view-model or a controller, and returns a short string for the Console. It posts a one-event batch `{ kind: 'inspect-request', payload: { componentId } }` directly, outside the streaming gate (the Console is the visible surface). The content script relays it as today; the devtools page, for its own tab, calls `panel.show()` and sends an `OpenPanelMessage` with the component id and the frame URL (the existing "Open in Aurelia panel" path; a panel window that does not exist yet gets the request on its first show; the panel switches its Frame select when needed). Evaluate gets "Log result to console" (new hook method `logExpression(componentKey, expression)` = the evaluate path plus the page console logger) and a hint naming the right `$auN`. Aurelia 1 and 2.

Acceptance, UI copy: Console return values "Selecting <name> in the Aurelia panel.", "inspectAurelia: this element is not inside an Aurelia component.", "inspectAurelia: pass an element, a component view-model or a controller."; page console line from Log `[Aurelia] <expression>` followed by the value; button "Log result to console" (`aria-label` "Log the result of the expression to the Console"); hint "For a full object viewer, use the Console: $au<n> is this component." (no slot: "For a full object viewer, use Log result to console."); announcement "Logged to the Console". User guide and Antora list `inspectAurelia($0)`. Risks: a page that defines `inspectAurelia` itself (kept, documented); the panel not created yet (the existing pending-id path); `panel.show()` missing on old Chrome (announce nothing, the panel selects on next open). Out of scope: a bare `$au` alias, Console autocompletion, selecting in the Elements pane. E2E: run `inspectAurelia(document.querySelector('user-card'))` through the Console (CDP `Runtime.evaluate` with `includeCommandLineAPI`) and assert the panel shows with `user-card` selected; "Log result to console" logs the value (page console listener).

### 4. `action-origins` (S-M) - backlog deferred-round-3 #3

After: `timeline-store-links` (Store detail and the Timeline clock).

Design: Settings > General gets "Record where actions and messages come from" (off by default, pref key `recordOrigins`), pushed to the hook with `setOriginCapture(on)` on connect and change. While on, the Store's dispatch tap and the event aggregator publish tap keep `new Error().stack` (first 20 lines) on `StoreActionRecord.stack` and `MessageLogEntry.stack`. The Store detail gets a "Dispatched from" section and the Messaging message detail a "Published from" section, both with the round 7 `<stack-trace>` element (click opens Sources, Shift+click the editor). With the setting off the sections say how to turn it on. Aurelia 1 and 2 (the Store tab and Messaging both run on Aurelia 1).

Acceptance, UI copy: setting "Record where actions and messages come from", hint "Adds a stack trace to each Store action and published message. Makes dispatch and publish slightly slower."; sections "Dispatched from" / "Published from"; off: "Turn on Record where actions and messages come from in Settings to see the code that dispatched this action." / "… that published this message." + link "Open Settings" (focuses the field, as "Change buffer size"); recorded before the setting was on: "No stack trace: this action was recorded before the setting was on."; actions from the extension's own Dispatch: "Dispatched from the Store tab."; messages from Publish: "Published from the Messaging tab.". Budget: ≤ 0.05 ms extra per dispatch or publish with the setting on (unit-measured on the fixture), nothing when off. Risks: the first app frame hidden by framework frames (the stack element shows all frames, the app frame first via `siteFromStack`); async dispatch from a promise callback (stack ends at the microtask; documented). Out of scope: async stack stitching, origins for Timeline rows, `@aurelia/state` action handlers. E2E: with the setting on, the fixture's store button dispatch shows "Dispatched from" with a frame in `store-panel.ts` that opens Sources; a published message shows "Published from" with a fixture frame.

### 5. `navigation-recovery` (M) - backlog round-8 candidates 2, 3 and 10

After: `inspector-links` (the inspector's navigation errors and the slot messages).

Design: three dead ends get a way out. (a) When Open in editor finds several files with the component's name, the debug host returns them as choices and the inspector's navigation notice shows one button per file (`openFileInEditor(file, 1)`). (b) When Reveal in Elements or Scroll into view fails because the component is gone, the notice offers "Select parent": the panel calls the Components tab's existing `selectParent()`, the pane reveals the nearest ancestor host that is still on the page (new hook lookup `getConnectedAncestor(componentKey)` through `inspect()`; the pane then follows the Elements selection). (c) The pane's "not found" check "App in an iframe? Choose the frame in the Aurelia panel." becomes a link that opens the panel with its Frame select focused (`OpenPanelMessage.focus = 'frame'`). Aurelia 1 and 2.

Acceptance, UI copy: "Several files are named <name>. Pick one:" + one button per file (text = project-relative path, `aria-label` "Open <path> in editor"), at most 5, then "and <n> more. Turn on source maps so the exact file can be found."; "This component is no longer on the page." + button "Select parent"; parent gone too: "Its parent is no longer on the page either. Select a component on the page."; pane link text "Choose the frame in the Aurelia panel", announced "Choose a frame". Risks: choice paths that the editor cannot open (same outcome copy as Open in editor); a detached controller already collected (fallback copy). Out of scope: choices for Open in Sources (DevTools opens by URL, no ambiguity), a remembered choice, a shared chooser popover. E2E: no fixture with two same-named files is added, so the chooser is covered by unit tests with a stubbed locator; in the Elements pane, select the `toggled-panel` host, click the fixture's Toggle Panel, activate Reveal in Elements: the notice offers "Select parent", which selects the nearest ancestor host still on the page in Elements; the pane notice link opens the panel with the Frame select focused on the iframe fixture page.

### 6. `readable-labels` (M, with a screenshot pass) - backlog round-8 candidates 5, 11, 12 and 13

After: `toolbar-consistency` and the round 8 screenshot pass; last in the round because it changes most screenshots.

Design: small UI words in one change. Tree badges: `tc` reads "template", `attr` reads "attribute", `#shadow` reads "shadow", each with a title that explains it. The panel header shows "Aurelia 2" (or 1) only when the version is known, nothing before (as the pane). Inspector header: when the panel's inspector is at least 560 px wide (container query), the Reveal, Sources and Editor icons show text labels "Elements", "Sources", "Editor"; Copy as JSON moves into the `⋯` menu. The Store's Ctrl+K alias is removed (one release has passed since round 7 `plain-words`) and the shortcuts list drops its row. Aurelia 1 and 2.

Acceptance, UI copy: badge titles "Template controller: adds, removes or repeats views (if, repeat.for, with, promise …)", "Custom attribute", "Rendered inside a shadow root"; header labels "Elements", "Sources", "Editor"; menu item "Copy as JSON"; no header text "Aurelia" without a number; Ctrl+K in the Store does nothing. Risks: e2e selectors on the old badge text; header width with labels at 560-720 px (screenshot pass at 360, 720 and 1200 px). Out of scope: a legend, labels in the pane, new shortcuts. E2E: tree rows show "template"; the wide panel inspector shows "Sources"; Ctrl+K in the Store keeps the log; regenerate the Antora screenshots (`e2e/docs/playwright.config.ts`) and check light and dark.

### Why these

- Rounds 7 and 8 made navigation work and linked the panels. Round 9 keeps that direction with the leftovers that remove dead ends and unclear words (items 5 and 6) and adds the Console as one more DevTools part that works with the panel (item 3).
- Three Aurelia-specific insights with the highest value per effort in the deferred list: why a component updated (item 1), which activation is stuck (item 2), and where an action or message came from (item 4). Each reuses a tap that already exists (update highlighter, lifecycle wrapper, dispatch and publish taps) and the round 7 stack links.
- Tiny items (11, 12, 13 and 5) are grouped into one session; 2, 3 and 10 share the "what now?" theme and the same notices.

### Left out

- Round-8 candidate 8 "Aurelia pane in Sources": deferred by the user on 2026-12-05, needs a spike first (does `inspectedWindow.eval` work while paused?). Not before round 10.
- Round-8 candidate 9 "Open template": needs a naming-convention guess for inlined templates; better after the Open in editor chooser (item 5) shows how often names collide.
- Deferred-round-3 #4 watched changes in the Timeline, #5 hover element-valued property, #7 Open in Sources for getters and methods, #8 scope chain: good S items for round 10, next to each other in the inspector.
- #9 deep editing, #11 nested watch paths, #13 live Map/Set, #14 navigation waterfall, #16 statistics, #20 resources view, #24 command palette, #25 declared in: M or larger with lower value per effort, or needing a decision first (#24).
- #6 force template-controller branches: builds on item 2's `branch`; next round.
- Round-6 leftovers (open in editor index maps and HTML views, profiler export and compare, graph zoom, plugin API extras, iframe edge cases): unchanged in the backlog.

### ASK USER

Answered on 2026-12-05: the user did not answer, so the default applies to every question below.

- "Recent updates: keep the last 20 updates per component, only while 'Flash components on update' is on, without values?" Default: yes; values stay out (they can be large or private).
- "Pending activations: mark a component as pending after it has waited 500 ms (shorter waits are normal data loading)?" Default: 500 ms.
- "Console: name the function `inspectAurelia(…)` (short, unlikely to clash), and should it also bring the Aurelia panel to the front?" Default: `inspectAurelia`, and yes, bring the panel to the front.
- "Dispatched from / Published from: off by default behind a setting, because a stack trace costs a little on every dispatch and publish?" Default: off by default.
- "Store Ctrl+K: remove it now (round 7 kept it for one release)?" Default: remove it.
- "Tree badges: words ('template', 'attribute', 'shadow') with explaining titles, or keep the short badges and add a legend in Settings?" Default: words.

## Next: round 10

Decided 2026-12-06 by the Project Owner with the Architect and the UX designer. User goal (verbatim): "more user friendly, dont-make-me think, no curiosity". Inputs: `ux-walkthrough-round-10.md` (W<n>, 17 findings with screenshots) and `ux-heuristics-round-10.md` (H<n>, 15 findings). Six items, in build order, ranked by how much thinking they remove; no new insight features. Architecture decisions: `architecture.md` §16 (R10-1 to R10-6, plus the round rule "hidden when it can never work on this page, visible words for every action, one place per action"). Each item is one OpenSpec change under `openspec/changes/<id>/` with `proposal.md`, `design.md` (before/after copy table), delta specs and TDD `tasks.md`; the specs there are the binding acceptance criteria. Each item is sized for one developer in one session.

Rules per item, as in round 9: TDD for product code; `bun test`, `bun run lint` (zero warnings) and `bun run build` green; e2e for the touched tab green (headless, never `HEADED`, never ports 4180/4181); `openspec/specs/*`, `docs/user-guide.md` and the Antora pages updated in the same commit group as the behaviour; new UI copy follows `design-constraints.md` §10 (round 10 rows added in this plan); no new dependency, permission, hook method or `chrome.debugger`. Local only: no push, no PR, no publish.

Status 2026-12-06: all six items are built (commits 75767c8 to f8365ba). The open defects of the round 10 QA pass are round 11 ITEM 0, `round-10-leftovers`.

### 1. `detection-states` (S-M) - W1, W2, W15 - done

Design: `DetectionStatus` restarts its 300 ms checking delay every time the state goes back to `checking` (today only once at attach). The devtools page runs its existing detection eval again after each `onNavigated`, when the page is `complete` plus 1 s, and writes `not-found` when there is no app; a later app start still flips to `detected`. The Pick button shows only while an app is detected. The Elements pane, following the selection, clears the inspector when the selected element is not inside a component, and when it shows the containing component of a non-host element it says so in one line. The pane's "N events happened before DevTools opened" note and its "Show in Timeline" link are removed.

Acceptance, UI copy: after navigating to a page without Aurelia, within 300 ms "Looking for Aurelia…", then "No Aurelia app on this page yet" / "It is picked up automatically when it starts." (unchanged copy, now actually shown); selecting `<body>`: before = the last component stays; after = "&lt;body&gt; is not inside an Aurelia component." / "Select an element inside the app, or pick one on the page."; selecting `div.card` inside `user-card`: "Showing user-card, the component that contains div.card."; Pick hidden while not detected. E2E: navigate the v2 fixture tab to a static page and back; select `<body>` in the real Elements panel.

### 2. `quiet-shell` (M-L) - W4, W6 (toolbars), W14, H10, H11 - done

Design: Profiler is not in the tab list on Aurelia 1, Plugins only while a plugin registers a panel. Tabs that do not fit go into one "»" menu ("More tabs"), at every width, replacing the below-400 px dropdown; the active tab is always visible. The panel toolbar keeps Pick and Settings (DevTools gear icon); the hover-highlight toggle goes (Settings and Alt+H keep it). The pane toolbar keeps Pick, Find component and Settings; the follow-selection toggle goes (Settings keeps it) and while following is off the pane shows "Not following the Elements selection." + "Follow again". Settings: the shortcut tables become their own view "Keyboard shortcuts" (opened by `?` and by a link at the end of Settings); the buffer size moves into General as "Keep the last [500] Timeline events"; the placeholder hint shows only for Custom URL; the Link handling sentence moves to the user guide; the heading gets no focus ring; no horizontal scroll at 200 px.

Acceptance: v2 at 554 px shows every tab either in the bar or under "»"; v1 has no Profiler tab; the Plugins tab appears when the `?plugins` fixture registers; exact copy in the change. E2E: tab bar at 360, 554 and 1200 px; v1 tab list; Settings at 200 px has no horizontal scroll.

### 3. `toolbar-words` (M) - W3, W5, W7, W11, W13, W16, H5, H13 - done

Design: Record reads "Stop" while recording (Timeline and Profiler); every Clear shows "Clear"; Messaging Pause is a "Pause" / "Resume" text toggle. Timeline chips show "✓" when on, outline when off; chip and row names match ("Events"/"Event", "Messages"/"Message", "Lifecycle", "Navigation", "Errors"/"Error"; column "Type"); Aurelia 1 shows only the chips it records and no note; the `0/500` count goes and a notice shows only when events were dropped; a row whose handler threw reads "click: handler threw" instead of "! click". Store: Reset and Shift+R are removed, Hide matching is removed, the store picker shows only with two or more stores, the current row says "current" instead of `*`, Show in Timeline is hidden on `@init`, the empty state no longer contradicts the `@init` row. The Messaging framework chips become one checkbox "Include Aurelia's own messages", off by default. Short chip labels (`Fw`, `Res`) go; chip rows wrap.

Acceptance, UI copy (before -> after): "Record" -> "Stop" while recording; `⊘` -> "⊘ Clear"; `⏸`/`▶` -> "Pause"/"Resume"; "Event bus"/"BUS" -> "Messages"/"MSG"; "0/500" -> nothing, or "Showing the last 500 events. Older ones were dropped." + "Change limit"; "No actions yet" -> "Only the initial state so far. Actions the app dispatches appear here."; "Framework" -> "Include Aurelia's own messages". E2E: Timeline record/stop label, v1 chips, Store toolbar without Reset, Messaging checkbox.

### 4. `visible-row-actions` (M) - H1, H6 - done

Design: a single click on an editable value starts editing (double-click and Enter keep working), with the value title "Click to edit". Each property row shows at most two buttons, Copy and "More actions" (`⋯`), on hover, focus and always on the focused row; the menu holds "Edit value", "Log to console", "Log changes to console" and "Pause when it changes" (the last two are checkable). The Watch, Break and Log icons go; an active row shows a text badge "logs changes" / "pauses on change". W and B keys stay. Stack frames show the `<file>:<line>` Sources link and an "Editor" button. The Router detail gets "Use in Navigate"; Shift+Enter in the route tree goes.

Acceptance: copy as above; one click on Main Counter's `label` value opens the editor; menu "Pause when it changes" sets Break; a stack frame "Editor" opens the editor without Shift. E2E: edit by single click; menu Log changes; stack frame Editor (stubbed opener in unit, real Sources in e2e).

### 5. `inspector-tidy` (L, one long session) - W9, W17, H2, H7, H8, H14 - done

Design: header buttons "Elements", "Sources", "Editor" with text in both surfaces (into `⋯` below 260 px); the `⋯` menu holds only "Scroll into view", "Log to console", "Copy as JSON", "Show in Services" (panel). Aurelia 1 hides Sources and Editor. Section order: Errors (when present), Bindables, Properties, Custom attributes, Context, Route, Slots, Updates, then one collapsed group "Internals" (Controller, Lifecycle hooks, Computed, Reactivity, Dependency injection, Definition, Template), then Evaluate. Lifecycle hooks lists only implemented hooks. DI: "Available services" and the footer "Show in Services" go; the title stays "Dependency injection" on Aurelia 1. Console line "In the Console: $au0"; tree hint "$au0". Evaluate: one "Run" button, a "Log to console" link after a result, no hint paragraph. The polling notice goes. "Recent updates" becomes "Updates" and is hidden while Track updates is off and on Aurelia 1.

Acceptance: exact copy in the change; the default inspector of Main Counter shows at most eight section headers before "Internals". E2E: header buttons in the pane at default width; Internals collapsed by default and remembered; v1 header without Sources and Editor.

### 6. `one-name-per-thing` (M, with the round's screenshot pass) - W8, W10, W12, H3, H4, H9, H12, H15 - done

Design: copy-only change for the rest, last because it changes most screenshots. "Flash components on update" -> "Track updates" (setting, announcements, Clear counts title); "Clear counts" always as text (no `×0`), disabled while tracking is off. Messaging: "listeners" -> "subscribers", "Delivered to" -> "Received by". Tree: the "template" badge goes, "containerless" -> "no host element", "shadow" -> "shadow DOM", "×2" on repeat -> "2 items", "pending 2.3 s" -> "activating 2.3 s"; "Pending only" shows only while something is activating, as "Still activating (2)"; the tree count reads "32 components". Services: header row "Service", "Lifetime", "Created"; `●` -> "yes"; origin column only when more than one category is shown; container counts "11 services"; summary "11 services shown, 174 hidden by the filters". Router: "Test" -> "Check match", no `(aui-N)` in values, full paths always (checkbox removed), "url"/"title" -> "URL"/"Title". The H9 empty and loading states.

Acceptance: the before/after table in the change's design. E2E selectors updated; regenerate the Antora screenshots (`e2e/docs/playwright.config.ts`), light and dark, 360, 554 and 1200 px.

### Why these

- Item 1 is a real bug that leaves both surfaces blank: the worst "what is going on?" moment.
- Items 2 and 3 remove what a first look must decode: clipped and dead-end tabs, icon toggles that duplicate settings, a one-key destructive Reset, unlabelled Record/Clear/Pause, filters that do not show on or off.
- Items 4 and 5 make the inspector's actions visible (editing, watch, header) and shrink the first screen to state, with the rest one click away under "Internals".
- Item 6 gathers every word fix so the screenshots change once.

### Left out

Listed in `backlog.md` "## round-11 candidates": the section merges (Controller into Definition, Computed into Reactivity), in-place "Record origins" and "Show it" buttons, hiding Store and Router tabs on pages without them, the remaining double-click meanings, the Performance help sentence (needs a Chrome check), the Messaging `unsupported` notice, and the walkthrough gaps (popup, real traffic, Plugins with plugins, screen reader, 200 px after this round). Insight features from the backlog stay out (round 11 has the Profiler rethink in `profiler-rethink.md`).

### ASK USER

Not answered yet; the default applies until the user says otherwise.

- "Store Reset: remove the button and Shift+R (selecting @init and Jump to state does the same), or keep it as 'Back to initial state…' with a confirmation?" Default: remove.
- "Component header: three text buttons Elements, Sources, Editor in both the panel and the Elements pane, or only Elements and Sources with Editor in the ⋯ menu?" Default: three.
- "Remove the Highlight on hover toggle from the panel toolbar and the Follow Elements selection toggle from the pane toolbar (both stay in Settings, Alt+H stays)?" Default: remove both.
- "Property values: start editing on a single click (double-click keeps working)?" Default: yes.
- "Tab bar: one '»' More tabs menu at every width, replacing the dropdown below 400 px?" Default: yes.
- "Router: always show full paths and remove the Show full paths checkbox?" Default: yes.
- "Framework messages and channels: hidden by default behind 'Include Aurelia's own messages'?" Default: hidden.

## Next: round 11

Decided 2026-12-06 by the Project Owner with the Architect and the UX designer. User goal (verbatim): "rethink profiler - more waterfall typed profiling, promises (fetch) measurement, memory, leakage checks". Input: `profiler-rethink.md` (commit 092ff68) and spikes S1-S5 (results in `architecture.md` §17.6). Architecture decisions: `architecture.md` §17 (R11-0 to R11-6). Seven items in build order: ITEM 0 clears the round 10 QA defects first, then the waterfall (1-3), the Timeline link (4), memory (5) and the leak check (6). Item 5 can run in parallel with 2-4; item 6 needs 1 (owner stack) and 5 (Memory tab). Each item is one OpenSpec change under `openspec/changes/<id>/` with `proposal.md`, `design.md` (exact copy), delta specs and TDD `tasks.md`; the specs there are the binding acceptance criteria. Each item is sized for one developer in one session.

Rules per item, as in round 10: TDD for product code; `bun test`, `bun run lint` (zero warnings) and `bun run build` green; e2e for the touched tab green (headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture, `dist` and `dist-prod` for v2, before e2e); `openspec/specs/*`, `docs/user-guide.md` and the Antora pages updated in the same commit group as the behaviour; new UI copy follows `design-constraints.md` §10 (round 11 rows added in this plan) and the round 10 rule (hidden when it can never work on this page, visible words for every action, one place per action); no new dependency, permission or `chrome.debugger`; no pre-hook byte. Local only: no push, no PR, no publish.

### 0. `round-10-leftovers` (M) - round 10 QA

Status 2026-12-06: done (commits de0ceb4 to 3d31fbc, change archived as `2026-12-06-round-10-leftovers`).

Design: Aurelia 1 hides what never works there: "Clear counts" and the Settings row "Track updates" are not rendered, and Alt+U announces "Track updates needs Aurelia 2". Source links look and read the same everywhere: detail areas (Services, Router, Profiler, Timeline, inspector Errors) use the text buttons "Open in Sources" and "Open in editor" in that order, with the same disabled titles; the inspector header and stack frames keep "Sources" and "Editor". Services says "created" / "not created yet" in names, titles, details and announcements ("AuthService created"). The Timeline Event section shows "Type: Message" (never `event-bus`) and "Subscribers: 2". Icon-only controls get words: "Regex" (the `.*` toggle), "Refresh", "Show 3 new". Timeline and Profiler keep Record/Stop and Clear as words below 480 px; the toolbar wraps. The row "More actions" button opens its menu with Enter, Space, Shift+F10 and the ContextMenu key, the first item gets focus, Escape returns focus to the button. The Profiler's Aurelia 1 notice reads "… shows its navigations, messages and errors." with "Show in Timeline". The round 10 status lines above.

Acceptance: exact copy in the change; v1 fixture: no "Clear counts", no "Track updates" in Settings; Services option name "AuthService, singleton, app, not created yet"; Timeline at 400 px shows "Record" and "Clear". E2E: v1 Components toolbar and Settings; Services created flip; row menu by keyboard in real DevTools.

### 1. `profiler-activities` (L, one long session) - hook

Design: activities replace frames; view-model lifecycle and router hook spans with own and waiting time; template compile spans (`TemplateCompiler.prototype.compile`, real compiles only) and render spans; navigation spans from the publish tap; the owner stack; restore on Stop; snapshot version 3 with `timeOrigin`; `lifecycleHookSource` unwraps. Requests come in item 2; the panel keeps working on v3 through a temporary adapter until item 3 (activities shown as frames, hook spans folded into their activation).

Acceptance: a `binding()` promise settling after 30 ms gives a `hook` span `binding` with `waiting` 30 nested in its `activate`; after Stop the prototype hook is the original again and a later wrapper by someone else is kept; `loading()` gives a `router-hook` span under the navigation span labelled with the path; two clicks 500 ms apart give two activities, a 300 ms wait keeps one open, 30 s cuts with `cut: true`; 1,000 calls with profiling off read no clock; e2e: Open in Sources on `user-detail` `loading` while recording opens `user-detail.ts`.

### 2. `profiler-requests` (M) - hook, fixture

Design: `fetch`, XHR and `HttpClient.prototype.fetch` wrappers while recording; `by` from the owner stack (`in`) or `probably` when exactly one hook was waiting; Resource Timing join (5 ms for fetch/XHR, first unclaimed entry after the call for `HttpClient`); `timing: 'hidden'` without `Timing-Allow-Origin`; requests outside any activity and not started by a hook go to `otherRequests`. Fixture: `user-detail` `loading()` fetches `/users/<id>.json` through `@aurelia/fetch-client` (already installed with `aurelia`), plus a static `public/users/1.json`.

Acceptance: `fetch` inside `loading()` gets `by.how: 'in'`; a matched entry ends at `responseEnd`; a cross-origin entry with `requestStart` 0 gets `timing: 'hidden'`; after Stop `window.fetch` is the original; a poll every 50 ms during recording opens no activity; e2e: Reload and profile is not needed yet, Record on `/` then navigate to `/users/1` records `GET /users/1.json` with `by` = `user-detail loading`.

### 3. `profiler-waterfall` (L, one long session, with the round's Profiler screenshots) - panel

Design: Activities list and Waterfall tree replace the frame strip and the Flame graph; typed rows with own time solid and waiting hatched; legend toggles with words; Zoom in / Zoom out / Fit; 1,000-row cap with "Show 500 more"; detail line per row kind with "Select in Components", "Open in Sources", "Open in editor" and, for requests, "Copy URL"; Ranked columns "Own time", "Waiting", "Requests"; tokens `--wf-*` light and dark; Other requests entry; narrow layout. The v2 types and the adapter from item 1 go.

Acceptance: Down then Right on a collapsed activation expands it; the hook detail reads "user-detail · loading() · 212 ms · own 4.1 ms · waiting 208 ms · started 1 request"; pressing "Requests" in the legend hides request rows and sets `aria-pressed="false"`; Fit after Zoom in restores the range and keeps the selected row in view; after Stop the longest activity is selected; e2e: Record, click `+`, Stop lists "click → increment()" and the waterfall shows `counter` updates.

### 4. `profiler-timeline-links` (M) - panel, hook

Design: the Timeline Lifecycle layer goes (chip, row kind, settings value dropped on load, specs, e2e); "Show in Timeline" on activities and navigation rows; "Show in Profiler" on Timeline rows inside the shown profile, nothing otherwise; "Reload and profile" through the record-on-start injection with `{ profile: true }`.

Acceptance: the Layers toolbar is Events, Messages, Navigation, Errors; old settings with `lifecycle` load without error; a navigation row inside the profile shows "Show in Profiler" and selects that activity and row; e2e: Reload and profile on the v2 fixture lists a first activity "Navigation to /" containing `app` activate and the request rows of item 2.

### 5. `memory-counts` (M) - hook, panel

Design: a Memory tab after the Profiler with "Take snapshot", "Collect garbage" and "Clear"; a counts table with one column per snapshot and "Change"; "Page memory" only on cross-origin isolated pages, else one line pointing to Chrome's Memory panel; listener counts from `getEventListeners` without the extension's own; Aurelia 1 shows the rows that work and "Component counts and the leak check need Aurelia 2."

Acceptance: two snapshots with one more `user-card` show "+1" on "Components on the page"; a non-isolated page has no "Page memory" row and shows the note; Collect garbage title "Runs a full garbage collection. It may print an empty list in the Console."; e2e (real DevTools): Take snapshot, Add User, Take snapshot shows "+1"; v1 shows "DOM nodes in the app" and the v1 line, no "Check for leaks".

### 6. `leak-check` (L, one long session) - hook, panel, fixture

Design: the three-step guide (Start, Next, Check) in the Memory tab; `WeakRef` tracking on `deactivate` and `dispose`; owner attribution for window/document listeners, intervals, message subscriptions and signal listeners while armed; Check runs `queryObjects` and reports leaked components with reasons, growth between the round trips and "Kept for reuse by Aurelia"; fallback copy when no GC is possible. Fixture `?leak` adds `leaky-panel` (a `resize` listener added in `attached()` and never removed, and an un-disposed message subscription) on the About page.

Acceptance: a disposed controller whose `WeakRef` still dereferences after the GC is listed, a deactivated not-disposed one is under "Kept for reuse by Aurelia"; a `resize` listener added in `attached()` reads `Still listening on window for "resize" (added in attached())`; the hook holds no strong reference (fake `WeakRef` test); e2e (real DevTools): `?leak`, Start on Home, About and back, Next, again, Check lists `leaky-panel`; without `?leak` "No leaks found. Everything the second round trip removed was freed."

### Spike results (2026-12-06)

S1 to S5 all passed; three designs changed (details `architecture.md` §17.6):
- S1 `queryObjects` from the eval string forces a full GC, prints one `Array(0)` in the Console, does not switch panels: Collect garbage and "after garbage collection" ship.
- S2 `getEventListeners` works from the eval string but includes the extension's own listeners: the hook leaves them out.
- S3 the live `HttpClient` class is found without resolving, but interceptors delay the real fetch (31 ms in the spike): no fixed 50 ms join window for `HttpClient` records.
- S4 prototype wrap, inheritance and restore work, arrow-field hooks are not seen, `lifecycleHookSource` must unwrap, and compile spans come from `TemplateCompiler.compile` (the `Rendering.compile` cache is hit on every activation).
- S5 activities close as intended for navigations, clicks and waits; polling flooded the list: requests not started by a hook neither open nor extend activities ("Other requests").

### Why these

- ITEM 0 first: the round 10 defects are small, and the Profiler copy of items 3 and 4 builds on the same words and toolbar rules.
- Items 1-3 are the user's "waterfall typed profiling" and "promises (fetch) measurement"; hook before panel so the panel is built against real data.
- Item 4 removes the one duplicate surface (Lifecycle durations) and links what remains both ways.
- Items 5-6 are "memory, leakage checks", counts first because the leak check reuses the tab, the counts and the growth rows.

### Left out

Round 12 (`backlog.md` "## round-12 candidates"): Aurelia 1 waterfall, requests, component counts and leak check; request, hook and router-hook spans in Chrome's Performance track; export, import and compare profiles; fetch body time; attribution across `await` (`AsyncContext`); Long Animation Frames correlation; drag-to-zoom; `setTimeout` attribution; the round-11 candidates list of round 10 (still open).

### ASK USER

Answered by the user on 2026-12-06 with the defaults of `profiler-rethink.md` §11:

- "Replace the Flame graph with the Waterfall, keeping Ranked?" Answer: yes, replace; Ranked stays.
- "Remove the Timeline's Lifecycle layer, so component durations live only in the Profiler (with links both ways)?" Answer: yes.
- "Memory and the leak check: a separate Memory tab, or a Timing/Memory switch inside the Profiler?" Answer: a separate Memory tab.
- "If spike S1 shows that Collect garbage prints one empty list in the Console, ship it with that said in its title?" Answer: yes; title "Runs a full garbage collection. It may print an empty list in the Console."
- "Show Chrome's rough heap figure (`performance.memory`)?" Answer: no; only Chrome's measured page memory on cross-origin isolated pages.
- "Request labels: path only in rows, full URL in the detail line with Copy URL?" Answer: yes.
- "After Stop, select the longest activity or the last one?" Answer: the longest.
- "Aurelia 1 waterfall and leak check in round 12?" Answer: yes.

## Next: round 12

Status 2026-12-06: all six items are built (commits 06f77f0 to b8990ea) and QA-verified (round 12 QA: passed, no blocking defect). The open QA defects are round 13 items 1 and 2.

Decided 2026-12-06 by the Project Owner with the Architect and the UX designer. Input: the user's feedback after testing round 11 in real Chrome (seven points: Timeline duplicates and navigation rows without a target, no way to try the Plugins tab, a confusing Reactivity section, the Profiler detail at the bottom, wheel zoom, Open in editor with JetBrains, spacing). Investigation results and decisions: `architecture.md` §18 (R12-1 to R12-6). Six items in build order: bug fixes first (1, 2), then the plugins fixture (3), the Profiler layout (4), the Reactivity rethink (5) and the spacing pass with the round's screenshots last (6). Each item is one OpenSpec change under `openspec/changes/<id>/` with `proposal.md`, `design.md` (exact copy), delta specs and TDD `tasks.md`; the specs there are the binding acceptance criteria. Each item is sized for one developer in one session.

Rules per item, as in rounds 10 and 11: TDD for product code; `bun test`, `bun run lint` (zero warnings) and `bun run build` green; e2e for the touched tab green (headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture, `dist` and `dist-prod` for v2, before e2e); `openspec/specs/*`, `docs/user-guide.md` and the Antora pages updated in the same commit group as the behaviour; new UI copy follows `design-constraints.md` §10 (round 12 rows added in this plan) and the round 10 rule (hidden when it can never work on this page, visible words for every action, one place per action); no new dependency, permission or `chrome.debugger`; no pre-hook byte. Local only: no push, no PR, no publish.

### 1. `page-changes-and-navigation-rows` (M) - user point 1

Root cause (reproduced, `architecture.md` §18.1): Chrome 158's DevTools (the user's Chrome) calls `setInspectedURL` on `Page.navigatedWithinDocument`, so `chrome.devtools.network.onNavigated` now fires on every router `pushState`. The extension treats each one as a new page: the Timeline resets `lastSeq` to 0 without clearing its list and re-reads the whole hook buffer, so every navigation re-adds all earlier rows (1 + 3 + 5 + 7 = 16 rows after three navigations). The same event also empties Messaging, Store and the update and error counts, ends a running pick and reinstalls the hook. Chrome for Testing 151 (the e2e browser) does not fire it, which is why e2e stayed green.

Design: one check in the debug host: on `onNavigated` it reads the page's `performance.timeOrigin` and tells consumers "page changed" only when it differs from the last one (a new document); a same-document URL change becomes "URL changed" and resets nothing. `devtools.ts` makes the same check before reinstalling the hook. The Timeline also resets `lastSeq` only when the hook's `getTimeline` reports a different `timeOrigin`, so duplicates cannot come back from any other path. Navigation rows name their target: "Navigating to /users/1", "Navigated to /users/1", "Navigation to /users/fail failed: <error>", "Navigation to /about cancelled", "Navigated to /users/1 (redirected from /old-users)"; on "Navigated" the Component column shows the routed component (deepest routed component, a link that selects it), and the Event section lists Path, Trigger, Components.

Acceptance: unit: an `onNavigated` with an unchanged `timeOrigin` calls no page listener and the Timeline list keeps 9 rows; a changed `timeOrigin` resets as today; a snapshot with a new `timeOrigin` re-reads from 0, the same one never does; row titles above exactly; `user-detail` in the Component column after "Navigated to /users/1". E2E (CfT, real DevTools): three link clicks while recording give exactly 1 page load row and 3 "Navigating to"/"Navigated to" pairs, and the Navigation chip reads "Navigation 7"; Messaging keeps its messages across a link click. Manual: the user confirms on Chrome 158.

### 2. `editor-open-check` (S-M) - user point 6

Root cause (`architecture.md` §18.2): the JetBrains built-in server answers 404 to any request whose `Origin` or `Referer` is `chrome-extension://…` while "Allow unsigned requests" is off (checked on this machine against WebStorm 2026.3.0.1 on 63342 with `/api/about`: 200 without, 404 with either header). The extension fetches `/api/file/…` with `mode: 'no-cors'`, ignores the answer and always says "Opened … in JetBrains IDEs". It cannot be fixed from our side alone when the IDE rejects us; it can be made honest and, where Chrome sends no referrer, made to work.

Design: the JetBrains preset fetches with `referrerPolicy: 'no-referrer'` and `credentials: 'omit'` and reads the status (the extension's host permissions make the response readable; checked in CfT 151: `type basic`, status 200 on `/api/about`). 2xx: "Opened src/x.ts:12 in WebStorm" (product name from `/api/about`, else "your JetBrains IDE"). 404 or 403: "WebStorm did not open the file. In WebStorm open Settings, search for "Allow unsigned requests", turn it on and try again. The path is copied." No answer: "No JetBrains IDE answers on port 63342. Start the IDE, or change the port in the URL in Settings. The path is copied." plus, when found by `/api/about` on 63343-63352, "WebStorm answers on port 63343.". Other http templates read the status the same way; non-http schemes (VS Code, Zed) keep `window.open`. The Settings editor hint under JetBrains names the same setting.

Acceptance: unit: status 200, 404 and a network error give the three messages exactly; the path is copied on both failures; no "Opened" on failure; the fetch carries `referrerPolicy: 'no-referrer'`. E2E (CfT): with a local stub server answering 404 on a test port, Open in editor shows the 404 message. Manual: the user's WebStorm opens `user-card.ts` with the setting on, and gets the message with it off.

### 3. `plugins-fixture-switch` (S) - user point 2

Design: the v2 fixture home page gets a visible "Plugins" card: off: "Plugins are off. Turn on plugins (i18n, validation, dialog and the Cart page-API plugin)" as a link to `?plugins`; on: "Plugins are on: i18n, validation, dialog, Cart. Turn off plugins" and a "Forms" link in the nav bar. The v1 fixture gets the same card with `?plugin`, which registers a page-API "V1 Cart" plugin (today only the e2e test registers one). Default stays off, so the e2e checks for "no Plugins tab without plugin panels" keep their meaning. Then verify in real DevTools that the Plugins tab shows real content for each plugin (Plugins tab: "i18n" with Current locale and Change locale, "Dialogs" with Open dialogs, "Cart" with Items and Add item; Validation is an inspector section of the `/forms` page component with Errors and Validate now); missing or empty content found there is fixed in this item or listed in the backlog with the reason.

Acceptance: E2E (real DevTools): from `/` the link turns plugins on, the Plugins tab appears and lists "Cart", "i18n" and "Dialogs", each with at least one row; on `/forms` the inspector shows a "Validation" section; Turn off plugins hides the tab again. v1: the switch shows the Plugins tab with "V1 Cart". Fixture `bun.lock` without `private-registry.example`.

### 4. `profiler-detail-and-zoom` (M) - user points 4 and 5

Design: under the toolbar and above the waterfall one bar holds the row-type legend (Navigation, Components, Hooks, Router hooks, Requests, Templates, Updates, the Waiting key) and Zoom in / Zoom out / Fit. Directly under the waterfall a "Details" region (`role=region`, label "Selected row") shows the selected row's lines (today's detail text, unchanged) and its actions in this order: Select in Components, Open in Sources, Open in editor, Show in Timeline, Copy URL (requests). Nothing about the selection stays in the bottom status line. Ctrl+wheel (and trackpad pinch, which arrives as a `wheel` with `ctrlKey`) zooms by ×1.25 per notch around the pointer's time, clamped to 1-64; plain wheel scrolls as before; Cmd+wheel on macOS too. Titles: "Zoom in (+, or Ctrl+wheel)", "Zoom out (-, or Ctrl+wheel)", "Show the whole activity (0)".

Acceptance: unit: DOM order toolbar → legend bar → waterfall → Details; `wheel` with `ctrlKey` and `deltaY < 0` zooms in and keeps the time under the pointer within 1 px; without `ctrlKey` the zoom does not change and `preventDefault` is not called; titles exactly. E2E: Record, click `+`, Stop: the Details region is visible without scrolling at 800×600 and has "Select in Components".

### 5. `data-flow-chains` (L, one long session) - user point 3

User requirement (verbatim intent, recorded in the change): for a binding or bindable property of the selected component show (a) the binding itself, (b) its binding mode by Aurelia's own names toView, fromView, twoWay, oneTime ("well known and to prefer"; a tooltip may add the direction, e.g. "parent → component"), (c) the change listeners in the same component that react to it (`xxxChanged`, `propertyChanged`, `@watch`, getters reading it), (d) where the value comes from upstream, following the chain up through parents, (e) where it goes downstream (child components bound to it) and whether those react too. Every hop selects that component and property. Aurelia 2 first; Aurelia 1 shows what it can.

Design: the Reactivity section becomes one list of properties ("data flow chains"), bindables first, each row "count · bindable · twoWay" opening into three groups: "Comes from" (the parent binding and up the chain), "Reacts here" (callbacks, watchers and getters in this component) and "Goes to" (child bindings, each with its mode and its own "reacts" count). The Graph view, its List/Graph switch and the stored view setting go; the getter dependency data stays as the "Reacts here" getters and "reads" lines. Binding modes use the four Aurelia names everywhere (Template section, Bindables, chains), with `title` "toView: parent → component" etc.; the hook's wrong mode numbers (`fromView` 4 shown as twoWay, `twoWay` 6 shown as default) are fixed. Hook: `getDataFlow(componentId)` replaces `getReactivity`. Aurelia 1: modes, Comes from, Goes to, `xxxChanged` and `propertyChanged`; getters only through `@computedFrom`; the note "@watch and getter dependencies need Aurelia 2".

Fixture (v2): `<counter value.two-way="counter">` in `app.html`; `counter` gains `valueChanged()`, `get doubled()`, a `@watch('value')` method `logValue` and a child `<counter-badge count.bind="value">` whose `countChanged()` exists; v1 fixture gets the same chain without `@watch`. Acceptance: on `counter`'s `value`: mode "twoWay" with title "twoWay: parent ⇄ component"; Comes from "app · counter"; Reacts here "valueChanged()", "@watch logValue()" and "get doubled"; Goes to "counter-badge · count" with "toView" and "reacts: countChanged()"; clicking "app · counter" selects `app` and focuses its `counter` row. Template section shows "fromView" for `value.from-view` (was "⇄"). v1 fixture: modes and Comes from shown, plus the note. E2E in real DevTools for both.

### 6. `spacing-scale` (M, with the round's screenshot pass) - user point 7

Design: `--space-1` 2 px, `--space-2` 4 px, `--space-3` 8 px, `--space-4` 12 px, `--space-5` 16 px in `tokens.css`. Rules: sections are separated by `--space-4`, groups inside a section by `--space-3`, rows by `--space-1` (dense lists keep their row height), controls in a bar by `--space-2`; nested content is indented one step (`--space-4`) per level; section bodies are padded `--space-2` `--space-3`. Every `margin`/`padding`/`gap` in `sidebar-app.css` and the tab CSS uses a token or 0; a lint-style unit test fails on a raw px spacing value outside `tokens.css` (1 px borders excepted). Then regenerate all screenshots (`e2e/docs/screenshots.spec.ts`).

Acceptance: unit test for raw spacing values green; visual check against the screenshots at 360, 554 and 1200 px light and dark; no layout shift in e2e row-height assertions.

### Why these

- Items 1 and 2 are defects the user hit in real Chrome; item 1 also empties Messaging and Store on every link click in Chrome 158, so it goes first.
- Item 3 unblocks the user's own test of the Plugins tab, which round 10 hid without a way to see it.
- Item 4 is a layout change on top of round 11's Profiler, small and self-contained.
- Item 5 is the user's own design for Reactivity; it touches the hook, the inspector and both surfaces, so it gets a long session after the smaller items.
- Item 6 touches every CSS file and regenerates the screenshots, so it goes last.

### Left out

Round 13 candidates in `backlog.md` "## round-13 candidates": a JetBrains Toolbox (`jetbrains://`) preset, a port picker for several JetBrains IDEs, Aurelia 1 waterfall, requests and leak check (round 12 candidates 1-3 still open), the rest of the round 12 and round 11 candidate lists.

### ASK USER

Defaults used until the user answers (work does not wait):

- "Navigation row words: 'Navigating to /users/1' and 'Navigated to /users/1', with the routed component in the Component column?" Default: yes.
- "JetBrains: when the IDE refuses, we only tell you to turn on 'Allow unsigned requests' and copy the path. Add a JetBrains Toolbox (`jetbrains://`) preset as a second way?" Default: no, backlog (needs Toolbox and the project name).
- "Several JetBrains IDEs running (here WebStorm on 63342, RustRover on 63343): keep the port in the URL template and only name the other ports in the failure message?" Default: yes.
- "Fixture plugins: visible switch on the home page, off by default (keeps the 'no Plugins tab' checks)?" Default: yes.
- "Reactivity: remove the Graph view and keep only the data flow list?" Default: yes, remove it; the chain list is the one view.
- "Keep the section name 'Reactivity' or rename it 'Data flow'?" Default: keep "Reactivity"; the list inside is titled by property.
- "Binding mode names replace the arrows (←, →, ⇄) in the Template section too?" Default: yes, the four Aurelia names everywhere, direction in the tooltip.

## Next: round 13

Status 2026-12-06: all six items are built (commits 7600e9c to 509f3f2) and QA-verified (round 13 QA: passed, no blocking defect; `bun test` 2343/2343, Playwright 487/490 on the first run, the 3 failing extension file checks fixed). The open QA defects are round 14 item 1; compare two profiles moved to the round 15 draft.

Decided 2026-12-06 by the Project Owner with the Architect and the UX designer. The user asked for the next round without naming items. Sources, in this order: the open defects of the round 12 QA report, the `backlog.md` round-13, round-12 and round-11 candidate lists, and what the user found confusing in rounds 10-12. Decisions: `architecture.md` §19 (R13-1 to R13-6). Six items in build order: the QA defects first (1, 2), then Aurelia 1 parity, which the user put in round 12 and which round 12's feedback items pushed out (3, 4, 5), and saving profiles last (6). Each item is one OpenSpec change under `openspec/changes/<id>/` with `proposal.md`, `design.md` (exact copy), delta specs and TDD `tasks.md`; the specs there are the binding acceptance criteria. Each item is sized for one developer in one session.

Rules per item, as in rounds 10-12: TDD for product code; `bun test`, `bun run lint` (zero warnings) and `bun run build` green; e2e for the touched tab green (headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture, `dist` and `dist-prod` for v2, before e2e); `openspec/specs/*`, `docs/user-guide.md` and the Antora pages updated in the same commit group as the behaviour; the round 10 rule (hidden when it can never work on this page, visible words for every action, one place per action); binding modes only as toView, fromView, twoWay, oneTime; spacing only from `--space-1`..`--space-5`; no new dependency, permission or `chrome.debugger`; no pre-hook byte. Local only: no push, no PR, no publish.

### 1. `round-12-leftovers` (S) - QA round 12 defects 1, 2 and 4

Design: the Timeline Event section's "Show subscribers" becomes a `text-btn` and the first button of the links line, before "Show in Router" and "Show in Profiler", so it looks and sits like them. The positioned controls use the spacing scale: "Show <n> new" at `right: var(--space-4)`, `bottom: var(--space-3)`; waterfall bars inset `var(--space-2)`; the Regex toggle at `right: var(--space-1)`; `tests/spacing.spec.ts` also checks `top`, `right`, `bottom` and `left`, with the disclosure triangle (`.disclosure::before`, drawn geometry) as its one named exception. Below 480 px the Profiler's "Selected row" lines wrap instead of ending in an ellipsis.

Acceptance: unit: the spacing check flags `right: 12px` and passes the whole tree; the Show subscribers button has class `text-btn` and is the first child of the links line. E2E: at 360 px the Selected row region has no element with `text-overflow: ellipsis` and `scrollWidth <= clientWidth`; Messages row → "Show subscribers" still opens Messaging.

### 2. `jetbrains-ide-pick` (S-M) - QA round 12 defect 3, backlog round-13 item 2

Design: a 404 from `/api/file` while `/api/about` (same request options) answers 200 is a missing file, not a refusal: "WebStorm could not find C:/dev/app/src/user-card.ts. Check that the project root in Settings is the folder WebStorm has open. The path is copied." Only a 403/404 with `/api/about` also refused keeps the "Allow unsigned requests" message. With the JetBrains preset, Settings shows a select "IDE" filled by one scan of 63342-63352 when the preset is shown: "WebStorm (port 63342)", "RustRover (port 63343)"; none found: one option "Port 63342 (no IDE found)" and the button "Search again". The choice is stored as `port` in `au-devtools.editor` and replaces the port of the JetBrains template; the no-answer message says "… Start the IDE, or choose another IDE in Settings." instead of "change the port in the URL".

Acceptance: unit: file 404 + about 200 gives the missing-file message, file 404 + about 404 the refusal message; port 63343 stored gives `http://localhost:63343/api/file/…`; the select lists the stub IDEs in port order. E2E: two stub servers on free test ports answer `/api/about` as "WebStorm" and "RustRover" (scan range injectable for the test); choosing RustRover opens through its port; a missing file gives the missing-file message.

### 3. `aurelia1-navigation-rows` (S-M) - backlog round-13 item 7

Design: on Aurelia 1 the Timeline's Navigation rows come from the v1 router tap (`router-v1.ts`, already mapped to `au:router:navigation-*` for Router History) and use the same words as Aurelia 2: "Navigating to /users/1", "Navigated to /users/1", "Navigated to /users/1 (redirected from /old-users)", "Navigation to /users/9 cancelled", "Navigation to /fail failed: <error>". "Navigated to" rows name the routed view model (the deepest `viewPortInstructions[*].controller.viewModel` of `router.currentInstruction`) in the Component column. `pushState`/`replaceState`/`popstate` rows that a router navigation caused are no longer recorded; history changes without a router navigation stay as today. `router:navigation:*` publishes stay out of Messages (they are framework channels).

Acceptance: unit: the v1 tap gives the five titles above; a `pushState` inside a running v1 navigation records no row. E2E (v1 fixture, real DevTools): clicking About then User 1 while recording gives exactly 2 "Navigating to" and 2 "Navigated to" rows and no `pushState` row, the second "Navigated to /users/1" row shows `user-detail`; the old v1 option regex in `aurelia1-devtools.spec.ts` changes with it.

### 4. `aurelia1-profiler` (L, one long session) - backlog round-12 items 1 and 2

Design: the Profiler tab shows on Aurelia 1. While recording, the hook wraps the v1 `Controller.prototype` `bind`, `attached`, `detached` and `unbind` (components: "activate" from `bind` to the end of `attached`, "deactivate" from `detached` to the end of `unbind`), the view-model prototype hooks `bind`, `attached`, `detached`, `unbind` (Hooks) and the router hooks `canActivate`, `activate`, `canDeactivate`, `deactivate` (Router hooks), with the round 11 wrap-and-restore helper; navigations come from the v1 router tap (item 3). The round 11 fetch and XHR wrappers record requests with the running v1 hook as owner (`aurelia-fetch-client` calls the global `fetch`). Rows that never exist on Aurelia 1 (Templates, Updates) are not in its legend. The notice "The Profiler needs Aurelia 2" goes; Ranked works from the activation spans. Activity names as on Aurelia 2 ("Navigation to /users/1", "user-card activate"); the fallback is "Activity" instead of "Updates", because Aurelia 1 has no Updates rows.

Acceptance: unit (v1 doubles): `startProfiling` on a v1 page returns `recording: true`; a `bind`/`attached` pair gives one activate span with `bind` and `attached` hook spans under it; `activate` returning a promise gives a router-hook span with `waiting`; stopping restores every patched prototype. E2E (v1 fixture, real DevTools): the tab list has Profiler; Record, click User 1, Stop: the longest activity is "Navigation to /users/1" with rows `user-detail` activate, `activate` (router hook) and a request row from `user-detail`; Select in Components selects `user-detail`.

### 5. `aurelia1-memory-and-leaks` (M-L) - backlog round-12 item 3

Design: `getMemoryCounts` counts on Aurelia 1 too: components (bound v1 controllers with a custom element behavior), views (bound views of template controllers), bindings (`view.bindings` of bound views), message subscribers (`aurelia-event-aggregator` `eventLookup` handlers plus `messageHandlers`), signal subscribers (`BindingSignaler.signals`). The Aurelia 1 line under the table goes. The leak check runs on Aurelia 1: while armed the v1 `Controller.prototype.unbind` wrapper keeps `WeakRef`s of removed components; listener and interval attribution and the event aggregator subscription reason use the v1 owner stack from item 4. A removed component is "kept for reuse by Aurelia" when its view is still held by a bound `if`/`else` or by the router's view cache, checked once at Check. Fixture: the v1 fixture gets the same `leaky-panel` as v2 (a `resize` listener added in `attached` and a `leaky:ping` subscription added in `bind`, never removed), shown with `?leak` on Home with the button "Toggle leaky panel" (`if` with `cache: false`).

Acceptance: unit: v1 doubles give the five counts; a removed v1 component alive after the fake GC is listed with "Still listening on window for "resize" (added in attached())". E2E (v1 fixture, real DevTools): two snapshots around opening User 1 show "+1" on Components on the page; the leak check with two "Toggle leaky panel" round trips lists `leaky-panel ×1` with the resize and `leaky:ping` reasons.

### 6. `profile-export-import` (M) - backlog round-12 item 5 (without compare)

Design: with a profile shown the Profiler toolbar gets "Save" (title "Save this profile as a JSON file. It contains this page's component names and request URLs."); "Load" is always there (title "Load a profile saved with Save"). Save downloads `aurelia-profile-<host>-<yyyy-mm-dd-hhmm>.json` holding `{ format: 'aurelia-devtools-profile', version: 1, savedAt, page: { url, aureliaVersion }, profile: ProfileSnapshotV3 }`. Load reads one file through a hidden file input, validates the shape and the version, and shows it like a recorded profile with a line above the activities: "Loaded from aurelia-profile-localhost-2026-12-06-1412.json (saved 2026-12-06 14:12 from http://localhost:4173/users/1)." and "Close" to return to the live profile. Actions that need the live page (Select in Components, Open in Sources, Open in editor, Show in Timeline) are disabled with the title "Not available for a loaded profile"; Copy URL works. A wrong file: "This file is not an Aurelia DevTools profile." or "This profile was saved by a newer version of the extension." Compare side by side stays in the backlog.

Acceptance: unit: Save → Load round-trips a snapshot equal by `JSON.stringify`; a JSON without `format` or with `version: 2` gives the two errors exactly; the loaded line text exactly; the four actions are disabled with the title. E2E: Record, Stop, Save (Playwright download), Clear, Load the file: the same activity names are listed and the loaded line is shown.

### Why these

- Items 1 and 2 are the open QA defects; item 2 also takes the port picker because it touches the same code and Settings field.
- Items 3, 4 and 5 are the Aurelia 1 parity the user asked for in round 12 (waterfall, requests, counts and leak check) and the v1 half of round 12's navigation rows; 3 comes first because 4 builds its navigation spans on it, and 4 before 5 because the leak reasons reuse its v1 owner stack.
- Item 6 lets a user keep and share a profile, the most asked-for Profiler gap after Aurelia 1; it is panel-only and does not touch the hook.

### Left out

Round 14 candidates in `backlog.md` "## round-14 candidates": compare two profiles, drag-to-zoom and re-layout on resize, Performance track span types, fetch body time, Long Animation Frames, `AsyncContext`, isolated page memory e2e, retainer hints, router hooks in the inspector's lifecycle list, data flow through repeat/`with` and for Aurelia 1 getters, JetBrains Toolbox preset, the Chrome ≥ 158 e2e (blocked), the round-11 candidates (inspector merges, Record origins in place, Show it, hiding Store/Router tabs, double-click meanings, dependency name links, Performance help sentence, Messaging `unsupported` notice, walkthrough gaps, activation wording).

### ASK USER

Defaults used until the user answers (work does not wait):

- "Open in editor: when WebStorm answers but cannot find the file, say 'could not find <path>, check the project root' instead of the 'Allow unsigned requests' hint?" Default: yes.
- "JetBrains: choose the IDE in Settings from a list of the IDEs found on ports 63342-63352, scanned when you open Settings with the JetBrains preset?" Default: yes, one scan per Settings visit plus "Search again".
- "Aurelia 1: drop the `pushState`/`replaceState`/`popstate` Timeline rows that a router navigation caused, keeping only 'Navigating to'/'Navigated to'?" Default: yes; history changes without a router navigation stay.
- "Aurelia 1 Profiler without Templates and Updates rows (Aurelia 1 has no hook for them)?" Default: yes, the legend shows only the row types that exist.
- "Saved profiles contain request URLs (with query strings) and component names: save them as they are?" Default: yes, as they are; the Save title says so.
- "Compare two profiles side by side in this round?" Default: no, round 14; Load shows one profile at a time.

## Next: round 14

Status 2026-12-06: all six items and the user's Memory feedback item `useful-leak-check` are built (commits 7c32633 to 1a55693) and QA-verified (round 14 QA: passed, no blocking defect; `bun test` 2442/2442, Playwright 502/503 on the first run, the one flaky Components tree-settings check fixed, Aurelia 1 specs 90/90 over three runs, docs screenshots 16/16 with the stale open-actions screenshots regenerated; pre-hook 3939 bytes; no measurable route cost from Timeline or Profiler recording on the v2 fixture). None of the seven changes is archived yet.

Decided 2026-12-06 by the Project Owner with the Architect and the UX designer. The user asked to "start round 14 with the defaults and plan the next one"; every ASK USER below is answered with its default on 2026-12-06. Sources, in this order: `tool-comparison-round-14.md` (its "Round 14 proposal", each claim checked against the code first, results below), the open defects of the round 13 QA report, and the `backlog.md` round-14 and older candidate lists. Decisions: `architecture.md` §20 (R14-1 to R14-6). Six items in build order: the QA defects first (1), the pre-hook clean-up next because it has a stop rule (2), then the selection and Store items that reuse existing code (3, 4), and the two M items last (5, 6). Each item is one OpenSpec change under `openspec/changes/<id>/` with `proposal.md`, `design.md` (exact copy), delta specs and TDD `tasks.md`; the specs there are the binding acceptance criteria. Each item is sized for one developer in one session.

Rules per item, as in rounds 10-13: TDD for product code; `bun test`, `bun run lint` (zero warnings) and `bun run build` green; e2e for the touched tab green (headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture, `dist` and `dist-prod` for v2, before e2e); `openspec/specs/*`, `docs/user-guide.md` and the Antora pages updated in the same commit group as the behaviour; the round 10 rule (hidden when it can never work on this page, visible words for every action, one place per action); binding modes only as toView, fromView, twoWay, oneTime; spacing only from `--space-1`..`--space-5`; no new dependency, permission or `chrome.debugger`. Pre-hook: at most 3940 bytes built (user decision 2026-12-06: no growth); only item 2 touches it. Local only: no push, no PR, no publish.

### Comparison claims checked (2026-12-06)

- Verified: the pre-hook leaves an `Object.prototype.eventLookup` setter (`trapEventAggregators`) and a `__REDUX_DEVTOOLS_EXTENSION__` accessor returning a `Proxy` on every page, Aurelia or not; `teardown()` runs only on opt-out. This also breaks our own spec "Pre-hook is inert on non-Aurelia pages" ("SHALL NOT patch prototypes"). A prototype of the fix (stand down 3 s after `load`) built to 3962 bytes, and to 3927 after dropping the duplicate `__AURELIA_DEVTOOLS_VERSION__` write and the opt-out helper's default parameters: it fits the 3940 budget.
- Verified: the Store tap makes a full `JSON.stringify` + `JSON.parse` copy per action, keeps both for up to the Timeline buffer size (500, at most 5000), diffs every pair, and has no byte cap and no Pause (Messaging has one).
- Verified: no selection restore after a reload; the selection is keyed by per-instance ids that a new document never reuses.
- Partly verified: "editing is limited". Nested rows are editable in the UI, but the write goes through the legacy `updateValues`, which assigns on the row's own object without a path, result or error; array items are assigned by index, which Aurelia's array observer does not see; no add or delete; Store state is read-only.
- Verified: no Event Timing or Long Animation Frames observer (`PerformanceObserver` is used only for resource timing in `requests.ts`).
- Verified: Evaluate and console references use `new Function` in the page (`install.ts`, `console-refs.ts`), so a strict CSP without `unsafe-eval` would break them; behaviour on such a page is untested (round 15 `compat-checks`).
- Verified: the v2 fixture pins `2.0.0-rc.2`; no e2e runs against a newer or `next` Aurelia 2.
- Corrected: "Settings opens 11 requests" (QA defect 4) is the round 13 design (R13-2 budget), not a bug in the scan; the noise comes from scanning on every Settings visit, which item 1 changes.
- Not checked: "Aurelia 1 has no editor link in the inspector", Edge loading the unpacked build, the AMO/Chrome store review claims (outside the code).

### 1. `round-13-leftovers` (S) - QA round 13 defects 1-4

Design: `selectComponent` with an id not in the current tree keeps it pending and reads the tree once more; still missing: "This component is no longer on the page." (live region). `parseProfileFile` checks every activity, span and other request (numbers, trigger kinds, arrays, depth ≤ 64); unknown span kinds still load as "Other". The profiler e2e checks that `counter` is ranked, not that it is first. Settings no longer scans when it opens: `EditorPrefs` stores `product` with `port` and the select shows "RustRover (port 63343)"; the scan runs when the user switches to the JetBrains preset and on "Search again".

Acceptance: unit: unknown id, next tree has it: one more read, row selected; next tree lacks it: selection unchanged and the exact text; three broken files refused, `future-kind` loads; opening Settings with stored JetBrains prefs makes zero requests. E2E: a navigation row's component link pressed right after clicking User 1 selects `user-detail`; the profiler e2e passes `--repeat-each=5`.

### 2. `quiet-on-other-sites` (S-M) - comparison proposal 1

Design: 3 s after the page's `load` event, when no Aurelia app was detected and no event aggregator was seen, the pre-hook removes its `eventLookup` setter and restores `__REDUX_DEVTOOLS_EXTENSION__` (keeping a real extension assigned meanwhile); its listeners and the hook global stay, so later apps are still detected. Bytes paid for by removing the duplicate `__AURELIA_DEVTOOLS_VERSION__` write, the opt-out helper's default parameters and the second `200` constant; size check lowered to 3940. Stop rule: if the build is above 3940 after that, revert and move the item to round 15 with the numbers. User guide section "What the extension does on other pages".

Acceptance: unit (fake timers): plain page stands down; real extension kept; Aurelia page and seen aggregator keep everything; a late `au-started` is still detected. E2E: `non-aurelia.html`, 4 s after load: no `eventLookup` descriptor on `Object.prototype`, no `__REDUX_DEVTOOLS_EXTENSION__`. Build: `prehook.js` ≤ 3940 bytes.

### 3. `keep-selection-on-reload` (S) - comparison proposal 4

Design: the Components tab keeps the selected component's path of names with same-name sibling positions; after a new document it selects the same path when a tree with it arrives within 5 s ("Selected user-card again after the page reloaded.", live region only), else the deepest ancestor with a line above the inspector ("user-detail is not on the reloaded page. Selected its closest ancestor app."). A user or cross-tab selection ends the restore. Panel only; not for hot module reloads or same-document navigations.

Acceptance: unit: same structure with new ids selects the second `user-card`; missing component selects the ancestor with the exact line; a user selection first wins. E2E: reload keeps the second `user-card` selected.

### 4. `store-budget-and-pause` (S) - comparison proposal 2

Design: per store at most 8 MiB of kept state JSON; past it the oldest states after row 0 are dropped (`stateDropped`), rows stay. States over 1 MiB are not diffed (`tooLarge`: "Too large to compare (over 1 MB)."). Store toolbar "Pause"/"Resume" after "Dispatch…" with Messaging's words; while paused the page skips copy and diff; a new document records again.

Acceptance: unit: 20 actions on a 1 MiB state stay within budget with row 0 and the newest kept; a 2 MiB change is not diffed; paused actions are not copied; the dropped-state and too-large texts exactly. E2E: Pause, two store clicks, Resume, one click: one new row.

### 5. `deep-editing` (M) - comparison proposal 5, backlog next #9

Design: hook calls `setPropertyPath`, `addPropertyEntry`, `deletePropertyEntry` walk from the view-model along the row path; array items change through `splice`/`push`, object keys by assignment; Maps, Sets, getters and frozen objects are refused ("This value cannot be changed here"). Nested edits use them with the existing pending and error states; More actions gets "Add item", "Add property" and "Delete". The legacy `updateValues` is removed. Store leaves stay read-only (round 15).

Acceptance: unit: array edit calls `splice(1, 1, 'b')`; missing step and Map errors exactly; Add item sends `addPropertyEntry(id, ['tags'], null, 42)`; v1 delete splices. E2E: editing `users[0].name` changes the first card; deleting `users[1]` removes a card and its tree row.

### 6. `slow-interactions` (M) - comparison proposal 6, backlog round-14 #5

Design: while recording the hook observes Event Timing (≥ 200 ms) and Long Animation Frames; the profile gets optional `interactions` with input delay, processing, presentation, owner and longest script. The Activities list ends with "Slow interactions (<n>)" when there are any; rows "click on button "Slow click", 312 ms" with a three-part bar; Selected row lines and "Show activity", "Select in Components", "Open in Sources". Saved files carry them (format version unchanged). v2 fixture gets a "Slow click" button (300 ms busy-wait).

Acceptance: unit: phases from one entry, grouping by interaction id, longest script, observers disconnected, unsupported browsers leave the field out; detail lines exactly. E2E: record, Slow click, Stop: "Slow interactions (1)" and the row name.

### Why these

- Item 1 holds the round 13 QA defects that matter to users (a link that does nothing, a file that can break the render, console noise) and the flaky test that hides real failures.
- Items 2-6 are the comparison's proposal minus `compat-checks`: each claim checked true in the code, each a shared pain point of other tools (breaking unrelated sites, freezing on large state, losing the selection, editing only the top level, not knowing why a click was slow).
- `compat-checks` goes to round 15: it is test infrastructure with no user-visible change except the CSP message, needs a second fixture install from the network, and its CSP part is a better fit after item 2 shows how quiet the pre-hook can be.

### Left out

Round 15 candidates in `backlog.md` "## round-15 candidates" and the draft below: compat checks, Store leaf editing, compare two profiles, in-place switches (Components only, Expand/Collapse all, Track updates and Record origins offered in place, Show it), Aurelia warnings, Show in Network and Copy as Markdown, and the rest of the comparison's ideas.

### ASK USER

Answered with the defaults on 2026-12-06 (the user said "start round 14 with the defaults"):

- "Pre-hook on pages without Aurelia: stand down 3 seconds after the page's load event when no Aurelia app and no event aggregator was seen? Apps that start later still work but lose startup 'Subscribed at' stacks and Store time travel." Default: yes, 3 s after `load`.
- "Slow interactions: list interactions of 200 ms or more (Chrome's INP 'needs improvement' line)?" Default: yes, 200 ms.
- "Store: keep at most 8 MB of past states per store and skip comparing states over 1 MB?" Default: yes.
- "Keep the selection after a reload: only for full page loads while the panel stays open, not after hot module reloads and not across closing DevTools?" Default: yes.
- "Deep editing: Delete without a confirmation, like Chrome's own editors?" Default: yes, no confirmation.
- "Store leaf editing in round 14?" Default: no, round 15 (it goes through time travel and needs item 5 first).
- "JetBrains IDE in Settings: scan only when you switch to the JetBrains preset or press Search again, not on every Settings visit?" Default: yes (changes R13-2).

## Next: round 15

Decided 2026-12-06 by the Project Owner with the Architect and the UX designer. The user said "yes, build the remaining round 14 items with defaults, and gon in round 15"; every ASK USER below is answered with its default on 2026-12-06. Sources, in this order: the round 14 QA report (open defects), `code-review-rounds-13-14.md` (must-fix M1; user decision "plan fix M1 for round 15"; the should-fixes S1-S8 go to round 16, user decision "plan the should-fix findings for round 16"), and the "Draft: round 15" proposal, each premise checked against the code first (results below). Decisions: `architecture.md` §21 (R15-1 to R15-6). Six items in build order: the defects and M1 first (1), the small UI item with no dependency next (2), then the items that build on round 14 (3, 4), the new Timeline layer (5), and the compat checks last so they cover everything round 15 adds (6). Each item is one OpenSpec change under `openspec/changes/<id>/` with `proposal.md`, `design.md` (exact copy), delta specs and TDD `tasks.md`; the specs there are the binding acceptance criteria. Each item is sized for one developer in one session.

Rules per item, as in rounds 10-14: TDD for product code; `bun test`, `bun run lint` (zero warnings) and `bun run build` green; e2e for the touched tab green (headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture, `dist` and `dist-prod` for v2, before e2e); `openspec/specs/*`, `docs/user-guide.md` and the Antora pages updated in the same commit group as the behaviour; the round 10 rule (hidden when it can never work on this page, visible words for every action, one place per action); binding modes only as toView, fromView, twoWay, oneTime; spacing only from `--space-1`..`--space-5`; open actions at the right end in `open-actions`; no new dependency, permission or `chrome.debugger`. Pre-hook: no item touches it (3939 of 3940 bytes; headroom is round 16). New from round 15 (user request 2026-12-06): after each item a Senior Engineer reviews the developer's commits for code quality; must-fix findings are fixed in the same item before QA, should-fixes go to the next round's draft. Every new page-facing patch (a wrapper around an app or console method) keeps our code inside `try` so a throw of ours never reaches the page (the lesson of M1). Local only: no push, no PR, no publish.

### Premises checked (2026-12-06)

- M1 still open: `src/hook/timeline.ts` `patchBusOf` calls `recordPublish(this, channel, message)` after the `try` around `publishTap`, and `src/hook/router-v1.ts` `v1NavigationEvent` runs `String(output)` on the rejection reason (throws for `Object.create(null)` and symbols).
- QA defect 1 found: `.services-summary` has `margin-left: auto` (`src/panel/tabs/services-tab.css`) and `.open-actions` has `margin-inline-start: auto`, so the free space is split and "created" floats in the middle of the detail toolbar.
- QA limit "parent preview stale after Add or Delete" found: `property-list.ts` `change()` re-reads only the parent's children (`getExpandedValue`), never the parent row's own value.
- Compat: the v2 fixture pins `2.0.0-rc.2`; Evaluate and Log to console use `new Function` in the page (`install.ts`, `console-refs.ts`), which a CSP without `unsafe-eval` blocks; no e2e sets a CSP or starts an app late.
- Store leaf editing: the hook already sends `JUMP_TO_STATE` with a state JSON through the store's Redux connection (`storeJumpTo`), so an edit can reuse that path; the State tree is read-only by spec.
- In-place switches: Track updates, Record origins and the three tree Hide settings exist only in Settings; the Store/Messaging "Open Settings" link and the hidden-selection note exist; there is no Expand all / Collapse all.
- Aurelia warnings: the fixture's `@aurelia/*` dev builds print through `console.warn('[DEV:aurelia] …')`; nothing in `src/hook` wraps `console.warn`.
- Compare profiles: Save/Load and `parseProfileFile` exist; nothing compares two profiles.
- Show in Network: not possible. `chrome.devtools.panels.openResource` opens Sources only and `chrome.devtools.network` has no call that reveals a request. By the round 15 ASK USER default ("drop it if there is no supported way"), `network-and-markdown` shrinks to Copy as Markdown, the smallest value of the draft, and moves to `backlog.md` "round-16 candidates" to keep the round at six items.

### 1. `round-14-leftovers` (S) - QA round 14 defects, review M1

Design: `recordPublish` moves inside the `try` that already guards `publishTap`, and `v1NavigationEvent` builds the error text without throwing (`String` in a `try`, fallback "Navigation failed"); a failing unit test comes first. The Services detail toolbar keeps the state word ("created", "not created yet") right after the lifetime chip; only the open actions sit at the right end. After Add or Delete in the inspector, the parent row's one-line preview is read again with its children. The seven round 14 changes are archived after a last spec sync check.

Acceptance: unit: publishing `router:navigation:error` with `{ result: { output: Object.create(null) } }` while the Timeline records navigation does not throw and calls the original `publish` once; the same with a symbol; delete on a 3-item array updates the parent preview to the 2-item preview. E2E: in the Services detail of a created singleton the state word starts at most 16 px right of the lifetime chip and the open actions end at the toolbar's right edge. `openspec list` shows none of the seven round 14 changes.

### 2. `in-place-switches` (S-M) - draft item 4, round-11 candidates 2 and 3

Design: the Components toolbar gets a "Components only" checkbox (all three tree Hide settings at once, same pref) and the text buttons "Expand all" and "Collapse all". On Aurelia 2, with Track updates off, the inspector shows the "Updates" section with "Track updates is off." and a "Turn on" button. Store "Dispatched from" and Messaging "Published from" without a stack offer "Record origins" in place of "Open Settings". The hidden-selection note gets "Show it", which turns off the one Hide setting that hides the selected row.

Acceptance: unit: Components only sets and clears `au-devtools.tree.hide` exactly; Expand all expands every row, Collapse all leaves only app roots; Turn on calls the same toggle as Alt+U; Record origins calls `setOriginCapture(true)` and shows the exact follow-up text; Show it clears only the matching Hide. E2E: Components only on v2 removes `if`, `repeat` and `au-viewport` rows; Record origins then a store click shows a `store-panel.ts` frame.

### 3. `store-leaf-editing` (S-M) - draft item 2

Design: on the current row of a store with time travel, string, number, boolean and null leaves of the State tree are editable with the inspector's edit control. The hook `storeEditState(name, path, value)` copies the current state, sets the leaf, sends it through the existing `JUMP_TO_STATE` path and adds an `@edit <path>` record (also while paused), which Jump undoes like any action. Other rows stay read-only with the title "Jump to this row to edit its state."; stores without time travel stay read-only.

Acceptance: unit: an edit of `user.name` adds one `@edit user.name` record with 1 change and sends `JUMP_TO_STATE` once; a missing path and an object leaf give the exact errors; non-current rows have no edit control. E2E: v2, editing the store's `count` to 5 shows 5 on the page and Jump to the previous row shows the old value; v1, editing `filter` to `"open"` makes the page show "filter open".

### 4. `compare-profiles` (M) - draft item 3, backlog round-14 #1

Design: with a profile shown, "Compare…" loads a saved profile (same file checks as Load) as "Before"; the shown one is "After". The Profiler shows a "Differences" table for the selected activity and its best match in the file (same trigger text, else the same position): Component, Step, Before, After, Change, sorted by the largest change, at most 200 rows, plus one "Slow interactions" row; "Close comparison" returns. Pure helper `src/panel/profile-compare.ts`.

Acceptance: unit: matching by component and step, unmatched sides as "–", sort, cap with "and 12 more", activity matching by trigger text then position, exact header and change texts. E2E: record a User 1 click, save, record it again, Compare with the saved file: the table lists `user-detail` with a Before and an After time.

### 5. `aurelia-warnings` (M) - draft item 5

Design: while the hook is installed (DevTools open), it wraps `console.warn` and collects messages that start with `[DEV:aurelia]` or an `AUR` code (v2) or `WARN [` (v1 aurelia-logging), after calling the original. Same text is one row with a count; at most 200 distinct warnings per document. They show in the Timeline as a new layer "Warnings" (chip on v1 and v2) with the stack and its first app frame (no component name: nothing reliable says which component was running when Aurelia printed). The original is restored on opt-out and teardown.

Acceptance: unit: matching rules, count on repeat, cap, the original called first and once, a throw in our code does not reach the caller, restore on teardown; detail lines exactly. E2E: the v2 fixture's "Warn twice" button prints a `[DEV:aurelia]` warning twice and the Warnings layer lists one row ending in "(2×)"; the v1 fixture's button gives one row.

### 6. `compat-checks` (M) - draft item 1, backlog round-15 #1

Design: a separate Playwright config `e2e/compat/playwright.config.ts` installs Aurelia 2 `latest` or `next` (`AURELIA_TAG`) into `e2e/fixtures/aurelia-app-compat` (the v2 fixture's sources, its own `node_modules`, lock file not committed) and runs a smoke set; not part of the default run. In the default suite: a strict-CSP run of the v2 fixture (CSP header added by the test route) where the tree works and Evaluate says "This page's Content Security Policy blocks Evaluate."; a tree stress test (a 200-item repeat and an `if` toggled 50 times, tree count equals a fresh Refresh); and a late start (the existing `?delayStart=5000`, so the app starts after the pre-hook stood down: detected, tree shown, Store says time travel is off).

Acceptance: the four e2e groups above pass; unit: an `EvalError` from `new Function` maps to `{ error: 'csp' }` for Evaluate and Log to console. Results of `latest` and `next` noted in this file's status line.

Status 2026-12-07 (built, commits 07c4bd7 to fbae8ed, before QA): strict CSP, tree stress and late start pass in the default suite (each `--repeat-each=3`). Finding: on a page whose CSP blocks eval for page scripts, Evaluate and Log to console still work, because `chrome.devtools.inspectedWindow.eval` runs with eval allowed; the CSP sentence stays as a fallback and the e2e checks the result `2` instead. Compat run (`AURELIA_TAG=<dist-tag or version> bun x playwright test --config=e2e/compat/playwright.config.ts`, network needed, port 4177): npm has no `next` tag for `aurelia` (tags 2026-12-07: latest and rc 2.0.0-rc.2, dev 2.1.0-dev.202509101123, beta 2.0.0-beta.27), so the run stops and lists them. `latest` = 2.0.0-rc.2: 6 of 6 pass. `dev` = 2.1.0-dev.202509101123: 5 of 6 pass; the Store check fails with "No store found". That build is a stale pre-release from 2025-09-10, older than beta.27 and rc.2 and from before `withStore` existed, so the miss is expected and not a 2.1 gap (backlog "round-16 candidates" 10: recheck when a newer 2.1 build is published). The fixture needed one change for it: that build has no `withStore`, so the cart store is built only with `?cart`.

Status 2026-12-07: all six items are built (commits 285b9a2 to e2d8cc8, each with its Senior Engineer review and fixes) and QA-verified (round 15 QA: passed, no blocking defect; `bun test` 2501/2501, Playwright 512/513 on the first run, the one failing Console references check (Alt+L on a Services row raced the Console drawer taking focus, failing since before item 6) fixed in the test, Aurelia 1 specs 93/93 over three runs, docs screenshots 18/18 with only noise, reverted; pre-hook 3939 bytes; no new dependency or permission). Recording cost on the v2 fixture (median of 7, dev and production build alike): 500 counter clicks 2.3 ms without the hook, 1.9 ms with the hook idle, 5.3 ms with all five Timeline layers recording; 1000 `[DEV:aurelia]` warnings 9 ms, 13 ms idle, 25 ms recording (about 16 µs per warning); 20 stress toggles no measurable difference. Doc contradictions fixed: Antora Components still called Store state read-only, and three Timeline summaries named four layers. Open: the Timeline tab title still says "DOM events, event bus messages, navigations and errors" (no warnings). None of the six changes is archived yet.

### Why these

- Item 1 is required: M1 lets a DevTools recording break an Aurelia 1 app's navigation error handling (user decision "plan fix M1 for round 15"), and the two QA defects are visible to users.
- Items 2-5 are the draft's user-facing items whose premises hold in the code; each is one session and none touches the pre-hook.
- Item 6 is the draft's reliability item; it runs last so the smoke set and the CSP case cover everything round 15 adds.
- `network-and-markdown` is out: Show in Network has no supported API (checked above), and Copy as Markdown alone is the smallest value of the draft.

### Left out

`network-and-markdown` (now Copy as Markdown), the review's should-fixes S1-S8 ("## Draft: round 16" below), the review's cleanups (split `install.ts`, editor-open out of `sidebar-debug-host.ts`, CSS per component) and nits, the round 14 known limits not taken into item 1, and the rest of the round-15 candidates: `backlog.md` "## round-16 candidates".

### ASK USER (round 15)

Answered with the defaults on 2026-12-06 (the user said "yes, build the remaining round 14 items with defaults, and gon in round 15"):

- "Compat checks: install Aurelia 2 `latest` and `next` from npm into a second fixture folder, run only by a separate e2e command, not by the default run?" Default: yes, separate command, results noted per round.
- "Store leaf edits: show each edit as an `@edit` row in the action log, undone by Jump like any action?" Default: yes.
- "Aurelia warnings: collect only while DevTools is open (production builds print none)?" Default: yes.
- "Components only: one switch that turns on the three existing Hide settings, remembered like them?" Default: yes.
- "Show in Network: drop it if the spike finds no supported way to open a request in the Network panel?" Default: yes. The check above found none, so Show in Network is dropped and Copy as Markdown moves to round 16 candidates.
- "Hot module reload: also restore the selection after an HMR swap (round 14 item 3 covers only page loads)?" Default: no, unless users ask.

## Next: round 16

Decided 2026-12-07 by the Project Owner with the Architect and the UX designer, from the "Draft: round 16" of 2026-12-06 (user decisions: "plan the should-fix findings for round 16", 2026-12-06; "archive the finished round 14 specs and plan next round", 2026-12-07; every ASK USER below answered with its default except the Aurelia 1 parity target, which the user answered on 2026-12-07 with "C: full parity"; see "Aurelia 1 parity today"). Decisions: `architecture.md` §22 (R16-1 to R16-4). Items 1-4 are OpenSpec changes under `openspec/changes/<id>/` (`proposal.md`, `design.md`, delta specs, TDD `tasks.md`; the specs there are the binding acceptance criteria). Item 0 (added 2026-12-07 after round 15 QA, user priority) and item 5 (filled 2026-12-07 from the round 15 QA report) are OpenSpec changes too. Rules per item as in round 15 (TDD, `bun test`, `bun run lint` zero warnings, `bun run build`, e2e of the touched tab headless; page-facing wrappers keep our work inside `try`; local only), and each item ends with a Senior Engineer code-quality review (user, 2026-12-06). Build order 0, 1, 2, 4, 5, 3: item 0 is the user's priority bug and goes first; item 3 rewrites waits in the e2e files items 2 and 4 also touch, so it goes last.

0. `hierarchy-indent` (S-M, user priority, build FIRST). User bug, 2026-12-07: "still brocken elements hierarchy ... Container elements place more to the left as Controller group header", then "ask Project owner to fix with priority". Why: in the inspector, Internals > Controller, the group header is indented one level (`.internals-body > .section > .section-header` has `padding-left: calc(var(--space-3) + var(--space-4))`, so its disclosure sits at 20 px) but its rows (`container`, `vmKind`, `definition`, `viewFactory`, `host`, …) start at 8 px, left of the header, because `.section-body` inside `.internals-body` gets no matching indent. The user says "still": earlier fixes (`3b06268` "indent the open in services button under its group", `.flow-groups` with a hand-summed `calc` that already adds the level) patched single children one by one instead of the level, so every new child type breaks again. This is the root cause to fix: the indent of a nesting level is set on the header only, and each child type compensates on its own. Fix once: a nesting level indents its header and its body by the same `--space-4` (design-constraints "nested content indented `--space-4` per level") from one rule, and the per-child compensations that would double the indent (`.flow-groups`, the Open in Services button, `.dep-preview`, hook rows, computed rows, state notices) are removed or reduced to their own offset. Audit, both surfaces (Elements sidebar and Aurelia panel), narrow (sidebar width, container query) and wide, v2 and v1 fixtures: inspector top-level sections and Internals groups (Controller, Lifecycle hooks, Computed, Reactivity, Dependency injection, Definition, Template) with their property-lists, hook rows, computed rows, DI rows and previews, reactivity flow groups, state notices and "Not available for Aurelia 1." texts; nested property-list rows (`row.depth * 12px`, one level per depth, matching the design-constraints 12 px tree indent) and the Add editor indent; the detail sections of Services, Router, Store, Plugins and Timeline (and Leak check, which uses the same section markup). Every mismatch found is listed in the change's `design.md` with its fix. Acceptance (binding spec in `openspec/changes/hierarchy-indent`): in every nested section the left edge of each child row is at or right of its group header's disclosure left edge and at most one level (`--space-4`, 12 px) plus 2 px right of it; nested property-list rows step exactly 12 px per depth; the same offsets on both surfaces, both widths and both fixtures; a real-DevTools e2e in `e2e/tests/inspector-devtools.spec.ts` measures Internals > Controller's first row against the header disclosure (the user's case) and the other Internals groups, plus one panel detail section per tab that has nested sections; a screenshot check of Internals with Controller open on both surfaces is reviewed by the UX designer and the docs screenshots that show Internals are regenerated. No visible text changes.
   - **Status 2026-12-07: built** (`f38ad2a`..`aa96843`). Follow-up `hierarchy-indent-step`, user request 2026-12-07 after the build: "one more step right for elements as they belongs to the third hierarhy step". Rule now: every nesting level indents exactly one `--space-4` step, so the first visible content of a section's child rows starts 12 px (± 2 px) right of its header's disclosure, never flush with it. Set once on the shared `.section-body` (plus the Leak check and Timeline Component bodies, which set their own padding); `misplaced()` in `e2e/helpers/indent.ts` checks the exact step. Reactivity flow groups (not `.section-header` sections) keep their own two-step offset under the flow name. **Status 2026-12-07: built.**

Re-checked at HEAD `4a65a1a` on 2026-12-07 (round 15 was still committing): S1-S8 are all still present, so none is dropped. What changed since the draft: S3 has a fourth copy of the v1 root filter (`leaks.ts` has `v1Roots` and `withRoot`, `memory.ts:144`, `install.ts:148` feeds `createProfiler({ v1Roots })`); S6 grew, `profiler.spec.ts` now has 13 `waitForTimeout` calls (round 15 `compare-profiles` added some) and `prehook.spec.ts` also waits 500 ms at line 107; S7 now sits next to round 15's `recorded`/`loaded` page swap in `profiler-tab.ts` (`compare-profiles`), so the draft's "Round 15 touches none of this code" no longer holds for `profiler-tab.ts`; S8's content script reads the globals of its own isolated world, which `detector.ts` writes, so it keeps `__AURELIA_DEVTOOLS_DETECTED_VERSION__` and only drops the `__AURELIA_DEVTOOLS_VERSION__` fallback; the review's S1 idea "move `send`/`subscribe` bookkeeping into the full hook" does not work as written (`send` keeps nothing, and `subscribe` listeners must be caught from `document_start` because aurelia-store subscribes in its constructor), so item 1 names other byte sources. The S2 manual check has not been reported, so item 4 ships S7 and keeps S2 as a gated task group (ASK USER default). Two review nits are folded in because they touch the same lines: nit 10 (idempotent `quiet()`) into item 1, nit 4 (`v1Start` guard order) into item 2.

Draft text, updated: it covers every should-fix finding S1-S8 of `code-review-rounds-13-14.md`, grouped into four one-session items. Each finding was checked against the code on 2026-12-06 and is still present, so none is dropped: S1 pre-hook 3939 of 3940 bytes; S2 `editor-link.ts` "missing" when `/api/about` is 2xx and the file is 403/404; S3 `V1_CONTROLLER` in `leaks.ts` and `profiler.ts` next to `V1_HOOKS` in `vm-hooks.ts`; S4 `setTimeout` at two places in `timeline.ts`, 6 `macrotask` uses in `tests/hook-timeline.spec.ts`; S5 `NOT_SAVED` and a second Blob/anchor download in `profiler-tab.ts`; S6 `waitForTimeout` in `prehook.spec.ts` (4000 ms), `profiler.spec.ts`, `aurelia1-devtools.spec.ts`, `store-devtools.spec.ts` (300 ms, the QA "Store Pause e2e" limit) and the 30 ms real timer in `hook-profiler.spec.ts`; S7 `page` set after `show()` and an `await` in `profiler-tab.ts` `stop()`, not at all on `'not recording'`; S8 `__AURELIA_DEVTOOLS_VERSION__` written in `detector.ts` and `devtools.ts`, cleared in `devtools-optout.ts`, read in `contentscript.ts` and `sidebar-debug-host.ts`. Round 15 touches none of this code, so no should-fix is folded into it.

1. `prehook-headroom` (S). Closes S1, S8, nit 10. Why: the next pre-hook fix has no bytes left, and three page globals hold the same version. Keep one version source (the hook's `version`, `__AURELIA_DEVTOOLS_DETECTED_VERSION__` as the fallback before the hook exists) and delete every `__AURELIA_DEVTOOLS_VERSION__` read and write (this also shrinks the pre-hook, which bundles `devtools-optout.ts`); find the rest of the bytes in the pre-hook bundle itself (the three forwarding connection methods, the shared opt-out reader, `subscribe-recorder`), measured per change; `quiet()` runs at most once (nit 10). Acceptance: built `prehook.js` ≤ 3840 bytes and the size test asserts 3840 (100 bytes headroom under the 3940 rule); Store time travel from startup still works on v2 (existing e2e); `grep __AURELIA_DEVTOOLS_VERSION__ src` is empty; popup and panel show the version on v1 and v2 (existing detection e2e); a `teardown()` after a stand-down leaves a Redux global set by the page after the stand-down in place. Stop rule: if 3840 is not reached, keep the savings, record the numbers here and ask the user. **Status 2026-12-07: built.** `prehook.js` is 3753 bytes (3939 before; 87 bytes under the 3840 test), size test asserts 3840, `grep __AURELIA_DEVTOOLS_VERSION__ src` empty, stand-down runs once.
2. `aurelia1-lookups-and-download` (S). Closes S3, S5, nit 4. Why: the same v1 lookups in four places drift apart, and the profile download repeats the Store's code with an error branch that can never run. One `v1Roots(records)` in `src/hook/v1.ts` used by `leaks.ts` (both `v1Roots` and `withRoot`), `memory.ts` and `install.ts`; `V1_CONTROLLER_HOOKS` exported from `vm-hooks.ts` and `V1_HOOKS` built from it; one `downloadJson(name, text)` in `src/panel/download.ts` (both callers are panel tabs, so not `src/sidebar/` as drafted) for the Store and Profiler tabs; `NOT_SAVED` and its `catch` removed; `v1Start` checks `self?.behavior` before it reads `self.isBound`. Acceptance: unit for `v1Roots` (records without a root controller skipped) and `downloadJson` (anchor `download` name, URL revoked); `grep V1_CONTROLLER src/hook` finds only `vm-hooks.ts`; Store Export and Profiler Save e2e unchanged and green; no visible text changes except that "Chrome did not save the file." can no longer appear. **Status 2026-12-07: built.** `v1Records`/`v1Roots` in `v1.ts` used by `leaks.ts`, `memory.ts`, `install.ts`; `grep V1_CONTROLLER src/hook` finds `vm-hooks.ts` and the two imports; `downloadJson` in `src/panel/download.ts`; `NOT_SAVED` removed; Store and Profiler e2e unchanged and green.
3. `deterministic-timers` (S-M). Closes S4, S6. Why: real-time waits make the suite slow and flaky (round 14 QA saw one flake). `TimelineDeps.setTimeout` fed from `install.ts` `timers.setTimeout`; `tests/hook-timeline.spec.ts` uses fake timers and no `macrotask()`; `hook-profiler.spec.ts` resolves its own promise; `prehook.spec.ts` polls (`expect.poll`, 6 s) instead of waiting 4 s and 500 ms; profiler e2e (13 waits now) polls "Recording… N activities" or the activity count it then asserts; the "nothing more arrived" checks in `aurelia1-devtools.spec.ts` and `store-devtools.spec.ts` poll until the row count is the same for two reads. Acceptance: `grep -c macrotask tests/hook-timeline.spec.ts` is 0; no `waitForTimeout` left in the four named e2e files except where a comment says why; those specs pass `--repeat-each=5`; the full suite is not slower than round 15's run.
   - **Status 2026-12-07: built.** The Timeline takes `setTimeout` from its deps, the unit tests use a fake timer queue, and the four e2e files have no `waitForTimeout` left (new `e2e/helpers/stable.ts` for "nothing more arrived"). They pass `--repeat-each=5`; the full e2e run passed 517 of 517 in 12.9 min, and the four files run in 94 s against 96 s for their round 15 versions. Senior Engineer review: approved, no must-fix finding.
4. `save-page-and-ide-refusal` (S). Closes S7, S2. Why: a quick Save after Stop names the wrong page, and the "could not find <path>" message rests on an unchecked IDE behaviour. Profiler: read the page URL and Aurelia version in `start()` and `reloadAndProfile()` and set `page` before `show()`, also on `'not recording'`; the `aureliaVersion` ternary becomes one line; a loaded or compared file (round 15 `compare-profiles`) keeps its own page and Close restores the recorded one, as today. Acceptance: unit: Save right after Stop, before `getPageUrl()` resolves, writes the recorded page's URL; a navigation during recording still saves the page where recording started. For S2, a manual check by the user first, then the code for its outcome:
   - Manual check (about 5 minutes, WebStorm or another JetBrains IDE open on any project): (1) Settings > Build, Execution, Deployment > Debugger > Built-in Server: note the port (usually 63342) and uncheck "Allow unsigned requests"; Apply. (2) Load `dist/` unpacked, open your v2 fixture, DevTools > Aurelia > Settings > Editor: choose JetBrains and the IDE. (3) Undock DevTools and press Ctrl+Shift+I on the DevTools window (DevTools on DevTools), open its Network tab. (4) Select `user-card` and press "Open in editor". Write down the message the extension shows and the status of the `/api/about` and the `/api/file/…` request. (5) In Settings > Editor change the project root to a folder that does not have the file and press "Open in editor" again; write down the same three things. (6) Check "Allow unsigned requests" again and repeat steps 4 and 5. Send the twelve results.
   - Outcome A (`/api/about` is refused while the setting is off): the current code is right. Change: record the observed statuses in `openspec/specs/component-source-navigation/spec.md` and in the e2e stub comment; no product change.
   - Outcome B (`/api/about` answers 2xx while the setting is off): base the split on the file request's status: 404 "could not find <path>", 403 the refused message with the "Allow unsigned requests" hint; update the unit tests and e2e stubs to the observed statuses and the spec.
   - If the check has not been done when round 16 starts, the item ships S7 only and S2 waits (ASK USER default below).
   - **Status 2026-12-07: S7 built, S2 waits.** The Profiler reads the page in `start()` and `reloadAndProfile()` and sets `page` before `show()` on Stop, also on `'not recording'`; the two Save e2e tests now expect the home page where recording started. The manual check has not been reported, so group 2 stays open (backlog "Left out of round 17" list, item 10).
5. `round-15-leftovers` (S, filled 2026-12-07 from the round 15 QA report: passed, no blocking defect). Why: three small faults users see, and the six round 15 changes are not archived, so `openspec/specs` does not yet hold what round 15 built. Fixes: (a) QA defect 1, the Timeline tab title in `src/panel/panel-app.ts` still says "DOM events, event bus messages, navigations and errors" and omits warnings; it becomes "Timeline: DOM events, event bus messages, navigations, errors and warnings over time (Alt+[ / Alt+] to switch tabs)", and the pinned text in `tests/panel-app.spec.ts` with it. (b) QA defect 2, second half: users who saved Timeline layers with an older version get Warnings off after the update, because `au-devtools.timeline.layers` stores the layers that are on and a layer missing from the list reads as off. The pref stores the layers that are off instead (new key `au-devtools.timeline.layers-off`); an old on-list is read once and turned into the off-list of the layers it could have named, so a layer added later (Warnings now, any later one too) starts on. (c) Senior Engineer should-fix from the round 15 `in-place-switches` review, approved but not fixed: the inspector's "Turn on" (Track updates) calls `toggleUpdateHighlight()` in `src/panel/tabs/components-tab.html:98` and `src/sidebar/sidebar-app.html:69`, which flips the setting; a second press, or a press while the setting was just turned on elsewhere, turns it off. It calls a new `turnOnUpdateHighlight()` that only sets it on. (d) QA defect 4: archive the six round 15 changes (`round-14-leftovers`, `in-place-switches`, `store-leaf-editing`, `compare-profiles`, `aurelia-warnings`, `compat-checks`) after their delta specs are in `openspec/specs`; `round-14-leftovers` is listed by the QA report but is round 14's, archive it if it is still open. Left out: QA defect 2, first half (Warnings restore on hook teardown is unit-tested only): the hook has no teardown, so no user path reaches the code and an e2e cannot exist; it stays unit-tested. QA defect 3 ("Recording origins from now on…" also shows on older Store records without a stack until the tab is detached): the text stays true for those records (dispatching again records a new entry with its origin), so nothing is wrong for the user. "Untested here: compat config" needs network and port 4177 and is not a defect. Acceptance (binding spec in `openspec/changes/round-15-leftovers`): unit for the title text; unit: an old on-list without `warnings` gives Warnings on and keeps the other choices, a turned-off Warnings stays off after a reload of the panel; unit on both surfaces: pressing "Turn on" twice leaves Track updates on, and the in-place-switches e2e stays green; `openspec validate --all --strict` green after the archive with only `round-15-leftovers` and the round 16 changes left under `openspec/changes/`. Built after item 4, before item 3.
   - **Status 2026-12-07: built.** (a) title names warnings; (b) the Timeline saves `au-devtools.timeline.layers-off` and converts an old on-list once (unit plus an e2e that seeds the old key in the panel); (c) `turnOnUpdateHighlight()` bound on both surfaces, Alt+U still toggles; (d) the six changes were archived by `02c9992` before this item started. This change's specs are synced. `openspec validate --all --strict` still reports the failures that were there before (missing sections and scenarios in older main specs), unchanged by this item. Senior Engineer review: approved, no must-fix finding.

Status 2026-12-07: all six items and the follow-up `hierarchy-indent-step` are built (commits `f38ad2a` to `eaf64de`, each with its Senior Engineer review and fixes; item 4 ships S7 only, S2 waits for the manual JetBrains check) and QA-verified (round 16 QA: passed, no blocking defect; `bun test` 2518/2518, `bun run lint` clean, Playwright 517/517 on the first run, Aurelia 1 specs 93/93 over three runs, docs screenshots 18/18 with only timestamp and timing noise, reverted; pre-hook 3753 bytes, under the 3840 test; no new dependency, permission or theme setting; no fixture lockfile names the private registry). Recording cost on the v2 fixture (500 counter clicks, median of 7, two runs): 2.4-2.8 ms without the hook, 2.1-2.2 ms with the hook idle, 4.8-5.1 ms with all five Timeline layers recording, 2.9 ms while profiling; the same as round 15. Doc contradictions fixed: the review tasks of `hierarchy-indent`, `hierarchy-indent-step` and `round-15-leftovers` were unticked and two status lines still said the review was pending. Open: `openspec validate --all --strict` still fails on older parts of the main specs (unchanged by round 16); none of the seven changes is archived yet (`save-page-and-ide-refusal` stays open for S2).

Candidates, not items (from the review's "Hot spots" and "Recommended cleanups"; each needs its own session and is planned after round 16): split `src/hook/install.ts` into per-feature `installX(deps)` with one `aurelia-composed`/`au-started` dispatcher and one guard helper for page-facing patches; move editor-open (`notOpened`, `editorChoice`, locate and open, clipboard fallback) out of `sidebar-debug-host.ts` into `src/sidebar/editor-open.ts` behind `IEditorOpener`; split `src/sidebar/sidebar-app.css` per component (`settings-page.css`, `inspector-view.css`, …) with the existing Vite pairing; move the v1 navigation adapter from `timeline.ts` to `router-v1.ts`. The review's nits 1-11 are listed in `backlog.md` "round-16 candidates"; a nit may be folded into an item that touches the same lines.

### Aurelia 1 parity today

User request 2026-12-07: "ask for Aurelia1 parity target in the next round". Checked on 2026-12-07 at HEAD `4a65a1a` against the code (v1 guards: `isV1Page()` in `install.ts`, `updates.ts` `status: 'unsupported'`, `V1_LAYERS` in `timeline.ts`, `isV1Router` in `router-tab.ts`, `inspector-view.ts` "Not available for Aurelia 1.", `devtools-shell.ts` "Track updates needs Aurelia 2"), the specs and the user guide's "Aurelia 1 limitations" table, and the e2e coverage in `e2e/tests/aurelia1-devtools.spec.ts` (24 tests on the v1 fixture) and `aurelia1-hook.spec.ts`.

| Surface | Aurelia 1 | What is missing, and why |
|---|---|---|
| Detection, popup, panel shell, iframes | full | — |
| Components tree, search, highlight, picker, Reveal in Elements | partial | template controllers (`if`, `repeat`) are not rows and shadow-DOM components are not marked; aurelia-templating keeps them as view slots, not controllers. |
| Inspector: bindables, properties, live values, inline and nested editing, custom attributes | full | live values pushed through `__observers__`; a 500 ms poll only without observers. |
| Inspector: Open in Sources, Open in editor | hidden | header shows only "Elements"; the hook's `getComponentType` has no v1 path. Concept exists (the view-model class). |
| Inspector: Dependency injection, Show in Services | not supported | "Not available for Aurelia 1."; the container reader is v2-only, while the Services tab already reads v1 containers. |
| Inspector: Reactivity | partial | modes, Comes from, Goes to, `xxxChanged()`; getters only through `@computedFrom`; "@watch and getter dependencies need Aurelia 2." (`@watch` is v2-only). |
| Inspector: Updates, Track updates, update counts, Alt+U | not supported | hook answers `unsupported` (`updates.ts`); v1 bindings have no shared update path we patch today. |
| Activations (activating badges, Still activating) | not supported | `getPendingActivation` answers `unsupported`; the v2 controller activation state has no v1 counterpart beyond router `activate` promises. |
| Log changes, pause on change, console references, Evaluate | full | (on properties with an observer) |
| Timeline | partial | Messages, Navigation, Errors, Warnings only; no Events layer (v1 `listener`/`trigger` bindings are not tapped); Errors are window errors and failed navigations, not failed lifecycle hooks. |
| Performance track | partial | Router and Messages entries and `aurelia-store` dispatches only. |
| Profiler, Compare | partial | navigations, activate/deactivate, `bind`/`attached`/`detached`/`unbind`, router hooks, requests; no Templates and Updates rows; a router hook before its component exists has no name. |
| Memory, Check for leaks | full | reasons name v1 controller hooks, not router hooks. |
| Messaging | full | `aurelia-event-aggregator`, named subscribers, `BindingSignaler`. |
| Services | full | root and custom-element containers. |
| Router | partial | routes, current route, Navigate, Check match (app router only), History; no route hooks and no Open in Sources ("Not supported in Aurelia 1"). |
| Store | full | `aurelia-store` default store: log, Jump, Export/Import, Pause, origins, leaf editing (round 15, both fixtures). |
| Plugins | partial | page API and plugin panels work; the built-in i18n, Dialogs and Validation panels are v2-only (aurelia-i18n, aurelia-dialog, aurelia-validation exist on v1). |

### ASK USER (round 16)

Answered 2026-12-07 by the user: "C: full parity" (architecture §22 R16-5). Round 16 items 1-5 stay as planned; option C is split into "Draft: round 17 (Aurelia 1 parity, part 1)" and "Draft: round 18 (Aurelia 1 parity, part 2)" below (moved on 2026-12-07 to "Draft: round 18" and "Draft: round 19"; round 17 is the critique round, keeping `aurelia1-track-updates`).

- "Aurelia 1 parity target: how close should Aurelia 1 support get to Aurelia 2?"
  - A. Keep as is: fix Aurelia 1 bugs only, no new v1 work. 0 sessions.
  - B. Close the gaps users notice most: Open in Sources and Open in editor from the inspector; Dependency injection and Show in Services in the inspector (reuse the Services tab's v1 container reader); Router route hooks and Open in Sources for v1 routes; failed v1 lifecycle hooks as Timeline Errors. About 3-4 sessions.
  - C. Full parity where Aurelia 1 has the concept: B, plus Track updates and update counts, the Events layer from `listener`/`trigger` bindings, Profiler Templates and Updates rows, template controllers as tree rows and shadow-DOM marks, and the i18n, Dialogs and Validation panels for the v1 plugins. Explicitly not: `@watch` dependencies, Activations (Still activating), `router-direct`. About 9-12 sessions.
  - Recommended was B; the user chose C.

Answered with the defaults on 2026-12-06 (the user asked for defaults throughout this run):

- "Pre-hook headroom: aim for 100 bytes below the 3940 rule (build ≤ 3840) and make the size test check that?" Default: yes, 100 bytes.
- "Version globals: keep only the hook's `version` and `__AURELIA_DEVTOOLS_DETECTED_VERSION__` as its fallback, and delete `__AURELIA_DEVTOOLS_VERSION__` everywhere?" Default: yes.
- "Profile Save: drop the 'Chrome did not save the file.' message without a replacement, since Chrome never reports a blocked download to the page?" Default: yes.
- "JetBrains 'could not find' check: if you have not run the manual check by the time round 16 starts, ship the Save fix alone and keep the current message logic until you have?" Default: yes.
- "Bigger cleanups (split `install.ts`, editor-open module, CSS per component): plan them as round 17 items, `install.ts` first?" Default: yes, as candidates now, decided when round 17 is planned.

## Next: round 17

Decided 2026-12-07 by the Project Owner with the UX researcher and the Architect. User request 2026-12-07: "start round 16 after round 15 QA, proceed planing of 17 with focus on crtic of other tools making this one better". Source: `tool-critique-round-17.md` (three web passes over the criticism of React, Redux, Vue, Svelte, Solid, Lit, Angular, Ember and Chrome DevTools, each complaint checked in our code at `fbae8ed`), proposals P1-P6. The Aurelia 1 parity decision (architecture §22 R16-5, "C: full parity") stands: the one parity item that answers a complaint (`aurelia1-track-updates`, complaint 3 "what re-renders when I click") stays in this round; the other part 1 items move to "Draft: round 18" and part 2 to "Draft: round 19", order kept ("Include or backlog" below, Project Owner decision under the user's "let project owner decide about including or backlog"). Decisions: `architecture.md` §23 (R17-1 to R17-6). Starts after round 16 (including `round-15-leftovers`).

Six one-session items, each one OpenSpec change under `openspec/changes/<id>/` (`proposal.md`, `design.md` with the exact copy, delta specs, TDD `tasks.md`; the specs there are the binding acceptance criteria). Build order 1-6: items 1, 2 and 5 touch the same value code (`value-preview.ts`, `install.ts` expansion, `store-format.ts`) and go in that order; 3 and 4 both touch `profiler-tab.ts` and go in that order; 6 is independent and runs last because it is the largest. Rules per item as in rounds 15-16: TDD, `bun test`, `bun run lint` zero warnings, `bun run build`, e2e of the touched tab headless (never `HEADED`, never ports 4180/4181; rebuild a changed fixture, `dist` and `dist-prod` before e2e); specs, user guide and Antora pages in the same commit group as the behaviour; round 10 UI rules (self-evident, visible words, one place per action, hidden when it can never work on this page); binding modes only toView, fromView, twoWay, oneTime; page-facing wrappers keep our code inside `try`; a Senior Engineer review after each item. No new dependency, no new permission, no `chrome.debugger`, no pre-hook bytes (round 16 target 3840 stays), no own theme setting. Local only.

### Premises checked (2026-12-07, HEAD `fbae8ed`)

- `previewValue` (`src/shared/value-preview.ts`) returns `Date {}`, `RegExp {}`, `URL {}`, `Error {}` (run with bun); `setValueOnDebugInfo` (`src/hook/install.ts`) marks them expandable with no children; `sanitizeForTransport` turns them into `{}`; `toJson` turns a RegExp and an Error into `{}`.
- `expandDebugValue` (`install.ts`) returns one row per array item, Map entry and Set item with no cap; `property-list.html` renders every row. The Store's `toProperties` (`src/sidebar/store-format.ts`) cuts arrays at 100 with a "… <n> more" row and builds the whole tree eagerly. `flattenProperties` (`src/sidebar/format.ts`) builds edit paths from row names, numbers under an `array` parent.
- `rankActivity` (`src/shared/profile.ts`) keys Ranked rows by `componentId`; `profiler-tab.html` has no filter field.
- `panel-app.ts` `showTabs` is `isDetected && tabsShown`; the `not-found` and `not-found-reload` notices (`state-notice.ts`) offer only Reload page; `profiler-tab.ts` already has Load (`parseProfileFile`) and the "Loaded from …" line.
- The Store tab has "Filter actions" only; the State tree has no find and no size; the 1 MB budget text is "Too large to compare (over 1 MB)." (`store-tab.ts`).
- `updates.ts` returns `status: 'unsupported'` and `{ error: 'unsupported' }` on Aurelia 1; `devtools-shell.ts` announces "Track updates needs Aurelia 2"; specs `component-update-highlighting`, `devtools-settings` "Track updates only on Aurelia 2" and `component-inspector` "Updates section" exclude Aurelia 1.

### 1. `readable-values` (S) - critique complaint 2, P2

Why: users of NgRx, Zustand and Angular see `Map`s, signals and class values as empty and write mappers to work around it; we show a `Date`, `RegExp`, `URL` and `Error` as `Date {}` and an empty expansion, which reads as a bug in the user's app.
Design: one `builtinText(value)` in `value-preview.ts` used by `previewValue`, the inspector rows, `sanitizeForTransport` and `toJson`: Date `Date 2026-12-07T10:00:00.000Z` (`toISOString`; an invalid date `Invalid Date`), RegExp `/a+/g`, URL `URL https://example.com/a?b=1`, Error `TypeError: boom` (only the name when the message is empty). Date, RegExp and URL rows do not expand and are not editable; an Error row expands to read-only `name`, `message`, `stack` and `cause` (when set). Inside a one-line preview the same texts are used (`{created: Date 2026-12-07T10:00:00.000Z}`, cut at 80 characters as today). Aurelia 1 and 2 alike (shared code).
Dependencies: none.
Acceptance: unit: the four preview texts, invalid date, error with empty message, nested preview; a Date row has `canExpand: false` and `canEdit: false`; an Error row expands to the four rows; `sanitizeForTransport(new Date(0))` is `"1970-01-01T00:00:00.000Z"`; `toJson(/a/g)` is `"/a/g"` and `toJson(new TypeError('x'))` has `name` and `message`. E2E (v2): the fixture component with `createdAt = new Date(Date.UTC(2026, 11, 7, 10))` shows `Date 2026-12-07T10:00:00.000Z` in the inspector and the row has no expand arrow.

### 2. `big-values-in-groups` (M) - critique complaint 1, P1

Why: "the inspector freezes on large state" is the oldest devtools complaint (Redux #452, Ember #2532); expanding a 10 000-item array here sends and renders 10 000 rows, and in the Store item 101 of an array can never be seen.
Design: an array, Map or Set with more than 100 entries expands into group rows of 100, named like the Console: `[0 … 99]`, `[100 … 199]`, the last one `[200 … 249]`; with more than 10 000 entries the first level is groups of 10 000 (`[0 … 9999]`) that open into groups of 100. A Map or Set keeps its `size` row first. The hook registers each group as a debug value whose expansion returns only its range (no new hook method; `Property.groupOf` tells the panel what the group belongs to). A group row has no value, no edit control, no menu, and adds no segment to the edit path, so an item inside it keeps the path `items[150]`; Add item stays on the array's own row. The Store State tree uses the same groups in place of the "… <n> more" row (children are still built in the panel from the state it already holds). Aurelia 1 and 2 alike.
Dependencies: item 1 (same files).
Acceptance: unit: a 250-item array expands to three groups with those names; expanding `[100 … 199]` returns 100 rows named 100 to 199 and nothing else crosses the boundary; 25 000 items give `[0 … 9999]`, `[10000 … 19999]`, `[20000 … 24999]`; a 100-item array has no groups; a 150-entry Map has `size` and two groups; the edit path of item 150 is `['items', 150]`; the Store's 250-item array shows three groups and item 249, and no "more" row. E2E (v2): the fixture's 250-item `bigList` shows `[200 … 249]`, opening it shows `249`; editing item `150` to 7 shows 7 after a refresh.

### 3. `ranked-by-type` (S) - critique complaints 4 and 5, P4

Why: the most-upvoted Angular DevTools issue since 2023 (#50555, 28 👍) asks for the total time of all instances of a component; React users waited six years for a search in the Profiler. Our Ranked view lists 24 `user-card` rows and has no filter.
Design: above the Ranked list a row with a checkbox "Group by component" (title "Add up all instances of each component", remembered between sessions) and a field "Filter components" (placeholder and aria-label "Filter components"; Ctrl/Cmd+F focuses it while Ranked is shown). Grouped, the header is "Component", "Count", "Own time", "Waiting", "Requests"; own time, update time and requests are summed per component name and waiting is the union of the instances' waiting intervals; options are named "<name>, <n> instances, own <ms> ms, waiting <ms> ms, <n> requests" (zero parts left out). A grouped row's details say "<n> instances of <name> in this activity." with the button "Show instances", which unchecks Group by component and puts the name in the filter. The filter is a case-insensitive substring of the name in both modes; with no match the list says "No component matches "<text>"." Loaded profiles work the same; Compare is unchanged. Aurelia 1 and 2 alike.
Dependencies: none.
Acceptance: unit: sums, order by own plus update time, waiting union of overlapping intervals, option names, the empty text, Show instances, the pref. E2E (v2): Reload and profile, select the startup activity, Ranked, Group by component: `user-card` (the fixture repeats it) shows a Count of at least 2; typing `user` leaves only `user-*` rows.

### 4. `profiles-on-any-page` (S) - critique complaint 11, P6

Why: React users cannot open a shared profile without the app running (#23201); our panel hides every tab, Load included, on a page without Aurelia.
Design: in the Aurelia panel (not the Elements pane) the notices "No Aurelia app on this page yet" and "No Aurelia application detected" get the text button "Open a saved profile" (title "Open a profile saved with the Profiler's Save"). It opens the same file picker with the same checks and messages as Load. With a valid file the panel shows the Profiler alone (the tab bar lists only "Profiler") with the existing "Loaded from <file> (saved <when> from <url>)." line, the toolbar Load, Compare… and "Close profile" (title "Close the profile and go back"); Record, Reload and profile, Save and Clear are not shown, because they can never work without an app. Row actions that need the page keep today's loaded-profile title "Not available for a loaded profile". "Close profile" returns to the notice. When an app is detected while a file is shown, the normal tabs appear and the Profiler keeps showing the file until Close. A file error shows Load's message under the button.
Dependencies: item 3 (both touch `profiler-tab.ts`).
Acceptance: unit: the button only in the panel and only on the two notices; a valid file shows only the Profiler tab and the loaded line; Record, Save and Clear absent; an invalid file shows Load's error text; Close profile returns to the notice; detection while a file is open adds the tabs and keeps the file. E2E: on a page without Aurelia (a test route serving plain HTML), Open a saved profile with a profile file from `e2e/fixtures/` lists its activities.

### 5. `find-in-state` (M) - critique complaints 6 and 7, P5

Why: Redux users cannot find one entity among hundreds (#989) and have asked for state sizes since 2017 (#341, 22 👍); our State tree has neither.
Design: above the State tree a field "Find in state" (placeholder and aria-label "Find in state", title "Find keys and values in this state"), plain text, case-insensitive, matching keys and string, number, boolean and null values (numbers as written). While it has text the tree shows only the matching rows and their ancestors, expanded (groups of item 2 open when they hold a match), each match marked like a tree search match, and a line says "<n> matches" (1: "1 match"), "Showing the first 200 matches." above 200, or "No key or value matches "<text>"." Escape clears the field and restores the expansion from before. Under the field a line "State size: 1.2 MB. Largest: entities 812 KB, users 120 KB, ui 3 KB." gives the JSON size of the state (the measure of the 1 MB limit) and of its three largest top-level keys (an array or primitive state shows only "State size: …"); sizes are B below 1 KB, whole KB below 1 MB, MB with one decimal. Both follow the selected row and are hidden when the state is not kept. Aurelia 1 and 2 alike.
Dependencies: item 2 (groups in the State tree).
Acceptance: unit: a key match and a value match show the paths with ancestors, counts and the three texts; 250 matches show 200 and the cap text; Escape restores the expansion; size line for a known state, its units and the array case. E2E (v2): typing `count` in Find in state leaves the `count` row; the size line starts with "State size:".

### 6. `aurelia1-track-updates` (M) - critique complaint 3, P3, parity draft item 5

Why: "which components re-render when I click" is asked of every framework's devtools (Angular #59057, #68974; Ember #1684; React Scan). Aurelia 2 users have Track updates; Aurelia 1 users get "Track updates needs Aurelia 2".
Design: on Aurelia 1 the hook finds the binding prototypes by shape, as on v2 (walk `Object.getPrototypeOf` from the bindings in `controller.view.bindings`, `aurelia-templating.js:1071`, and in the views of template controllers, until a prototype owns `updateTarget`; `Binding.prototype.updateTarget`, `aurelia-binding.js:4951`, and the interpolation bindings of aurelia-templating-binding), patches `updateTarget` once inside `try`, and counts one update per call while the owner component is attached (`controller.isAttached`); `Binding.prototype.call` (`:4959`) reaches `updateTarget`, so it is not counted separately. The owner is the nearest custom element whose view (or a template controller view below it) holds the binding; a binding not indexed yet is looked up again on the next tree change, and an update with no owner is not counted. The flash, counts, badges, Clear counts, Alt+U, Settings row, inspector Updates section and `getRecentUpdates` (target and expression from the v1 binding's `targetProperty` and `sourceExpression`) are the v2 ones; no new copy. "Track updates needs Aurelia 2" is no longer used and is removed. The user guide's Aurelia 1 bullet and limitations row change.
Dependencies: round 16 `aurelia1-lookups-and-download` (v1 lookups in `v1.ts`).
Acceptance: unit: shape walk patches each prototype once; count only while attached; owner through a `repeat` view; one count per `updateTarget`; recent updates describe `${count}` as `{ target: 'text', expression: 'count' }`; zero work while off (one flag check). E2E (v1 fixture): with the setting on, Increment flashes `counter` and its row shows a count badge; Alt+U turns it off; the inspector's Updates section lists "text ← value"; the Settings page shows the Track updates row.

### Why these

- Items 1, 2: the critique's two highest-impact complaints we share (wrong or frozen value display); both are in code every user opens.
- Items 3, 5: the two most-upvoted wishes (Angular #50555, Redux #341) we can answer in the panel alone, with search where users waited years.
- Item 4: small, and it removes a dead end users of other tools complain about.
- Item 6: the one parity item that also answers a complaint, so it stays in round 17.

### Left out

P7 "could not read" instead of "not found", P8 find in the inspector's values, P9 console formatters, P10 soak check, and the rest of `backlog.md` "round-16 candidates": `backlog.md` "## round-18 candidates". The Aurelia 1 parity items 1-4 and 6 of the former round 17 draft are "Draft: round 18" below; the former round 18 draft is "Draft: round 19". The review cleanups (split `install.ts`, editor-open module, CSS per component) move to round 20.

### Include or backlog (Project Owner decision, 2026-12-07)

User decision 2026-12-07: "let project owner decide about including or backlog". Round 17 is at most six one-session items, mostly from the criticism; a parity item that also answers a complaint may stay; the other parity items keep their order in rounds 18 and 19; the review cleanups move one round later (round 20).

- In: P1 `big-values-in-groups` (complaint 1). The highest-impact shared complaint: a freeze or a value that can never be seen.
- In: P2 `readable-values` (complaint 2). Smallest fix for values that look empty and read as a bug in the user's app.
- In: P3 `aurelia1-track-updates` (complaint 3, parity). The one parity item that answers a top complaint.
- In: P4 `ranked-by-type` (complaints 4, 5). Top Angular DevTools ask (28 👍) plus a six-year React wish, panel only, S.
- In: P5 `find-in-state` (complaints 6, 7). Two long-open Redux asks (12 and 22 👍), panel only.
- In: P6 `profiles-on-any-page` (complaint 11). Small, removes a dead end; weakest evidence of the six, but S and no risk.
- Backlog: P7 "could not read" (complaint 9). Needs the cause of round-16 candidate 10 found first.
- Backlog: P8 find in the inspector's values (complaint 6). P5 answers the stronger Store half; the inspector already filters names.
- Backlog: P9 console formatters (complaint 2). Needs a DevTools setting the user must turn on and runs in the page; spike first.
- Backlog: P10 soak check (complaint 1). Test only; more useful after P1 lands.
- Later rounds: parity part 1 items `aurelia1-component-source`, `aurelia1-inspector-di`, `aurelia1-router-hooks`, `aurelia1-lifecycle-errors`, `aurelia1-events-layer` to round 18; part 2 to round 19. They close Aurelia 1 gaps but answer no complaint of other tools' users.

Also decided by the Project Owner (no user choice left): groups of 100 like the Console; Group by component remembered; Open a saved profile only in the panel; Find in state as plain text; fixture additions (`createdAt`, 250-item `bigList` in the v2 fixture, a saved profile under `e2e/fixtures/`); Aurelia 1 counts only after the component is attached.

### ASK USER (round 17)

Proposed default, not answered yet (the item is built with the default unless the user says otherwise):

- "Dates as `Date 2026-12-07T10:00:00.000Z` (UTC, the same as Copy and the Store's JSON) or in local time as the Console shows them?" Default: UTC ISO text.

Status 2026-12-07: all six items are built with the UTC default (commits `c16db2a` to `8e02ef8`, each with its Senior Engineer review and fixes) and QA-verified (round 17 QA: passed, no blocking defect; `bun test` 2584/2584, `bun run lint` clean, Playwright 526/526 on the first run, Aurelia 1 specs 96/96 over three runs, docs screenshots 18/18; `aurelia1-components.png` regenerated because Clear counts now shows on Aurelia 1, the rest timestamp and timing noise, reverted; pre-hook 3753 bytes, no new bytes; no new dependency, permission or theme setting; no fixture lockfile names the private registry). Recording cost (500 counter clicks, median of 7, two runs): v2 fixture 2.6 ms without the hook, 2.2-2.3 ms idle, 5.2-6.3 ms with all five Timeline layers, 3.2 ms profiling, 3.4-3.5 ms with Track updates on; v1 fixture 1.7-1.8 ms without the hook, 1.5-1.6 ms idle, 2.5-2.6 ms Timeline, 1.6-1.7 ms profiling, 1.6-1.7 ms with Track updates on. Open (known limits from the item reports, none blocking): the Store builds all group rows up front (`shortcut:` in `store-format.ts`); a v1 binding in a view that is bound but never attached is not counted; while a saved profile is open with no app the "Extension was reloaded" notice is hidden until Close profile. None of the six changes is archived yet.

## Next: round 18

Decided 2026-12-07 by the Project Owner with the Architect. User request 2026-12-07: "plan round 18 meanwhile". Source: "Draft: round 18 (Aurelia 1 parity, part 1)" (user decision "C: full parity", architecture §22 R16-5) and the round 17 Senior Engineer leftovers; include or backlog under the user's "let project owner decide about including or backlog". Decisions: `architecture.md` §24 (R18-1 to R18-6). Starts after round 17 (its QA included).

Six one-session items, each one OpenSpec change under `openspec/changes/<id>/` (`proposal.md`, `design.md` with the exact copy, delta specs, TDD `tasks.md`; the specs there are the binding acceptance criteria). Build order 6, 1, 2, 3, 4, 5: item 6 first, because it fixes two faults in what round 17 just shipped and touches no parity code; 1 before 3 (the Router opens the class through item 1's `v1ComponentType`); 2 is independent; 4 before 5 (both add to the v1 branch of `ensurePatches` in `timeline.ts`). Rules per item as in rounds 15-17: TDD, `bun test`, `bun run lint` zero warnings, `bun run build`, e2e of the touched tab headless (never `HEADED`, never ports 4180/4181; rebuild a changed fixture, `dist` and `dist-prod` before e2e); specs, user guide (its "Aurelia 1 limitations" rows shrink with each item) and Antora pages in the same commit group as the behaviour; round 10 UI rules (self-evident, visible words, one place per action, hidden when it can never work on this page, one indent step per nesting level); binding modes only toView, fromView, twoWay, oneTime; page-facing wrappers keep our code inside `try` and rethrow the page's error unchanged; new v1 logic in `src/hook/v1.ts` or a sibling `v1-*.ts` (R16-5); a Senior Engineer review after each item. No new dependency, no new permission, no `chrome.debugger`, no pre-hook bytes (target 3840 stays), no own theme setting. Local only.

### Premises checked (2026-12-07, HEAD `8e02ef8`)

Aurelia 1 sources, `e2e/fixtures/aurelia1-app/node_modules/*/dist/native-modules/*.js`: every line the draft cites still holds (`aurelia-templating.js` 1065 `viewFactory`, 1070 `controllers`, 1071 `bindings`, 1835 `BoundViewFactory.prototype.create`, 1902 `ViewFactory.prototype.create`, 2777 `Controller.container`, 2919 `liftsContent`, 2966 `behavior.target`, 2967 `usesShadowDOM`; `aurelia-binding.js` 4951 `updateTarget`, 4959 `call`, 5237 `Listener.prototype.callSource`; `aurelia-dependency-injection.js` 53 `target.inject` from `@autoinject`, 431-433 `_resolvers`, `root`, `parent`; `aurelia-router.js` 94 and 1472 `component`, 388-415 `add*Step`, 582 `currentInstruction`, 1877-1885 `PipelineSlot.steps`, 1992 `pipelineProvider`). Added: `Listener.prototype.handleEvent` (`aurelia-binding.js:5249`) is what every dispatch path calls (direct `:3258`, delegated `DelegateHandlerEntry.prototype.handleEvent` `:3302-3315`) and it calls `callSource`; `Listener` keeps `targetEvent`, `delegationStrategy`, `sourceExpression`, `target` (`:5225-5235`); `Container` also accepts a static `inject()` function (`aurelia-dependency-injection.js:417`); `PipelineProvider.steps` (`aurelia-router.js:1894-1906`) holds the four slots, each with `slotName` and `steps` (classes or instances with `run`); the router calls the view-model's `canActivate`/`activate`/`canDeactivate`/`deactivate` by name (`:1627`).

Our code at HEAD (round 17 included), corrected where the draft no longer held:

- Item 1 holds: `getComponentType` (`src/hook/overlay.ts:382`) returns `null` for a v1 controller (`v1Hosts.has(c)`); `definitionInfo` (`src/hook/definition.ts`) sets `hasType: false` for v1; `showOpenActions` (`inspector-view.ts`) is `aureliaVersion !== 1 && hasType !== false`. Spec `component-source-navigation` "Aurelia 1 hides unsupported header actions". Fixed: the fixture class is `components/counter.js`, not `counter.ts` (the v1 fixture is plain JS).
- Item 2 holds with two corrections. `extractEnhancedDISnapshot` (`install.ts`) returns `unavailableReason: 'v1'` ("Not available for Aurelia 1."); `canShowContainer` excludes v1; the v1 inject list is read (`behavior.target.inject`) but only as an array. Correction 1: `user-card` injects nothing; `counter` injects `EventAggregator` and `service-scope` has its own container (`NewInstance.of(ScopedCounter)`), so the acceptance uses those. Correction 2: `findContainerId` (`src/hook/services.ts:351`) walks `controller.parent`, which a v1 controller does not have, so on v1 it always answers `root:0`; Show in Services needs the DOM walk `collectV1` already uses.
- Item 3 holds: `buildV1Snapshot` (`src/hook/router-v1.ts`) sets `hooks: null` on every node; `getRouteSource` returns "Not available for Aurelia 1"; `router-tab.html` hides Hooks with `!isV1Router`; `openSourceReason` says "Not supported in Aurelia 1"; `RouteHookName` has only the v2 names. Fixed: the fixture has no `users` route; it is `users/:id` (name `user`, `UserDetail` with `canActivate` and `activate`), and `reports` is the lazy route. The fixture has no pipeline step yet.
- Item 4 holds: the v2 lifecycle wrapper (`timeline.ts` `lifecycleWrapper`) feeds `deps.onError` → `errors.record(…, 'lifecycle', …)`; the v1 branch of `ensurePatches` patches only history and the bus; `onError` in `install.ts` names the component with `definition.name`, which is empty on v1 (`componentName` in `v1.ts` handles both). `V1_CONTROLLER_HOOKS` is in `src/hook/vm-hooks.ts`.
- Item 5 holds, reworded: `V1_LAYERS` (`timeline.ts:60`, `timeline-tab.ts:28`) leave out `events`; the v1 empty text says "Messages, navigations and errors show up here."; on v1 the Profiler names every non-navigation activity "Activity" (`profiler.ts` `triggerOf`), because `profiler.event` is called only from the v2 `patchEvents`. The draft's "the Event section has no Trigger" matched nothing in the code and is replaced by that last point. The round 17 binding walk is `createV1BindingOwners()` in `src/hook/v1-bindings.ts` (`index(roots)` returns every binding of every v1 view, `holderOf(binding).owner` its custom element), used by `updates.ts`; item 5 reuses it. Listener bindings are in `view.bindings`, so the walk already reaches them.
- Leftovers (round 17 Senior Engineer): (a) `store-format.ts:23` "shortcut: builds every group eagerly (about 70 ms for 50k items)"; (b) `rankedItems` (`profiler-tab.ts:288`) filters by `includes`, and `showInstances` puts the name in that filter, so `user-card` also lists `user-card-list`, against the `ranked-by-type` scenario "only `user-card` instances are listed"; (c) `findInState` `prune` (`store-format.ts` ~83) replaces a key-matching row's children by its matching descendants, so the row's other children cannot be opened, while a key-matching row without matching descendants keeps them all.

### 1. `aurelia1-component-source` (S) - parity, draft item 1

Why: on Aurelia 1 the inspector header shows only "Elements"; Open in Sources, Open in editor and Alt+O / Alt+Shift+O are missing, although the class is one property away.
Design: one `v1ComponentType(controller)` in `src/hook/v1.ts`: `behavior.target` when it is a function (`aurelia-templating.js:2966`), else `viewModel.constructor` when it is not `Object`. `getComponentType` (`overlay.ts`) uses it for v1 controllers; `definitionInfo` sets `hasType` from it; `showOpenActions` drops the version check. Custom elements and custom attributes alike. No new copy: the header buttons "Sources" and "Editor", their titles "Open the component class in Sources (Alt+O)" and "Open the component class in your editor (Alt+Shift+O)", and the menu items are the v2 ones.
Dependencies: none.
Acceptance: unit: `v1ComponentType` for a `behavior.target` class, the `viewModel.constructor` fallback, `null` for a plain object; `definitionInfo` of a v1 controller has `hasType: true`; the header of a v1 component shows "Sources" and "Editor". E2E (v1 fixture, real DevTools): Open in Sources on `counter` opens `counter.js` with the `Counter` class.

### 2. `aurelia1-inspector-di` (M) - parity, draft item 2

Why: Dependency injection says "Not available for Aurelia 1." and Show in Services is missing, although the Services tab already lists v1 containers and registrations.
Design: a v1 path of the enhanced DI snapshot (`version: 1`). Dependencies from `behavior.target.inject`: an array, or the result of a static `inject()` function (called inside `try`); a v1 resolver key (`Lazy.of`, `All.of`, `Optional.of`, `Factory.of`, `NewInstance.of`: an object with `key` and `get`) is named `<Kind>.of(<key name>)` with the class name when it is readable, else the key name. The providing container and the instance come from `_resolvers` along `parent` (`resolverInstance`): an existing singleton or instance shows its instance and preview, a transient shows none; the v1 path never calls `container.get`, so the inspector never creates an instance. Container hierarchy and available services come from the same DOM walk as the Services tab (`collectV1`: the component's container, then each ancestor element's controller container that differs, then the root). `findContainerId` gets that DOM walk for v1, so Show in Services and Alt+S land on the component's listed container or its nearest listed ancestor. `canShowContainer` drops the version check. No new copy; "Not available for Aurelia 1." is removed and the reason `v1` with it.
Dependencies: none.
Acceptance: unit: an array `inject`, a static `inject()`, a `NewInstance.of` key named `NewInstance.of(ScopedCounter)`, a transient shows no instance and `container.get` is never called; `findContainerId` of a v1 component under `service-scope` answers `service-scope`'s id, of `counter` answers `root:0` with `own: false`; no "Not available for Aurelia 1." in `src`. E2E (v1 fixture): `counter`'s Dependency injection lists `EventAggregator` with Show in Services, which selects `EventAggregator` in Root container; on `service-scope`, Show in Services (Alt+S) selects the `service-scope` container with `ScopedCounter`.

### 3. `aurelia1-router-hooks` (M) - parity, draft item 3

Why: the v1 Router detail has no Hooks section and Open in Sources says "Not supported in Aurelia 1", so a v1 user cannot see what runs on navigation or jump to the routed class.
Design: in `buildV1Snapshot`, the root `/` lists the app router's pipeline steps as hooks: for each slot of `router.pipelineProvider.steps` with `slotName` `authorize`, `preActivate`, `preRender` or `postRender`, one row per step named after the slot, owner the step's class name (`step.name` for a class, `step.constructor.name` for an instance), `source: 'pipeline'`. The active route (and an active child route) lists the routed view-model's own `canActivate`, `activate`, `canDeactivate`, `deactivate` from `currentInstruction.viewPortInstructions[*].component.viewModel` (`aurelia-router.js:94`, `:1472`), owner its class name, `source: 'component'`. Every other route keeps `hooks: null`: Aurelia 1 keeps only the active route's component, and the hook never loads a route module. `getRouteSource` serves v1: `null` target → `v1ComponentType` of the active view-model (item 1); a hook index → the view-model method or the step's `run`, through `originalOf`. Panel: the Hooks section shows on v1; owner text "<owner> (pipeline)" for steps, like "(lifecycle)" on v2. Copy on v1 for an inactive route: Hooks says "Hooks are shown while this route is active."; Open in Sources is disabled with the title "Open the route first: Aurelia 1 keeps only the active route's component". "Not supported in Aurelia 1" is removed.
Dependencies: item 1 (`v1ComponentType`).
Acceptance: unit: steps listed per slot in pipeline order with their owner; the active route lists only the implemented hooks; an inactive route has `hooks: null` and the two texts; `getRouteSource` for the class, a hook and a step's `run`; a redirect keeps "Redirect routes have no component". E2E (v1 fixture; the fixture adds an `AuthorizeStep` with `config.addAuthorizeStep`): on `/users/1` the `users/:id` route lists `canActivate` and `activate` of `UserDetail`, Open in Sources opens `user-detail.js`; `/` lists `authorize` with "AuthorizeStep (pipeline)"; `reports` says "Hooks are shown while this route is active."

### 4. `aurelia1-lifecycle-errors` (S) - parity, draft item 4

Why: on Aurelia 1 a throw in `bind`, `attached`, `detached` or `unbind` shows only as a window error without a component, or nowhere when a promise swallows it; on v2 it is an Errors row naming the component and is counted in the inspector.
Design: the v1 branch of `ensurePatches` (`timeline.ts`, run on configure and on every tree change) patches `bind`, `attached`, `detached`, `unbind` of the v1 `Controller.prototype` (found from the v1 root with `methodOwner`, all four in `V1_CONTROLLER_HOOKS` present, as the profiler does) once, whatever Timeline layers are on, as on v2. The wrapper calls the original; on a throw from a custom element's controller (`behavior.elementName`) it calls `deps.onError(error, controller)` inside `try` and rethrows the same error. `onError` in `install.ts` names the component with `componentName` (`v1.ts`), so v1 rows carry the element name. The error log's existing de-duplication keeps one entry when the same error also reaches `window` `error`. No new copy.
Dependencies: none (before item 5: same `ensurePatches` branch).
Acceptance: unit: a throwing `attached` records one `lifecycle` entry with the component id and name and rethrows the same object; a custom attribute's throw is not recorded as lifecycle; the patch is applied once; with no throw the result is returned unchanged. E2E (v1 fixture; the fixture adds `failing-panel`, whose `attached` throws "Fixture attached failure", shown by the button "Throw in attached"): with Errors recording, the button gives one Errors row "Fixture attached failure" naming `failing-panel`.

### 5. `aurelia1-events-layer` (S-M) - parity, draft item 5

Why: the v1 Timeline has no Events chip, so "what did my click run" cannot be answered, and the v1 Profiler names every such activity "Activity" instead of the event.
Design: the v1 branch of `ensurePatches` finds the listener prototype by shape among the bindings `createV1BindingOwners().index(v1Roots)` returns (round 17, `v1-bindings.ts`): a binding with `targetEvent` and `delegationStrategy` whose prototype owns `handleEvent` and `callSource`; it wraps `handleEvent` once (`aurelia-binding.js:5249`; trigger, delegate and capture all reach it, and `callSource` is not wrapped, so a handler counts once). Retried on each tree change until a listener exists. The wrapper does what the v2 one does: `profiler.event(type, handler)` while profiling, then an `events` row with the event type as title, `detail.target` from `binding.target`, `detail.handler` from `sourceExpression.toString()`, the component from `holderOf(binding).owner` (one re-index on a miss; no owner, no component), and `detail.error` when the handler throws (rethrown unchanged). `V1_LAYERS` is removed from the hook and the panel: Aurelia 1 records all five layers and shows the Events chip; the empty text is "Press Record, use the app, then press Stop. Events, messages and navigations show up here." on both versions. The Performance track is unchanged (round 19 `aurelia1-performance-track`).
Dependencies: round 17 `aurelia1-track-updates` (`v1-bindings.ts`); item 4 (same branch).
Acceptance: unit: the prototype is wrapped once and a `call` binding is not; a row has the type, target, handler and owner; a throwing handler gives `detail.error` and the same error to the page; off costs one flag check; `configureTimeline` on v1 returns all five layers; a v1 profile activity started by a click is named "click → increment()". E2E (v1 fixture; the fixture adds a `click.delegate` button "Increment (delegate)"): with Events recording, `counter`'s "+" gives one Events row "click" with `increment()` and `counter`, and the delegate button one row with `increment()` and `app`; the Events chip is shown.

### 6. `round-17-leftovers` (S) - round 17 Senior Engineer leftovers (b) and (c)

Why: two answers of round 17 are wrong for the user: Show instances of `user-card` also lists `user-card-list`, and Find in state hides the children of a row whose key matched once one of them matches too.
Design: (b) `showInstances` remembers the name; while the filter text is exactly that name, Ranked lists only rows whose name equals it (case-insensitive); typing in the field, Escape or Clear returns to substring matching. (c) In `findInState`, a row that matches by key keeps all its children: those holding a match are expanded down to it, as today, the others are kept collapsed in their order; counts and marks are unchanged. No new copy.
Dependencies: round 17 `ranked-by-type`, `find-in-state`.
Acceptance: unit: Show instances on `user-card` with `user-card` and `user-card-list` in the activity lists only `user-card`; typing one more character and deleting it lists both; Find `user` in `{ user: { name: 'user1', tags: ['a'] } }` shows `user` expanded with `name` (marked) and `tags` (collapsed, not marked) and says "2 matches". E2E: none (unit-covered; both run in the panel only).

### Why these

- Items 1-3: what a v1 user meets first in the inspector and the Router (option B gaps of R16-5), in the draft's order.
- Items 4-5: the two Timeline layers v1 still lacks; item 5 also names v1 Profiler activities.
- Item 6: two small faults in round 17 output, against its own spec; cheaper now than after the parity rounds.

### Left out

- Leftover (a), the eager State tree build (about 70 ms per record select at 50k items): `backlog.md` "round-18 candidates" item 5 (Lazy Store State children), now with the measurement.
- Container hierarchy owner names for v1 containers of components without app registrations (they are skipped, as in the Services tab).
- v1 Performance track Events and Components spans: round 19 `aurelia1-performance-track`.
- The v2 DI section resolves dependencies with `container.get`, which can create a transient; v1 never does (item 2). Making v2 match is a candidate (`backlog.md` "round-19 candidates").
- Draft round 19 and the round 20 review cleanups: unchanged in scope.

### Include or backlog (Project Owner decision, 2026-12-07)

User decision 2026-12-07: "let project owner decide about including or backlog". Round 18 is at most six one-session items: the five parity part 1 items keep their place (R16-5), so one slot is left.

- In: `aurelia1-component-source`, `aurelia1-inspector-di`, `aurelia1-router-hooks`, `aurelia1-lifecycle-errors`, `aurelia1-events-layer`. R16-5 "C: full parity", part 1.
- In (item 6): leftover (b) Show instances lists other components. A wrong answer from our own button, and it breaks the `ranked-by-type` scenario; a few lines.
- In (item 6): leftover (c) Find in state drops a key match's children. Hides state the user searched for; a few lines in the same kind of code.
- Backlog: leftover (a) eager group build. 70 ms per select at 50k items is under the 100 ms response budget and no user has met it; the `shortcut:` note stays and backlog candidate 5 carries the number.

Also decided by the Project Owner (no user choice left; the draft's three ASK USER questions): the inspector gaps (items 1-3) before the Timeline layers (4-5), yes; the review cleanups stay in round 20 with new v1 logic in sibling `v1-*.ts` modules, yes (already decided in round 17); v1 fixture additions, yes: `failing-panel` behind "Throw in attached", a `click.delegate` button "Increment (delegate)", an `AuthorizeStep` pipeline step (fixture only; nothing new in the default tree). Further: v1 pipeline steps are listed on the root route `/` (they run for every navigation); a v1 resolver key is named `<Kind>.of(<key>)`; v1 DI never creates an instance; v1 lifecycle errors are recorded for custom elements only, as on v2.

### ASK USER (round 18)

Proposed default, not answered yet (the item is built with the default unless the user says otherwise):

- "On Aurelia 1 the Router shows hooks and Open in Sources only for the active route, because Aurelia 1 keeps no component of other routes and loading a route's module would run your code. Keep it that way?" Default: yes, active route only; never load a route module.

## Draft: round 19 (Aurelia 1 parity, part 2)

Proposal 2026-12-07, not decided; no OpenSpec changes yet. Moved from "Draft: round 18" on 2026-12-07. Same source and rules as "Next: round 18". Item 1 builds on round 17 and round 18 `aurelia1-events-layer`, item 5 on round 18 `aurelia1-lifecycle-errors` and `aurelia1-events-layer`, item 3 on nothing but follows round 18. Adjusted 2026-12-07 when round 18 was decided (items 1 and 5 only).

1. `aurelia1-profiler-updates` (S). Why: the v1 Profiler has no Updates rows. Feed binding updates into the profiler while it records. Relies on: the round 17 `aurelia1-track-updates` tap (`updateTarget` on the v1 binding prototypes). Dependencies: round 17 item 6 (`aurelia1-track-updates`); round 18 `aurelia1-events-layer` names the activity after the click. Acceptance: a v1 click on `counter`'s "+" shows an Updates row under the activity "click → increment()".
2. `aurelia1-profiler-templates` (S-M). Why: the v1 Profiler has no Templates rows, so view creation time is invisible. Relies on: `ViewFactory.prototype.create` (`aurelia-templating.js:1902`) reached through `view.viewFactory` (`:1065`), and `BoundViewFactory.prototype.create` (`:1835`) for template controllers. Dependencies: none. Acceptance: navigating to `/users` on v1 shows Templates rows for `user-card` views under the navigation activity.
3. `aurelia1-template-controller-rows` (M). Why: on v1 `if`, `with`, `repeat` and `compose` are not tree rows, so a repeated component hangs directly under its parent and "Hide template controllers" has nothing to hide. Relies on: custom-attribute controllers in `view.controllers` (`aurelia-templating.js:1070`) whose behavior `liftsContent` (`:2919`); children through `viewModel.view` (`If`, `With`: `aurelia-templating-resources.js:215`, `:391`) and `viewModel.viewSlot.children` (`Repeat.prototype.views`, `:1178`); `Compose.viewSlot` (`:60`). Dependencies: none. Acceptance: the v1 fixture tree shows `repeat.for` with its `user-card` rows under it, and Components only hides it again.
4. `aurelia1-shadow-dom-mark` (S). Why: shadow-DOM components are not marked on v1. Relies on: `behavior.usesShadowDOM` (`aurelia-templating.js:2967`). Dependencies: none (folds into item 3 if built in the same session). Acceptance: a `@useShadowDOM` fixture component is marked as shadow DOM in the tree, as on v2.
5. `aurelia1-performance-track` (S-M). Why: the v1 Performance track has Router, Messages and store entries only; v2 also shows component activations and lifecycle. Emit the same Components, Lifecycle and Events measures from the v1 wraps. Relies on: the `Controller.prototype` wrap of round 18 `aurelia1-lifecycle-errors` in `timeline.ts` (installed whatever the layers, `V1_CONTROLLER_HOOKS`) and the listener `handleEvent` wrap of round 18 `aurelia1-events-layer` (`spanEvent` on v1). Dependencies: round 16 item 2; round 18 items 4 and 5. Acceptance: with the setting on, a v1 navigation shows Components measures for `user-detail` in the Performance panel.
6. `aurelia1-plugin-panels` (M, conditional). Why: the built-in i18n, Dialogs and Validation panels are v2-only, while aurelia-i18n, aurelia-dialog and aurelia-validation exist on v1. Not verified: none of the three is installed in `e2e/fixtures/aurelia1-app/node_modules`, so their internals could not be checked. First step of the item: add them to the v1 fixture and check that the state each panel shows (active locale and resources; open dialogs; validation controllers and errors) is reachable through public or stable fields. A plugin whose state needs private or minified fields moves to "explicitly not" and is reported to the user. Dependencies: none.

Explicitly not (architecture §22 R16-5): `@watch` dependencies (Aurelia 1 has no `@watch`; the Reactivity note stays), Activations / Still activating (Aurelia 1 has no controller activation state to read, only router `activate` promises, which the Profiler already times), `router-direct` (an Aurelia 2 package). Left as candidates after round 19: Check match for child routers on v1 (today app router only); names for router hooks that run before their component exists.

### ASK USER (round 19)

Proposed defaults, not answered yet:

- "Plugin panels on v1: add aurelia-i18n, aurelia-dialog and aurelia-validation to the v1 fixture (fixture only, never to the extension) to build and test them?" Default: yes.
- "If a v1 plugin's state is only reachable through private fields, drop that panel for v1 instead of reading private fields?" Default: yes, drop it and say so in the user guide's Aurelia 1 table.
- "Template controller rows on v1 use the same Hide toggles and defaults as v2 (hidden by Components only)?" Default: yes.
- "After round 19, remove the user guide's 'Aurelia 1 limitations' table and keep only the remaining differences in each tab's section?" Default: yes.
