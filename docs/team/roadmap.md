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
| i18n / validation / dialog custom inspector tabs | Deferred | Medium feasibility, small audience. Better delivered through the plugin API than built in. |
| Plugin API v2 (timeline layers, custom inspector sections, `AppTask` package) | Deferred | The existing `aurelia-devtools-panel-*` bridge works. The new surfaces must settle first. |
| Store tab for store-v1 / aurelia-store v1 | Deferred | The shim makes it cheap, but the v1 sources were not verified, so it comes after `@aurelia/state` ships. |
| Aurelia v1 parity for new tabs (Router/Store/Timeline) | Deferred | The v1 notes come from memory and were not verified. v1 keeps today's tree and inspector. New tabs show "Not supported in this version". |
| `router-direct` support in the Router tab | Deferred | Medium feasibility, a less structured config, and declining use. |
| Tree virtualisation (>500 rows) | Deferred | It is needed for large apps but is not a blocker. Roving tabindex and in-place filter come first. It will be tracked as a follow-up in `controller-component-tree`. |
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
