# Deferred features: triage

Owner: Project Owner. Status: decided, input for the Analyst (one OpenSpec change per batch item) and the roadmap section "Next: deferred batch".
Sources: every deferred, adopt-later or rejected-for-now item in `roadmap.md` ("Rejected or deferred", "Next: inspired by Angular DevTools", "Next: message bus listeners"), `backlog.md`, `angular-devtools-analysis.md` §2-3, `message-bus-analysis.md` §2-4, and the "Known limitations" and "Aurelia 1 limitations" sections of `docs/user-guide.md`.

Scale. Value: what a user debugging an Aurelia app gains (high / med / low). Effort: S (a day or two, one change), M (a few days, fixture work included), L (a week or more). Risk: what can go wrong for users or the codebase. Decision: **adopt-next** (in the next build batch), **later** (kept, with the trigger that promotes it), **drop** (removed from the backlog; reopen only with a new user request).

Manual "check in real Chrome" items in `backlog.md` are QA work, not features. They are listed once in §3 and not triaged one by one.

Update 2026-12-04: the user promoted six "later" items into roadmap "Next: round 6" (tree virtualisation, `profiler-tab`, the SVG reactivity graph, Plugin API v2 with i18n/validation/dialog sections, open-in-editor, `iframe-apps`). Their designs are in `openspec/changes/<id>/` and `architecture.md` §12; the rows below keep the original triage.

## 1. Decision table

### Roadmap: "Rejected or deferred"

| Item | Value | Effort | Risk | Depends on | Decision | Reason |
|---|---|---|---|---|---|---|
| Open component in external editor - done in round 6 | med | M-L | needs source maps; editor URL schemes differ | `source-navigation` phase 1 | later | Reopened as phase 2 of `source-navigation` (roadmap "Next: source navigation"); no longer rejected, but only after source maps are verified end to end. |
| Render/performance profiler (flame chart) | med | L | big UI, perf overhead | - | drop | `performance-track` puts the flame chart in Chrome's own Performance panel. What is left is `profiler-tab` below. |
| Binding-update tracing | - | - | - | - | drop (done) | Shipped as `update-highlighting` (counts and flashes, no values). |
| i18n / validation / dialog inspector tabs | low-med | M each | small audience, plugin APIs change | Plugin API v2 | done | Shipped in round 6 as built-in plugins (`plugin-api-v2`). |
| Plugin API v2 (timeline layers, custom sections) | med (plugin authors) | L | public API to keep stable | none | done, in part | Custom panels and sections shipped in round 6 (`plugin-api-v2`, marked experimental); the old `aurelia-devtools-panel-data` events now show. Timeline layers stay later. |
| Store tab for store-v1 / `aurelia-store` | low-med | M | v1 sources unverified | Aurelia 1 fixture | later | Same gate as every Aurelia 1 item: a v1 fixture app first. |
| Aurelia 1 parity for Router/Store/Timeline/Messaging | med | L | v1 internals unverified, no fixture | Aurelia 1 fixture | later | Valuable for legacy apps, but untestable today. The prerequisite is an `e2e/fixtures/aurelia1-app`, which needs v1 packages in the fixture (fixture-only devDependencies, team lead's call). |
| `router-direct` in the Router tab | low | M | less structured config | - | drop | Declining use; the tab already says "Not supported in this version". |
| Tree virtualisation (>500 rows) - done in round 6 | med (large apps) | M | roving tabindex and in-place filter must survive row recycling | a large fixture variant to measure | later | No user has reported a slow tree. Promote on the first report or when a 1000-component fixture shows a render above 100 ms. |
| Firefox / Edge ports, CI | - | - | - | - | drop (out of scope) | Not user-facing DevTools features; unchanged decision. |

### Angular DevTools: adopt-later

| Item | Value | Effort | Risk | Depends on | Decision | Reason |
|---|---|---|---|---|---|---|
| A6 `profiler-tab` (in-panel frames, flame graph, bar chart) - done in round 6 | med | L | hand-rolled SVG charts, overhead | `performance-track`, `update-highlighting` (both shipped) | later | Chrome's Performance panel already shows the Aurelia track. Build only if users ask for an in-panel view. |
| A8 `services-resolution-path` | med | S-M | must never call `container.get` | - | later | Useful for DI puzzles, but nobody has asked; pull in when the Services tab is next touched. |
| A9 `tree-search-cycling` | med | S | low; the Router tab already cycles | - | **adopt-next** | Small, and makes the Components search consistent with Find route. |
| A10 `hide-synthetic-rows` | med | S-M | reparenting children breaks `aria-level` and selection if done wrong | - | later | Helps deep `if`/`repeat` trees; pair with tree virtualisation, which reworks the same row model. |
| A11 `inspector-property-filter` | med-high | S | low | - | **adopt-next** | Large view-models are hard to scan; a filter is cheap and works in both surfaces. |
| A12 `definition-metadata` | low-med | S | low | - | later | Nice to have; pull in when the inspector header is next touched. |
| A13 `about-menu` (extension version, links) | low | S | low | - | later | Pull in with the logo/branding work the user asked for; not a batch item on its own. |
| A14 `iframe-apps` | med | M | `frameURL` evals, cross-origin frames, every tab must pass the frame | - | done (round 6) | Real but rare (micro-frontends in iframes). Built in `openspec/changes/iframe-apps`; leftovers in backlog #31. |
| `reactivity-graph` step 2: SVG dependency graph | med | L | layout code without a library | - | done (round 6) | The list view answers the question; the graph is presentation. |

### Message bus

| Item | Value | Effort | Risk | Depends on | Decision | Reason |
|---|---|---|---|---|---|---|
| Publish a test message with a JSON payload | med-high | S | runs app handlers with user data; user-initiated, like Dispatch | - | **adopt-next** | Lets developers fire a channel or message without clicking through the app. |
| `@aurelia/state` subscriber count (M8) | low | S-M | structural scan of a mangled `_subs` Set | - | drop | Fragile in production builds for a single number. |
| Aurelia 1 `EventAggregator` / `BindingSignaler` (M10) | med | M | v1 shape unverified | Aurelia 1 fixture | later | Same gate as the other Aurelia 1 items. |
| Child-container event aggregators | low-med | M | per-container walk of every component | - | later | Rare pattern; the gap is labelled "Root container only". Promote on a user report. |
| Naming router subscribers (`au:router:*`) | low | - | - | - | drop | They are the router's wrapper closures; nothing names them. The count stays. |
| Minified message type names | med | - | - | `source-navigation` | drop as its own item | Solved by shipping source maps (names still minify, but Open in Sources lands on the original class). |

### Backlog follow-ups

| Item (feature) | Value | Effort | Risk | Depends on | Decision | Reason |
|---|---|---|---|---|---|---|
| `globalThis.Aurelia.ListenerBinding` lookup (early hook) | low (correctness) | S | low | - | **adopt-next** (maintenance) | Dead path from upstream; remove with the other chores. |
| E2E for unit-only paths: v1, `au-stopped`, Redux shim, buffer cap | med (confidence) | M | fixture variants | Aurelia 1 fixture (part) | split | The v1 part is **adopt-next** with the Aurelia 1 fixture (§5). The non-v1 variants (stop, Redux) stay later and can ride on any change that touches them. |
| E2E tooling under bun (`webServer` uses npm) | low | S | low | - | **adopt-next** (maintenance) | Chore; fold into the maintenance sweep. |
| Lint `e2e/` | low-med | S | may surface warnings to fix | - | **adopt-next** (maintenance) | Specs are code too; the lint gate should cover them. |
| Tree row follows the picker pointer | low-med | S-M | a new page-to-panel hover push | - | later | Picking works; this is polish. |
| `[hl]` into a toolbar overflow | low | S | needs an overflow component | toolbar overflow | drop | No overflow component exists and the toolbar fits at the tested widths. |
| Open in Sources disabled up front without `getComponentType` | low | S | - | - | drop | Every real v2 hook exposes it; the click path already reports the error. |
| E2E for custom attribute and template-controller rects | low-med | S | fixture ripples into tree specs | - | later | Unit-tested; add when the fixture next gains a custom attribute. |
| Sidebar search misses containerless and shadow-DOM components | med-high | S-M | sidebar search UX must not regress at 200px | - | **adopt-next** | A user-visible gap: the pane cannot find components the panel shows. |
| Performance track misses the first activation of "Reload and record" | low-med | M | the prehook would patch the framework before it loads | - | later | Documented limit; patching at `document_start` is invasive. Team lead's call. |
| Settings row order after `update-highlighting` | - | - | - | - | drop (done) | `update-highlighting` has shipped; verify once in the QA pass. |
| No Aurelia 1 e2e fixture (perf track, overlay, others) | med | M | fixture dependencies | - | **adopt-next** | Promoted: the user approved Aurelia 1 packages in the fixture's own `package.json` only. See §5. |
| Services container popover below 400px | low | S | - | - | drop | The list is usable at 380px without it. |
| Services tree counts with a text filter | low | M | one registration pull per container | - | later | Keep the `shortcut:`; promote if large apps complain. |
| Store: remember the selected store | low | S | - | - | drop | Most apps have one store; the default-store fallback covers it. |
| Router: lazy "not loaded" e2e | low | S | blocked by router behaviour | `@aurelia/router` deferring lazy factories | later | Blocked upstream; unit tests cover the rendering. |
| Router: real nested route in the fixture | low-med | S-M | fixture ripples into tree and hook specs | - | later | Do it with the next fixture change that touches routes. |
| Router: CDP probe for the opened file and line | med | S-M | reads DevTools frontend internals over CDP | fixture source maps | **adopt-next** (inside `source-navigation` phase 1) | The same probe proves the source-map fix for Messaging and Router. |
| Watch/Break only on properties with an observer | low | - | creating an observer rewrites the app's object | - | drop | Deliberate design (property-watch-and-break design Non-Goals, Q3); the extension must not change app objects. |
| Watch nested paths, computed getters, conditional breaks, a global watch list | med | M | - | - | later | Named in the Watch scope cut; promote on demand. |
| Map and Set changes not pushed live | low-med | M | collection observers on app data | - | later | Polling-free inspection covers it after a refresh. |
| Messaging: Ctrl+[ / Ctrl+] collides with DevTools | high | S | - | - | in progress | Being fixed now from the user's feedback; not part of this batch. |
| Messaging: PO review of recorded defaults | - | - | - | - | decided | Confirmed: framework group shown (collapsed), growth badge `+N` kept, "Root container only" title kept. |
| Loose `expandedValue` typing; stale `devtools-background.html` manifest entry | low | S | low | - | **adopt-next** (maintenance) | Chores; fold into the maintenance sweep. |

## 2. Proposed next build batch

In build order. Each item is one OpenSpec change. None adds a dependency.

1. **`source-navigation`** (S-M). Phase 1 of the roadmap item "Next: source navigation". Ship `build.sourcemap: true` in the fixture (the team is doing this in parallel), add a CDP probe to `e2e/helpers/devtools-cdp.ts` that reads the file URL and line the Sources panel opened, and assert that Open in Sources on the Messaging `counter:changed` page subscriber, on the Router `UserDetail` component and on a Components inspector class lands on the original `.ts` file, not the bundle. Document in the user guide ("Open in Sources shows compiled code") how to enable source maps (Vite `build.sourcemap`, DevTools "JavaScript source maps" setting) and Automatic Workspace Folders for editing on disk. No new UI; the only product change is a short hint under the Open in Sources actions linking to that guide section.
2. **`sidebar-search-controller-tree`** (S-M). Move the Elements-pane "Find component" search from the `getComponentTree()` DOM scan to the controller tree (`getComponentTreeV2`) the panel uses, so containerless (`plain-note`) and shadow-DOM (`shadow-child`) components are found, highlighted and selectable. The combobox UX, keyboard and 200px layout stay as they are; Aurelia 1 keeps the DOM scan. Remove the matching line from the user guide's Known limitations.
3. **`tree-search-cycling`** (S). In the Components tree search, Enter and Shift+Enter move to the next and previous match and wrap, with an "n of m" counter, reusing the Router tab's Find route behaviour and its unit-tested helpers. The in-place filter (ancestors kept, non-matches hidden) is unchanged.
4. **`inspector-property-filter`** (S). A filter box at the top of the inspector, in both surfaces, that narrows rows by property name across Bindables, Properties, Computed and the other property sections, keeps section headers with a match count and hides empty sections. Ctrl/Cmd+F inside the inspector focuses it when the tree search does not own the shortcut; Escape clears it. It filters names only, not values, and does not expand collapsed objects.
5. **`message-bus-publish`** (S). In the Messaging tab, a "Publish" action on a channel row opens a small JSON editor (empty object by default) and calls `ea.publish(channel, payload)` in the page; invalid JSON is shown inline and nothing is sent. Message-type rows are out of scope (constructing an app class with arguments is not safe to guess). The snapshot refreshes after publishing so the user sees the effect; a confirmation is not needed, as with Dispatch, but the action is never triggered by a single key.
6. **`maintenance-sweep`** (S). Chores with no user-facing change: drop the `globalThis.Aurelia.ListenerBinding` lookup from `src/hook/install.ts`, remove the stale `devtools-background.html` web-accessible resource, narrow `Property.expandedValue` to `{ properties: Property[] }`, extend `bun run lint` to `e2e/` and fix what it reports, and switch the Playwright `webServer` and e2e docs to bun. Each chore is one commit; the lint gate stays at zero warnings.

Not in the batch, but due before the next release: one QA pass through every "Manual check in real Chrome" entry in `backlog.md`, recording outcomes in the matching `docs/team/ux/*.md`. Item 1's CDP probe automates the "Open in Sources shows the right line" checks for Router and Messaging.

## 3. Dropped

Render profiler as its own item (covered by `performance-track`), binding-update tracing (shipped), `router-direct` support, `@aurelia/state` subscriber count, naming router subscribers, minified type names as their own item, `[hl]` toolbar overflow, disabling Open in Sources up front without `getComponentType`, Services container popover below 400px, remembering the selected store, creating observers for Watch/Break, and the settings-row-order note (done). Firefox/Edge ports and CI stay out of scope.

## 4. Promotion triggers for "later"

- Aurelia 1 fixture app: promotes the Aurelia 1 parity items, store-v1, v1 Messaging and the v1 e2e gaps together.
- A user report of a slow or deep tree: tree virtualisation, then `hide-synthetic-rows`.
- A plugin author's request: Plugin API v2, then i18n / validation / dialog sections.
- A user asking for an in-panel profiler: `profiler-tab`.
- An app with iframe-hosted Aurelia apps or child-container event aggregators: `iframe-apps`, child-container EAs.
- `source-navigation` phase 1 verified: open-in-editor (phase 2).

## 5. Aurelia 1 fixture: Project Owner decisions

Decided 2026-12-03 with the Aurelia inspector. The user approved Aurelia 1 packages in the fixture only, never in the extension's `package.json`.

1. **Scope.** The change `aurelia1-fixture` adds `e2e/fixtures/aurelia1-app` and e2e coverage for what the extension already claims for Aurelia 1: the "Aurelia 1 limitations" table in `docs/user-guide.md`, the `enabled-v1` popup and the "Not supported" states. A bug the new specs find is fixed in the same change, test first. Parity features (Router, Store, Services and Messaging for v1, the store-v1 UI, M10 `EventAggregator`/`BindingSignaler`) stay **later**. The fixture removes their gate, and they are triaged again after the e2e pass.
2. **Dependencies.** One package: `aurelia-script` (1.5.x, no dependencies of its own), using `dist/aurelia_router.esm.js`, which holds the framework, templating resources, event aggregator, router and script loader in one file. No Vite and no build step: a small Bun static server serves the fixture on port 4175 as a third Playwright `webServer` entry. Components are plain ES modules with `static $resource` and an `.html` view next to them. The lockfile is normalised so that it holds no private registry URLs.
3. **Included:** custom elements with bindables, a custom attribute with a bindable, `repeat.for`, `if.bind`, a containerless element, an `EventAggregator` publisher and subscriber, and the router with two routes (it costs no extra package). **Excluded:** `aurelia-store` (adds packages and RxJS, and the Store tab's v1 notice does not need a store), shadow DOM (rare in v1 apps, and nothing in the guide depends on it) and a production build variant (there is no build).
4. **Copy stays as shipped.** Router, Services, Store and Messaging keep "Not supported in this version". The inspector keeps "Not available for Aurelia 1.". Timeline keeps its disabled chips and "Aurelia 1: only Navigation is recorded.". No copy unification in this change.
5. **Containerless.** The v1 tree comes from a DOM scan, so a containerless element has no host to find. If the e2e confirms it is missing from the tree, the user guide row changes from "not marked" to "not listed". No product fix.
6. **Console references must work from both surfaces.** The guide says `$au0` and Log to console work on v1. If the per-snapshot v1 ids (the `shortcut:` in `getComponentTreeV2`) break `$au0` after selecting in the panel tree, stamp stable v1 ids, test first.
7. **Popup.** `enabled-v1.html` points to the Aurelia panel as well as the Elements pane, matching what ships. A small copy change with its popup spec.
8. **Performance track.** v1 is covered by the same CDP measure read as v2: a route change on the fixture produces router entries only.
