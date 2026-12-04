# Competitive research: other frameworks' devtools

Owner: Project Owner. Status: decided 2026-12-04, input for roadmap "Next: deferred round 3".
Trigger: the user said "proceed with deferred, check dev tools of other frameworks for further ideas".
Method: three read-only research passes (Vue/Svelte/Solid, React/Preact, Angular/Ember/Redux/Lit/Qwik) against `docs/user-guide.md`, `roadmap.md`, `deferred-analysis.md` and `angular-devtools-analysis.md`. Ideas we already ship, rejected or parked were left out by the researchers. Nothing here needs a new extension dependency or the `chrome.debugger` permission.

## Sources

- Vue DevTools features: https://devtools.vuejs.org/getting-started/features ; Pinia devtools plugin (export/import, cited from memory): https://github.com/vuejs/pinia/blob/v2/packages/pinia/src/devtools/plugin.ts
- Solid DevTools: https://github.com/thetarnav/solid-devtools/blob/main/extension/CHANGELOG.md , `packages/logger`, `packages/debugger`
- Svelte: `vite-devtools-svelte` 0.3.0 README (third-party, early development), the official inspector https://github.com/sveltejs/vite-plugin-svelte/blob/main/docs/inspector.md
- React DevTools: changelog and `react-devtools-shared/src/devtools/views` (Settings, InspectedElement, OwnersStack); Profiler blog post 2018
- Preact Devtools changelog: https://github.com/preactjs/preact-devtools/blob/main/CHANGELOG.md
- Redux DevTools: inspector monitor, `extension/docs/API/Arguments.md` (`trace`, `persist`, `dispatch`, `actionsDenylist`, `test`)
- Ember Inspector guides: Deprecations, Promises, Object Inspector
- Angular DevTools 20.1 signals jump-to-definition; Lit Inspector / Lit Prism; Qwik DevTools (prototype)
- `chrome.devtools.inspectedWindow.reload({ injectedScript })`: https://developer.chrome.com/docs/extensions/reference/api/devtools/inspectedWindow#method-reload

## Ideas and decisions

Several researchers proposed the same idea; they are merged here. "G<n>" is a group of deferred round 3 in `roadmap.md`, "next #<n>" is the position in the "next round" list in `backlog.md`.

| Idea | Seen in | Aurelia mapping | Value | Effort | Decision |
|---|---|---|---|---|---|
| Store state diff per action | Redux inspector, React/Preact (via Redux) | Changed paths of the selected action against the previous kept state; change count on log rows | high | S-M | **G1** |
| Dispatch an action from the Store tab | Redux Dispatcher | `store.dispatch` with a JSON editor (v2) or a registered-action picker (`aurelia-store`) | high | S | **G1** |
| Export / import store state as JSON | Pinia | Export downloads the state; Import applies pasted JSON through the existing Jump to state path | med-high | S-M | **G1** (leaf editing: next #9) |
| Hide noisy action types | Redux `actionsDenylist` | Store filter field with the shared `.*` helper and "Hide matching" | med | S | **G1** |
| Errors view and per-component error badges | Svelte plugin, React inline errors, Ember Deprecations | Window `error`/`unhandledrejection`, failed lifecycle hooks, router navigation errors; Timeline "Errors" layer, tree `!N` badge, inspector Errors section | high | M | **G2** |
| Reload and record | React, Preact "Reload and profile" | `inspectedWindow.reload({ injectedScript })` with recording armed, so startup is recorded | high | M | **G3** |
| Route path tester | Vue Pages | Router recognizer without navigating; matched route, params, query, redirect | med-high | S | **G3** |
| Scroll to component | Vue | Inspector action `scrollIntoView({ block: 'nearest' })` on the host or first node | med | S | **G4** |
| Pending activations ("why is it stuck") | React Suspense tab, Ember Promises | Unsettled `activate` per controller from the lifecycle wrapper; `pending 2.3s` marker and filter | high | M | next #1 |
| Why did this update (recent binding updates) | React, Preact, Solid, Svelte | Ring buffer of the last updates per owner behind "Flash components on update": expression and target, no values | high | S-M | next #2 |
| Where an action or message came from | Redux `trace`, Ember | Opt-in stack capture in the dispatch tap and `publish` patch, "Dispatched from file:line" | high | S | next #3 |
| Watched property changes as a Timeline layer | Svelte State Timeline | Watch also emits a `STATE` row; never creates observers | med | S | next #4 |
| Hover a DOM-valued property to highlight it | Solid | Element-valued rows draw the overlay and offer Reveal in Elements | med | S | next #5 |
| Force `promise.bind` / `if` branches | React suspend/error toggles | Show pending / resolved / rejected on a `promise` row, toggle on `if` | med | S-M | next #6 |
| Open in Sources for getters, methods, `@watch` callbacks | Angular 20.1 | `inspect()` on the accessor or function | med | S | next #7 |
| Scope chain section | React Context section | Binding context, override context and parent scopes, and which wins for a name | med | S-M | next #8 |
| Deep editing (nested keys, add/remove) | React, Preact | Path writes through the parent object, array methods for arrays | med-high | M | next #9 |
| Select a component from the Console | Ember `EmberInspector.inspect` | `inspectAurelia(elementOrViewModel)` global; bare `$au` stays unused | med | S | next #10 |
| Navigation waterfall | Svelte Load Profiler | In-panel view of timings the taps already record per navigation | med | M | next #14 |
| Show inactive / cached controllers | Solid | Opt-in rows for `isActive === false` controllers kept by caches | med | S-M | next #15 |
| Statistics and leak snapshot | Preact Statistics | Counts per kind; snapshot and compare | med | M | next #16 |
| Keep the Store log across reloads | Redux `persist` | Earlier page's rows below a "page reload" divider | med | S-M | next #17 |
| Pin state paths / properties | Redux inspector, Lit Prism | Pinned path value per action; pinned property names sort first | med | S-M | next #18 |
| Overview page | Vue Overview, Svelte plugin | Versions, counts, detected plugins; merges with `about-menu` (G4 ships only the extension version) | med | S-M | next #19 |
| Resources view | Vue Assets, Svelte Asset Browser | Registered elements, attributes, converters, behaviours with instance counts | low-med | M | next #20 |
| Compiled template view | Svelte Code Inspector | Compiled template and instruction list per target | low-med | S | next #21 |
| Timeline duration threshold | React "Hide commits below" | `≥ N ms` view filter for Lifecycle and Navigation rows | low-med | S | next #22 |
| `/` focuses search | Solid | Focus Find/Filter when not typing; check de-DE (Shift+7) | low | S | next #23 |
| Command palette | Vue | Fuzzy list over tabs, settings, actions, jump targets | med | M | next #24, shortcut is an ASK USER |
| Declared in (owner view) | React owners, Preact "Rendered by" | Declaring template for projected/composed/routed content; needs a spike | med | M | next #25 |
| `@lifecycleHooks` classes per component | Lit reactive controllers | List hook classes without resolving anything | med-low | S | next #26 |
| Copy action as test | Redux `features.test` | Framework-neutral snippet: state before, action, expected state | med-low | S | next #27 |
| Saved component filters by name regex | React, Preact | Superset of `hide-synthetic-rows`; G4 ships the kind toggles only | med | S | next #28 |
| In-page locator by modifier key | Solid, Svelte inspector | Off by default; page key listener; Alt+P picker covers the job today | med | S-M | next #29 |

## Rejected

| Idea | Reason |
|---|---|
| Redux skip / reorder actions | Replays the store's handlers, which are mangled in production builds; too fragile. |
| Profiler flame graph, ranked chart, commit views as separate items | Folded into the existing `profiler-tab` item; no new reason to split it. |
| Hook-name parsing, Signals views | No Aurelia equivalent. |
| Ember Data / Info tabs | Aurelia has no built-in data layer; library versions are the Overview item. |
| Qwik explorers | Prototype; nothing beyond what we have or planned. |
| Constructed "docs" links per AUR code | R9 stands (links rot). The Errors view links only to a URL that Aurelia itself put in the error message. |

## Open points the research did not verify

- The exact Aurelia 1 recognizer call (`router.recognizer.recognize`) and the Aurelia 2 `RouteContext.recognize` signature: G3 starts with a short spike against `../aurelia-core` (or `tmp/aurelia/packages`) and the v1 fixture's `node_modules`.
- Whether DevTools takes Ctrl+Shift+E inside an extension panel (it is Performance "Reload and record"): G3 checks it over CDP and ships without a shortcut if it is taken.
- Pinia export/import was cited from memory; it only motivates G1 item 3.
