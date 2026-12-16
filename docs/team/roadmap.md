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

## Round history

One line per finished planning section: the changes it planned and its last status. The full text of every section (order reasons, QA plans, measurements, manual checklists) is in git: `git show b5abe8d1:docs/team/roadmap.md`. Every built change is archived under `openspec/changes/archive/`; the decisions per backlog row are in `backlog.md`.

- **inspired by Angular DevTools**: Full analysis, feature matrix and rejections: [angular-devtools-analysis.md](angular-devtools-analysis.md). Each id is the future OpenSpec change name. Build order:
- **message bus listeners**: Full analysis, mechanism list and rejections: [message-bus-analysis.md](message-bus-analysis.md).
- **source navigation**: User feedback: in the Messaging tab, double-clicking a subscriber opens Sources, but it shows compiled code with no reference to the original class. Asked: "add to roadmap if fixable (link to project …
- **deferred batch**: Every deferred, adopt-later and rejected-for-now item, triaged with value, effort, risk and a decision: [deferred-analysis.md](deferred-analysis.md). Build order:
- **feedback round 3**: Full plan with designs and acceptance criteria: `feedback-round-3.md` (in git history). Build order:
- **deferred round 2**: Decided 2026-12-04 by the Project Owner after the user said "proceed with deferred". Sources: `backlog.md`, the "deferred batch" above, `deferred-analysis.md`, `feedback-round-3.md` and the leftovers …
- **deferred round 3 (deferred items and competitive ideas)**: Status: shipped (`19adab7`..`c4536f5`) and QA-verified. Changes from the plan: no "Hide synthetic views" checkbox (the hook already folds synthetic views into their parent), the `⋯` menu shows in …. Status: shipped (`19adab7`..`c4536f5`) and QA-verified. Changes from the plan: no "Hide synthetic views" checkbox (the hook already folds synthetic views into their parent), the `⋯` menu shows in every layout, and the …
- **round 6**: Decided 2026-12-04 by the Project Owner with the Architect. The user chose these six items, in this build order. Architecture decisions: `architecture.md` §12 (R6-1 to R6-6). Each item is one …
- **round 7**: Decided 2026-12-05 by the Project Owner with the Architect and the UX designer. Inputs: the user's round 7 goals (better UX and DevEx, plainer words, fewer dead ends, interoperation between the …
- **round 8**: Decided 2026-12-05 by the Project Owner with the Architect and the UX designer. Inputs: the user's choice of `backlog.md` "## round-8 candidates" 1, 4 and 6, `ux-audit-round-7.md` findings [4] and …
- **round 9**: Decided 2026-12-05 by the Project Owner with the Architect and the UX designer. The user named no items; the team chose them from `backlog.md` "## round-8 candidates" (2, 3, 5, 10, 11, 12, 13) and …
- **round 10**: Decided 2026-12-06 by the Project Owner with the Architect and the UX designer. User goal (verbatim): "more user friendly, dont-make-me think, no curiosity". Inputs: `ux-walkthrough-round-10.md` …. Status 2026-12-06: all six items are built (commits 75767c8 to f8365ba). The open defects of the round 10 QA pass are round 11 ITEM 0, `round-10-leftovers`.
- **round 11**: Decided 2026-12-06 by the Project Owner with the Architect and the UX designer. User goal (verbatim): "rethink profiler - more waterfall typed profiling, promises (fetch) measurement, memory, leakage …. Status 2026-12-06: done (commits de0ceb4 to 3d31fbc, change archived as `2026-12-06-round-10-leftovers`).
- **round 12**: Status 2026-12-06: all six items are built (commits 06f77f0 to b8990ea) and QA-verified (round 12 QA: passed, no blocking defect). The open QA defects are round 13 items 1 and 2.. Status 2026-12-06: all six items are built (commits 06f77f0 to b8990ea) and QA-verified (round 12 QA: passed, no blocking defect). The open QA defects are round 13 items 1 and 2.
- **round 13**: Status 2026-12-06: all six items are built (commits 7600e9c to 509f3f2) and QA-verified (round 13 QA: passed, no blocking defect; `bun test` 2343/2343, Playwright 487/490 on the first run, the 3 …. Status 2026-12-06: all six items are built (commits 7600e9c to 509f3f2) and QA-verified (round 13 QA: passed, no blocking defect; `bun test` 2343/2343, Playwright 487/490 on the first run, the 3 failing extension file …
- **round 14**: Status 2026-12-06: all six items and the user's Memory feedback item `useful-leak-check` are built (commits 7c32633 to 1a55693) and QA-verified (round 14 QA: passed, no blocking defect; `bun test` …. Status 2026-12-06: all six items and the user's Memory feedback item `useful-leak-check` are built (commits 7c32633 to 1a55693) and QA-verified (round 14 QA: passed, no blocking defect; `bun test` 2442/2442, Playwright …
- **round 15**: Decided 2026-12-06 by the Project Owner with the Architect and the UX designer. The user said "yes, build the remaining round 14 items with defaults, and gon in round 15"; every ASK USER below is …. Status 2026-12-07: all six items are built (commits 285b9a2 to e2d8cc8, each with its Senior Engineer review and fixes) and QA-verified (round 15 QA: passed, no blocking defect; `bun test` 2501/2501, Playwright 512/513 …
- **round 16**: Decided 2026-12-07 by the Project Owner with the Architect and the UX designer, from the "Draft: round 16" of 2026-12-06 (user decisions: "plan the should-fix findings for round 16", 2026-12-06; …. Status 2026-12-07: all six items and the follow-up `hierarchy-indent-step` are built (commits `f38ad2a` to `eaf64de`, each with its Senior Engineer review and fixes; item 4 ships S7 only, S2 waits for the manual …
- **round 17**: Decided 2026-12-07 by the Project Owner with the UX researcher and the Architect. User request 2026-12-07: "start round 16 after round 15 QA, proceed planing of 17 with focus on crtic of other tools …. Status 2026-12-07: all six items are built with the UTC default (commits `c16db2a` to `8e02ef8`, each with its Senior Engineer review and fixes) and QA-verified (round 17 QA: passed, no blocking defect; `bun test` …
- **round 18**: Decided 2026-12-07 by the Project Owner with the Architect. User request 2026-12-07: "plan round 18 meanwhile". Source: "Draft: round 18 (Aurelia 1 parity, part 1)" (user decision "C: full parity", …. Status 2026-12-07: all six items are built with the active-route default (commits `b701f8e` to `7eb4426`, each with its Senior Engineer review and fixes) and QA-verified (round 18 QA: passed, no blocking defect; `bun …
- **round 19**: Decided 2026-12-07 by the Project Owner with the Architect. User request 2026-12-07: "archive round 17 specs and plan round 19 meanwhile". Source: "Draft: round 19 (Aurelia 1 parity, part 2)" (user …. Status 2026-12-07: all six items are built with the "Aurelia 1 differences" default (commits `34e4aa8` to `c5b7af8`, each with its Senior Engineer review; the one should-fix, shadow roots of v1 components not observed …
- **round 20**: Decided 2026-12-07 by the Project Owner with the Architect and the Senior Engineer. User request 2026-12-07: "archive round 18 specs and plan round 20 meanwhile"; round 20 was set as the …. Status 2026-12-07: all six items are built (commits `90d93f9` to `d3c2923`, with the round 21 and 22 planning commits in between) and QA-verified (round 20 QA: passed, no blocking defect, no behaviour change found; `bun …
- **round 21**: Decided 2026-12-07 by the Project Owner with the Architect. User request 2026-12-07: "deffer Copy as Markdown, for the inspector, a Profiler activity and a Timeline row for a long time; Explore Data …. Status 2026-12-07: all six items are built (commits `c736da5` to `6babdf4`) and QA-verified (round 21 QA: passed, no blocking defect; `bun test` 2748/2748 with no port 80 traces, `bun run lint` clean, Playwright 549/549 …
- **round 22**: Decided 2026-12-07 by the Project Owner with the Architect and the Senior Engineer. User request 2026-12-07 (corrected): "plann round 22 try to close all unfinisched for RC1". Earlier user rules: …. Status 2026-12-08 (RC1 QA, round 22 QA: passed, **RC1 ready**; product code of `6bfe41f`, later commits only fixture hint text, images and docs; report `docs/team/qa-rc1.md`): `bun test` 2783/2783, `bun run lint` clean, …
- **round 23**: Decided 2026-12-07 by the Project Owner with the Architect; re-checked against HEAD `44e6b4e` (round 22 done, RC1 ready) on 2026-12-08. User requests 2026-12-07: "plan round 23 from the Post-RC1 …. Status 2026-12-08: all seven items are built (commits `9376aa7` to `c2da522`, each with its Senior Engineer review; the should-fix findings fixed in `eb5c71a`, `99fb3cf`/`ca26c00`, `a9be4f2`, `bd3ad7a` and `3eca36f`) …
- **round 24**: Decided 2026-12-08 by the Project Owner with the Architect on HEAD `bff9546` (round 23 built, QA passed, all seven round 23 changes archived in `b005d5a` to `bff9546`). User request 2026-12-08: …. Status 2026-12-08: all seven items are built (commits `2917e02` to `bfca1cc`, each with its Senior Engineer review; the should-fix findings fixed in `40f114d`, `0935ee5`/`7fe8b63`, `dd8846c` and `bfca1cc`) and …
- **round 25**: Decided 2026-12-08 by the Project Owner with the Architect on HEAD `f4d8913` (round 24 built, QA passed, all seven round 24 changes archived in `9b30690` to `f4d8913`). User request 2026-12-08: …. Status 2026-12-08: all seven items are built (commits `795711c` to `fea82cd`, each followed by a Senior Engineer review; the actionable findings fixed in `65e52c4`, `7ecc4a5` and `fea82cd`) and QA-verified (round 25 QA: …
- **round 26**: Decided 2026-12-08 by the Project Owner with the Architect. Drafted while round 25 was built (HEAD `7e0f148`) and re-checked on HEAD `9eda30b` (round 25 built and QA-passed, its seven changes …. Status 2026-12-08: all seven items are built (round-25-leftovers `1edb68b` to `04d8571`; v1-parity-gaps `3c433b2` to `98b3a63`; virtual-store-messaging-logs `39f3186` to `95632bf`; member-sources `8c5e2ad` to `630edde`; …
- **round 27**: Decided 2026-12-08 by the Project Owner with the Architect. Drafted read-only while round 26 was built (HEAD `04d8571`), then re-checked against HEAD `6eca505` after round 26 QA passed and its seven …. Status 2026-12-08: all nine items are built (round-26-leftovers `f0974ab` to `3afb1ac`; elements-repeat-item `b557a21` to `fb18198`; builtin-values `9d2fb7f` to `85638c2`; computed-setters `d17b40a` to `5d31610`; …
- **round 28**: Decided 2026-12-08 by the Project Owner with the Architect, on HEAD `d4e7f20` (round 27 built, QA-passed and its nine changes archived in `e74fc28` to `d4e7f20`). User request 2026-12-08 (verbatim): …. Status 2026-12-09: all seven items are built (round-27-leftovers `1a3fb81` to `f5cb057`; v1-attribute-aliases `63316fd` to `c93624e`; di-answered-by `2df5516` to `9c362f0`; profiler-waits-for `c50b7b3` to `149ff78`; …
- **round 29**: Decided 2026-12-09 by the Project Owner with the Architect. Drafted read-only while round 28 was in its QA (HEAD `bc19273`), re-checked on HEAD `bcf44e9` after the round 28 QA passed and its seven …. Status 2026-12-09: all seven items are built (round-28-leftovers `cb4d499` to `165d295`; components-search-cost `d19bf23` to `b535d56`; inactive-components `154989b` to `bbfbff4`; route-check-child-contexts `c518ea2` to …
- **round 30**: Decided 2026-12-09 by the Project Owner with the Architect. Drafted read-only while round 29 was being built (HEAD `bcf44e9`), re-checked on HEAD `23dcbff1` after the round 29 QA (not passed on one …. Status 2026-12-09: all seven round 30 items are built (round-29-leftovers `5a0b3bb6` to `3b847818`; v1-require-as-names `01bc8ddf` to `efc7a17d`; hook-minify `457b6404` to `871115f4`; store-keep-log-on-reload `14b01de7` …
- **round 31**: Decided 2026-12-09 by the Project Owner with the Architect, on HEAD `8cc1a3a6` after the round 30 defect fix (`ec38e2c5`) and the archive of its seven changes (`8c6d926d` to `a1db3d8c`). User request …. Status 2026-12-11: all seven round 31 items are built (round-30-leftovers `bf964f69` to `3a37b6ef`; timeline-duration-filter `242a8cb3` to `724fc22c`; profiler-binding-detail `31feb420` to `1f6d0648`; …
- **round 32**: Decided 2026-12-09 by the Project Owner with the Architect, drafted read-only on HEAD `50cabb74` while round 31 was being built, and re-checked 2026-12-11 on HEAD `d2340510` after the round 31 QA …. Status 2026-12-11: all four round 32 items are built (round-31-leftovers `762bc3d5` to `11f27966`, no product code; leak-check-weakref-guard `4e1d41d8` to `06b536e9`; console-formatters `21fc6ce9` to `7ad49be0`; …
- **round 33**: Decided 2026-12-11 by the Project Owner with the Architect. Drafted read-only on HEAD `7ad49be0` while round 32 was being built, then revised the same day on HEAD `25bbcee5` after the round 32 QA …. Status 2026-12-11: all seven round 33 items are built (round-32-leftovers `e235efa4` and `b96575fd`; v1-at-scale `085b1f4d` to `5f3360ab`; force-branches `aca406e3` to `55864b7b`, its guide, Antora and screenshot …
- **round 34**: Decided 2026-12-11 by the Project Owner with the Architect, drafted read-only on HEAD `25bbcee5` while round 33 was being built, then re-checked the same day on HEAD `10409a92` after the round 33 QA …. Status 2026-12-12: all seven round 34 items are built (round-33-leftovers `42148605` to `10f005bd`; goes-to-inner-bindings `5d92dc28` to `039da552`; plugin-extras-a `f86b0d4c` to `c54aaaa9`; resource-framework-names …
- **round 35**: Decided 2026-12-12 by the Project Owner with the Architect on HEAD `f8f28b0e`, after the round 34 QA (passed) and the archive of its seven changes (`9819d776` to `cd665e7b`). User: "start roaund 35", …. Status 2026-12-12: round 35 item 0 `round-34-leftovers` is built (`58c7b47f` to `a6a87d37`, test and docs only, Senior Engineer review fix in `a6a87d37`). Round 35 QA: not passed, one open defect; everything else green. …
- **round 36**: Decided 2026-12-13 by the Project Owner with the Architect on HEAD `a6b91f1c`, after the round 35 QA (not passed, one open defect) and the archive of `round-34-leftovers` (`ab5eec72`). User: "start …. Status 2026-12-13: round 36 item 0 `round-35-leftovers` is built (`d6a140b6` to `ab668b29`; Senior Engineer review fix in `646e8c01`). Round 36 QA: not passed, two open defects, neither in the round 36 change; the round …
- **round 37**: Decided 2026-12-13 by the Project Owner with the Architect on HEAD `bcc0544f`, after the round 36 QA (not passed, two open defects outside the round 36 change) and the archive of `round-35-leftovers` …. Status 2026-12-13: all five round 37 items are built (round-36-leftovers `0d1d713d` to `b1abe51a`; audit-hook-cleanup `99caabbf` to `c81a171d`; audit-panel-state `5cdddb0c` to `2cb170b7`, review fixes `e3f4525f` to …
- **round 38**: Decided 2026-12-13 by the Project Owner with the Architect on HEAD `57d335dd`, after the round 37 QA (passed, no open defect, one watch). User: "start round 38, close open tasks from older specs, …. Status 2026-12-13: round 38 is a close-out with no `src/` change (`57d335dd` to `e5f3f89f` touch only `docs/team` and `openspec`). Round 38 QA: passed, no open defect; QA ran the full suite anyway, not the reduced one. …
- **round 39**: Decided 2026-12-14 by the Project Owner with the Architect on HEAD `f2d320f2`, after the round 38 QA (passed, no open defect). User: "start round 39 with audit fixes 1-20". The audit is the second …. Status 2026-12-14: all five round 39 items are built (audit2-hook-inspect `8df32736` to `32d5db02`; audit2-hook-values `c5954a90` to `9055c117`; audit2-editing `34a85206` to `78891f08`; audit2-panel `9c20d3b7` to …
- **round 40**: Decided 2026-12-14 by the Project Owner with the Architect on HEAD `81318ef9`, after the round 39 QA (not passed, two open defects, both from round 39 changes). User: "start round 40, hide bindings …. Status 2026-12-14 (round 41): `round-39-leftovers` archived (`b035e924` ticks the review task, `f8f5e89b` moves it to `openspec/changes/archive/2026-12-14-round-39-leftovers`). No product change, so no QA run. No active …
- **round 42**: Decided 2026-12-14 by the Project Owner with the Architect on HEAD `fe157ce1`, after the round 40 QA (passed, no open defect) and the round 41 archive. User: "start round 42 with audit 17, 19, 20" …. Status 2026-12-14 (round 42 QA): the four round 42 items are built (`audit-leftovers`, `plugin-extras-b`, `optional-host-permissions` without the prompt flow per R42-3, `merged-frame-tree`). Round 42 QA: **not passed, 2 …
- **round 43**: Decided 2026-12-14 by the Project Owner with the Architect on HEAD `99629a75`, after the round 42 QA (not passed, two open defects, both in `merged-frame-tree`). User: "start round 43, keep host …. Status 2026-12-14 (round 43 QA): the round 43 item `round-42-leftovers` is built (`ddbd9908` latest tree read wins, frame-row change reads only, click on the previous page's tree; `dd9ae115` Elements pane finds a …
- **round 44**: editor-opening-fixes, surface-navigation-fixes, action-button-consistency. Status 2026-12-14 (round 44 QA): the nine user bugs are fixed in three changes, all archived (`6117ae10` editor-opening-fixes: `a8523371`, `5a41f71f`, `9deb4ec9`, `a757394c`, review fix `7a0a6aaf`; `cad90816` …
- **round 45**: button-style-everywhere, jetbrains-open-fix, round-45-backlog. Status 2026-12-15 (round 45 QA): the three round 45 items are built (`button-style-everywhere`: `a89e1e9c`, `7be2c2fe`, `bfcf73e0`, `9e62f1c7`, `a8f0cc91`, `eeedf41f`, review fixes `37141968`, `93da0662`; …
- **round 46**: e2e-server-isolation, round-45-watch-flakes. Status 2026-12-15 (round 46 QA): both round 46 items are built (`e2e-server-isolation`: `c4ee2ebb`, `f65220f7`, `063e5939` (port 4192, as Chrome and Node fetch block 4190), `147c8dcc`; `round-45-watch-flakes`: …
- **round 47**: test-type-hygiene, round-47-backlog. Status 2026-12-15 (round 47 QA): both round 47 items are built and archived (`test-type-hygiene`: `d76c60b0`, `7440685a`, `3bc56709`, archived `38f7c665`; `round-47-backlog`: `53159626`, outcomes `e46698a6`, archived …
- **round 48**: dev-server-class-locate, codebase-audit-fixes, editor-handoff-audit. Status 2026-12-15 (round 48 QA): all three round 48 items are built (`dev-server-class-locate`: `57ffe02a`, `d1feefdb`, `67d4efbc`, review fixes `0eb02552`, `32beffc3`; `editor-handoff-audit`: `ba6f6516`, `84007dc0`, …
- **round 49**: date-value-editing, round-48-watch. Status 2026-12-15 (round 49 QA): both round 49 items are built (`date-value-editing`: `941edeed`, `604f6caf`, `26e7bc9e`, `969183cf`, review fix `2501346c`; `round-48-watch`: `72a38ef3`, `362be9f9`); not yet archived. …
- **round 50**: editor-reopen-focus, picker-isolation, push-type-and-load, open-in-sources-wording. Status 2026-12-15 (round 50 QA): all four round 50 items are built (`editor-reopen-focus`: `bce6f970`, `ba61d266`, `1fbbe717`; `picker-isolation`: `f100a8fd`, `15c28d37`, review fixes `0344d342`, `ca50a252`, `9e15c7ea`; …
- **round 51**: v1-services-timeline-fixes, track-updates-split, per-origin-editor-root, pane-link-and-layout, memory-creation-flamegraph, round-51-backlog. Status 2026-12-16 (round 51 QA): all seven round 51 items are built (`v1-services-timeline-fixes`: `5700817b`, `c382a753`, `465232ed`; `track-updates-split`: `b635f507`, `4b90eac0`, `a6ce0d61`, `5f415141`, `0f93aa8f`, …
- **round 52**: round-51-defects, v1-edit-focus-and-fields, settings-editor-root-field, empty-and-link-consistency, timeline-store-consistency, round-52-backlog. Status 2026-12-16 (round 52 QA): all six round 52 items are built (`round-51-defects`: `91567795`, `9b2674b3`, `8ede9b90`, review fixes `6a3f543c`, `7a56a742`; `v1-edit-focus-and-fields`: `fa3af074`, `a289e023`, …
- **round 53**: round-52-defects. Status 2026-12-16 (round 53 QA): PASSED. `round-52-defects` is built (`3b5a6c8c`, `ee69907f`), not yet archived: the Services container tree fit is gone (no `fitStart`, `fit-start`, `fitPx`, `measureStart`, `treeFit` or …
- **round 54**: v1-autoinject, observable-properties. Status 2026-12-16 (round 54 QA): PASSED, no open defect; both built (`4b4b2b9a` to `4b778cd8`, `ad7dce65` to `a4d08e71`) and archived (`b5abe8d1`); the manual walkthrough of 2026-12-16 passed the round 48-54 checklist and raised findings A-I for round 55.
- **round 55**: inspector-walkthrough-fixes, services-filter-fixes, creation-recording-clarity. Status 2026-12-16 (round 55 QA): PASSED, archived (`286cfdf9`); all three built (`854398ca` to `6b906301`, `0c655570` to `d8a3aab0`, `afa98501` to `e584cc74`). bun test 3870 pass; lint clean; full Playwright suite 804 passed, 34 skipped, 0 failed; Aurelia 1 specs three times 233 of 234 (one Aurelia 2 Services State setup miss, see backlog round 55 QA); touched specs three times 213 of 213; EDGE 2 of 2; soak 10 min on both fixtures passed (0 stale rows, buffers at their caps); `HOOK_MEASURE` A/B against `7ff29e79`: Record creations with 20 added users +0.6 ms on v2, unchanged on v1, `listContainers` 1.7 KB (v2) and 1.5 KB (v1) at the same 0.2-0.4 ms; `build/hook.js` 243,734 bytes, pre-hook 3,737 bytes; `openspec validate --all --strict` 53 of 53. The manual walkthrough of round 55 passed A-I, kept every creation stack (`ffcd08fa`) and raised J, K and the old-hook idea for round 56.

## Next: round 56

Decided 2026-12-16 by the Project Owner with the Architect on HEAD `e8fb83b0`, after the round 55 QA (PASSED, archived `286cfdf9`) and the round 55 manual walkthrough in branded Chrome (`backlog.md` "Manual walkthrough round 55"). User request, verbatim: "plan the next round"; the open items are the walkthrough's J, K, the old hook after an extension update and the stale Memory screenshot, plus the round 55 QA open defect D1 (the user left including or backlogging to the Project Owner). Standing: performance and memory over idiomatic style; the smallest complete change, deletion first; measure before fixing where the cause is not certain; developers run targeted tests only and QA runs the full suite once.

Order:

1. `services-first-visit-tree` (J, D1). Measure first: an e2e loop (`SERVICES_LOOP`) opening Services right after the page loads and through Components › Show in Services right after DevTools opens, both fixtures, also at 4x CPU throttling, recording each `listContainers` answer, the tree rows and the header per run. D1 (" · 0 services", an empty container list) is fixed in any case: while the list is empty the 2 s poll also reads the containers (one eval per 2 s only in that state). J ("service-scope · 13 services" over an empty tree) gets a fix only in the one place the loop names (for example a stale `listContainers` reply); if it does not reproduce, the loop stays as a watch.
2. `stale-hook-notice` (old hook). The hook's `__au_devtools_installed__` holds a build stamp (a hash of the hook's source files computed once in `vite.config.mjs`, defined in the app and hook builds) instead of `true`; `getDetectionState` returns it and the shell shows "The page runs an older inspector. Reload the page." with a Reload page button when it differs (every pre-stamp hook holds `true`, so it differs). Never reinstalls, never reloads by itself; the pre-hook is not touched. Measure first: what breaks with an `e8fb83b0` hook under a HEAD panel, the hash time, the shared files the hook bundle imports.
3. `dev-deps-framework-area` (K, screenshot). Measure first on the v2 dev server on a spare port: the deps frames' origins and the frame `frameworkArea` reads; then one of two one-place fixes (the map lookup key, or the area from the innermost framework frame that has one). Then retake `memory-creations.png` and rewrite its alt text ("Views 3" chips since `ffcd08fa`).

Order reason: J/D1 is the only defect and the user saw it in real Chrome; the old-hook notice next, because it turns every future hook change into a visible "reload" instead of quiet breakage, and it is the only hook change (one `HOOK_MEASURE` A/B); K is cosmetic and the screenshot goes last so the Memory docs are touched once.

Not built: reinstalling or wrapping over an old hook; an automatic reload; a version check by manifest version; a retry loop or delay before the first Services read; a container read on every poll while the list is filled; framework detection by function name; a dev-server e2e server on a new fixed port (the measurement starts one on a spare port and stops it). Everything listed as not built in round 55 stays so.

Never: Copy as Markdown (deferred long-term), new manifest permissions, `chrome.debugger`, new dependencies, an own theme setting, anything that pushes, tags or publishes; pre-hook at or under 3840 bytes (round 56 adds no pre-hook bytes); never open a real IDE or editor; never start, stop, kill or reuse the user's servers on 4173, 4180, 4181, 5173, 4190 and 4191; never edit, stage, revert or commit `e2e/fixtures/aurelia-app/package.json`; no git worktrees.

QA at the end: full suite once; Aurelia 1 specs three times (`aurelia1-devtools`, `aurelia1-hook`, `force-branches-devtools`, `services-edit-devtools`, `editing-gaps-devtools`) plus the touched `services`, `services-first-visit-devtools` (`SERVICES_LOOP` 50 on v2, 20 on v1), `stale-hook-devtools` and `memory-creations-devtools` on both fixtures; the new unit tests; `HOOK_MEASURE` A/B against `e8fb83b0` (the hook changes by one constant: tree read, `listContainers`, a creation recording); `build/hook.js` and pre-hook sizes recorded; `openspec validate --all --strict`. Soak not needed (no new subscription; the empty-list poll stops once filled). Docs screenshots: only `memory-creations.png`.

PLANNED: services-first-visit-tree, stale-hook-notice, dev-deps-framework-area
