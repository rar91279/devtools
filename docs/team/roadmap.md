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

- **`aurelia-store` for Aurelia 1.** New fact: `aurelia-store` connects to `window.__REDUX_DEVTOOLS_EXTENSION__` unless `devToolsOptions.disable` is set, so the prehook's Redux shim probably captures its actions already; the Store tab would need the v1 gate lifted and the jump/dispatch path checked (M). Testing needs `aurelia-store` and `rxjs` in `e2e/fixtures/aurelia1-app/package.json` (fixture only). Question: "May we add aurelia-store and rxjs to the Aurelia 1 fixture so the Store tab can support aurelia-store?" If yes, it becomes group 5.
- **Larger "later" items** stay later unless the user names one: tree virtualisation with `hide-synthetic-rows`, `profiler-tab`, Plugin API v2 with i18n/validation/dialog sections, `iframe-apps`, child-container event aggregators, open-in-editor (source-navigation phase 2), the SVG reactivity graph, Watch on nested paths and getters, live Map/Set updates, `services-resolution-path`, `definition-metadata`, `about-menu`, the tree row following the picker pointer. Question: "Do you want any of these in this round?"
- **Manual QA pass** through every "Manual check" in `backlog.md` needs a person in real Chrome; not a developer group.
