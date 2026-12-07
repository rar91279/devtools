# Close-out for round 22 (RC1)

Date 2026-12-07. Owner: Project Owner with the Architect and the Senior Engineer. User request (2026-12-07, corrected): "plann round 22 try to close all unfinisched for RC1". Earlier user rules: "let project owner decide about including or backlog"; Copy as Markdown is deferred long-term and never planned.

Every open item of `roadmap.md` (round 20, round 21, "Draft: round 22"), `backlog.md` (every candidate list, cross-cutting, feedback round 3, deferred round 3 with its "Left:" notes), `TODO.md`, the open review nits (`code-review-rounds-13-14.md`) and the three open OpenSpec changes gets exactly one decision, from the RC1 point of view:

- **R22-n**: an RC1 blocker, built in round 22 item n (bugs, half-finished work, wrong or stale copy and docs, unfinished OpenSpec changes, test reliability, release preparation).
- **Post-RC1**: a feature idea, valuable but not needed for RC1; listed one line each in `backlog.md` "Post-RC1". Not built in round 22.
- **Won't do**: closed, with the reason.
- **Waiting on X**: needs the user or an outside event; says whether RC1 can ship without it.

Rounds 20 and 21 are not built yet (round 20 is being built in this tree). Their items are not in the table; they are assumed built and QA-verified before round 22 starts (roadmap "Next: round 22", premises). Items found already done, or superseded by round 21, are listed after the table and not counted.

Source keys: `D3-n` deferred-round-3 #n; `R8-n`, `R11-n` … `R21-n` the "round-N candidates" lists; `X` cross-cutting; `F` feedback-round-3; `RD22-n` roadmap "Draft: round 22" item n; `N-n` review nit n; `S2` review should-fix 2; `QA19-n` round 19 QA known limit n; `E21` `explore-round-21.md`; `OS` open OpenSpec change; `QA21-n` round 21 QA open point n; `R22C-n` `backlog.md` "round-22 candidates" n; `AUD-Fn` / `AUD-In` finding n / idiomatic item n of `audit-perf-memory.md` (rows #124-#158 added 2026-12-07 when round 22 item 1 was filled). Value H/M/L; size S/M/L.

## Inventory

| # | Source (duplicates merged) | Title | Value | Size | Decision |
|---:|---|---|---|---|---|
| 1 | round 21 slot rule | Round 21 QA defects and Senior Engineer leftovers | H | S-M | R22-1 `round-21-leftovers` |
| 2 | X | Flaky v1 leak check (Check can report a freshly removed component; 7 of 350 runs) | H | S | R22-2 `leak-check-recheck` |
| 3 | N-1, R16-6, R21-4 | `selectComponent` returns a vestigial `boolean` | L | S | R22-3 `review-nits` |
| 4 | N-2, R16-6, R21-4 | `innermostTemplateController` on every `mousemove`, O(rows) | M | S | R22-3 `review-nits` |
| 5 | N-3, R16-6, R21-4 | `reasonsOf` recomputes `withRoot()` per leaked component | L | S | R22-3 `review-nits` |
| 6 | N-6, R16-6, R21-4 | Operator precedence in the IDE port reason | L | S | R22-3 `review-nits` |
| 7 | N-7, R16-6, R21-4 | Public mutable `jetbrainsPorts` test seam in product code | L | S | R22-3 `review-nits` |
| 8 | N-9, R16-6, R21-4 | `stick` duplicates `atTop` in the Timeline | L | S | R22-3 `review-nits` |
| 9 | R16-7 (c) | "Component was detached" shown for up to 5 s while a reload restore is still looking | M | S | R22-3 `review-nits` (with the restore notice) |
| 10 | QA19-3, R21-6 | v1 view bound but never attached keeps its Performance track start time | L | S | Won't do: rare (a cached v1 view), one span only, the next bind resets it; the comment in `timeline.ts` documents it |
| 11 | R8-4 (left) | An `au-slot` showing its fallback content counts as projected | M | S | Won't do: telling fallback from projection needs the private `_hasProjection` (mangled in production); the `shortcut:` note in `src/hook/slots.ts` says so |
| 12 | R8-14, R11-8, F #8/#14, E21 §4 | Messaging "Not supported in this version" notice (also says "supports Aurelia 2", wrong since round 13) | H | S | R22-4 `plain-notices` |
| 13 | R8-14 | Router tab "Not supported in this version" for `@aurelia/router-direct` | M | S | R22-4 `plain-notices` |
| 14 | R15-8 (first half), E21 §4 | Popup text "look for the Aurelia tab under the Elements tab side pane" (stale), v1/v2 wording differs | H | S | R22-4 `plain-notices` |
| 15 | R11-10 | "pending" wording outside promise branches (Timeline, Profiler) | L | S | R22-4 `plain-notices` |
| 16 | R16-7 (d) | e2e for Store budget and too-large states, reload-to-ancestor, retaining-path search, slow-interaction Open in Sources (unit-only today) | M | M | R22-5 `e2e-gaps` |
| 17 | R12-10, R14-7 | Isolated page memory e2e (COOP/COEP route) | L | S | R22-5 `e2e-gaps` |
| 18 | R14-11 | Ctrl+wheel zoom e2e inside real DevTools | L | S | R22-5 `e2e-gaps` |
| 19 | QA19-2 (first half), R21-6 | e2e hovering an Aurelia 1 template-controller row | L | S | R22-5 `e2e-gaps` |
| 20 | RC1 | Version string for RC1 (package 2.0.0, manifest 2.0.0); release script and workflow reject a pre-release tag | H | S | R22-6 `rc1-version` |
| 21 | RC1 | Store listing text and screenshots (none in the repo) | H | S | R22-7 `store-listing-and-privacy` |
| 22 | RC1, TODO "proper permissions model" | Permission justification; `activeTab` declared but no code uses it | H | S | R22-7 `store-listing-and-privacy` |
| 23 | RC1 | `PRIVACY_POLICY.md` names a `scripting` permission the manifest does not have, says nothing is persisted (settings are in `localStorage`) and omits the local IDE requests | H | S | R22-7 `store-listing-and-privacy` |
| 24 | RC1 | README: "WIP" block, "six tabs" (nine), feature list without Profiler, Memory, Plugins | H | S | R22-8 `readme-and-guide` |
| 25 | RC1 | User guide and Antora pages checked against rounds 20-22 (known limitations, every tab) | H | M | R22-8 `readme-and-guide` |
| 26 | TODO.md | Upstream to-do list, stale (Vitest, CI, virtual scrolling, profiling marked open) | M | S | R22-8 `readme-and-guide` (deleted; its open lines: CI exists, virtual scrolling and profiling shipped, Vitest won't do: `bun test` is the runner, coverage percent won't do: no metric is kept) |
| 27 | RC1 | No CHANGELOG or release notes | H | S | R22-9 `changelog` |
| 28 | OS `workspace-editor-root` 5.2 | Optional CDP check of the DevTools file system manager | L | S | Won't do: depends on DevTools internals; the 5.1 e2e already proves the file is served. Closed and archived in R22-10 |
| 29 | RC1 | Main specs valid, finished changes archived | H | S | R22-10 `openspec-closeout` |
| 30 | RC1, R21-5 result | Final full QA: unit, lint, build, dist-prod, Playwright, Aurelia 1 x3, screenshots, soak 10 min, package check | H | M | R22-11 `rc1-qa` |
| 31 | R16-8 | Store overhead benchmark on a 1 MiB state | M | S | R22-11 `rc1-qa` (measured once) |
| 32 | R11-9 | Walkthrough gaps: popup, Store and Messaging with traffic, Plugins `?plugins`, 200 px pane | M | S | R22-11 `rc1-qa` |
| 33 | R11-9 (screen reader) | Screen-reader pass | M | S | Waiting on the user (needs a person with a screen reader). RC1 can ship: yes; announcer paths are unit-tested |
| 34 | R18-10, S2, OS `save-page-and-ide-refusal` 2.1-2.2 | JetBrains refusal split | M | S | Waiting on the user's manual JetBrains check. RC1 can ship: yes; worst case a refused request says "could not find" without the setting hint |
| 35 | R8-1, OS `devtools-link-handler` 1.1 | VS Code link from the DevTools link handler | M | S | Waiting on the user's manual VS Code check. RC1 can ship: yes; the handler is opt-in in DevTools settings |
| 36 | F (F10) | Live theme switch with the panel open | L | S | Waiting on the user (manual, real DevTools). RC1 can ship: yes |
| 37 | R14-12 | Real Chrome 158 and real WebStorm checks | M | S | Waiting on the user. RC1 can ship: yes; the Chrome 158 fix is unit- and e2e-covered with a mock |
| 38 | R18-8 | Does DevTools zoom (Ctrl +/-) scale the panel | L | S | Waiting on the user (manual). RC1 can ship: yes |
| 39 | R13-3 | E2E on Chrome 158 without mocking `onNavigated` | M | S | Waiting on Playwright's Chrome for Testing reaching 158. RC1 can ship: yes |
| 40 | R16-10 | Store recheck on an npm 2.1 build newer than rc.2 | M | S | Waiting on npm publishing that build. RC1 can ship: yes; rc.2 and latest pass |
| 41 | R18-1 | "Could not read" instead of "not found" on unknown Aurelia versions | M | S-M | Waiting on #40 (the cause must be seen first). RC1 can ship: yes |
| 42 | R12-7, R14-6 | Attribution across `await` | M | M | Waiting on `AsyncContext` shipping in Chrome. RC1 can ship: yes |
| 43 | RD22-1, R13-4 (slice B) | Data flow Goes to into `repeat`, `with`, `if` views | M | M | Post-RC1 (the guide states the limit) |
| 44 | RD22-2, D3-20 | Resources view, slice A (new tab) | L-M | S-M | Post-RC1 |
| 45 | RD22-3 | Resources view, slice B (Used in) | L-M | S | Post-RC1 |
| 46 | round 21 ASK USER | Remove the Services "Resources" chip | L | S | Post-RC1 (only with #44; question withdrawn) |
| 47 | RD22-4, R21-2 (replaces R16-5) | v1 Timeline branch into `v1-timeline.ts` | L | S-M | Post-RC1 (refactor; no code move right before a release candidate) |
| 48 | RD22-5 | Open draft slot (Map/Set editing, guard helper or nits) | - | - | Resolved: nits are #3-#8, Map/Set #49, guard helper #51 |
| 49 | R21-7, D3-9 (rest) | Map and Set entry editing (slice B) | M | M | Post-RC1 |
| 50 | R21-8 | Setters in Computed (slice C) | L-M | S-M | Post-RC1 |
| 51 | R21-3, R16-2 (rest) | One guard helper for page-facing patches | L | S-M | Won't do: every wrap has a rethrow test and the review checks the rule; one wrap is in the pre-hook bundle, where a helper costs bytes |
| 52 | R21-9 | Nested Services State editing | L | S-M | Won't do: the inspector is the editing place; Services State stays top-level (one place per action) |
| 53 | R21-10 | Overview in the empty inspector | L | S | Won't do: same reason as #19 (closed in round 21): every fact has one place |
| 54 | round 21 "Left out" | Aurelia 2 Check match descent into child route contexts | L | S-M | Post-RC1 |
| 55 | D3-4 | Watched changes in the Timeline | M | S | Post-RC1 |
| 56 | D3-5 | Hover an element-valued property, Reveal in Elements on the row | M | S | Post-RC1 |
| 57 | D3-6, R15-10 | Force template-controller branches (`promise`, `if`, `switch`) | M | S-M | Post-RC1 |
| 58 | D3-7 | Open in Sources for getters, methods and `@watch` callbacks | M | S | Post-RC1 |
| 59 | D3-11 | Watch nested paths and getters | M | M | Post-RC1 |
| 60 | D3-12 | Which container answers a key and why | M | S-M | Post-RC1 |
| 61 | D3-13, R15-14 | Live Map and Set updates; re-read expanded Map/Set rows on the poll | M | M | Post-RC1 (the guide and README state the limit) |
| 62 | D3-14 | Navigation waterfall | M | M | Won't do: the Profiler's "Navigation to <path>" activities show the hooks and requests of a navigation as a waterfall (round 11) |
| 63 | D3-15 | Show inactive controllers (cached `if`, `au-compose`, router reuse) | M | S-M | Post-RC1 |
| 64 | D3-16 | Statistics and leak snapshot compare | M | M | Won't do: the Memory tab has counts per kind, Take snapshot and Change (round 11) |
| 65 | D3-17, R15-13 | Keep the Store log across reloads | M | M | Post-RC1 |
| 66 | D3-18 | Pin a Store path or property names | M | S-M | Post-RC1 |
| 67 | D3-21 | Compiled template view | L-M | S | Won't do: the inspector's Template section shows bindings, instructions and template controllers |
| 68 | D3-22 | Timeline duration threshold | L-M | S | Post-RC1 |
| 69 | D3-23 | `/` focuses Find or Filter | L | S | Post-RC1 |
| 70 | D3-24 | Command palette | M | M | Won't do: no free key (Ctrl/Cmd+K and Ctrl+Shift+P are taken); tab shortcuts and the `?` shortcut page cover navigation |
| 71 | D3-25 | Declared in (owner view) for projected, composed and routed content | M | M | Post-RC1 |
| 72 | D3-26 | `@lifecycleHooks` classes per component | M-L | S | Post-RC1 |
| 73 | D3-27 | Copy action as test from a Store row | M-L | S | Post-RC1 |
| 74 | D3-28 | Name-regex rules for the tree | M | S | Post-RC1 |
| 75 | D3-29 | In-page locator on a held modifier key | M | S-M | Won't do: the picker (Alt+P) does it; a page-wide key listener costs every page |
| 76 | D3-30 (left) | Re-measure rows on font change; virtualise Timeline, Store log, Messaging log | L | M | Post-RC1 (the logs are capped) |
| 77 | D3-31 (left) | iframe gaps: changed URL, two same-URL frames, `about:blank`/`srcdoc`, Open in panel across frames, merged tree | L | M | Post-RC1 (the guide states them) |
| 78 | D3-32 | Child-container event aggregators | L-M | M | Post-RC1 |
| 79 | D3-33 (left) | `SourceMap:` header, index maps, inline scripts for Open in editor | L | S-M | Post-RC1 |
| 80 | D3-33 (left), R8-9 | Open template (HTML view) | M | S-M | Post-RC1 |
| 81 | D3-34 (left) | Per-binding Profiler detail; recording dot on the tab label | L | S | Post-RC1 |
| 82 | D3-34 (left), R12-9, R14-2 | Drag-to-zoom and re-layout on panel resize in the Profiler | M | S-M | Post-RC1 |
| 83 | D3-34 (left) | Update time inside a component's own activate counted in own and update time | L | S | Post-RC1 (R22-8 states it in the guide's Profiler limits) |
| 84 | D3-35 (left) | Reactivity graph zoom and pan, graph across components, fewer crossings | L | M | Post-RC1 |
| 85 | D3-36 (left) | Plugin row hints, plugin Timeline layers, npm helper, editing plugin values, i18n missing keys, closing dialogs | L-M | M | Post-RC1 |
| 86 | D3-36 (left) | Hook-ready event instead of the panel's five retries for the plugin list | L | S | Won't do: the retries work and are invisible |
| 87 | D3-36 (left) | Refresh an expanded plugin section on property pushes | L | S | Post-RC1 |
| 88 | R8-4 (left) | v1 Route section needs `routeConfig`; v1 Show in Router falls back to the current route | L | S | Post-RC1 |
| 89 | R8-8 | Aurelia pane in Sources | M | M | Post-RC1 (user deferral 2026-12-05; spike first) |
| 90 | round 9 (left) | v1 Elements pane "Select parent" cannot find the parent | L | S | Won't do: v1 controllers keep no parent; the pane says so |
| 91 | R11-1 | Merge inspector sections | L | M | Won't do: Internals already groups them (round 10); a merge now is snapshot churn before a release |
| 92 | R11-4 | Hide Store and Router tabs on pages without them | L | S-M | Won't do: each empty state says what is missing and how to add it; tabs that come and go surprise |
| 93 | R11-5 | Remaining double-click meanings | L-M | S-M | Post-RC1 |
| 94 | R11-6 | Dependency rows link by name | L | S | Post-RC1 |
| 95 | R11-7 | Shorter Performance help sentence | L | S | Won't do: the current sentence is true on every Chrome version; a shorter one needs a check per version |
| 96 | R12-4, R14-3 | Request, hook and router-hook spans on the Performance track | M | M | Post-RC1 |
| 97 | R12-6, R14-4 | Fetch body time | M | S-M | Post-RC1 |
| 98 | R12-8 | Long Animation Frames inside an activity | M | M | Post-RC1 |
| 99 | R12-11, R14-8 | Leak check retainer hints | M | S | Won't do: shipped as "Retaining path" and "No reason help" (spec `leak-check`) |
| 100 | R12-12, R14-9 | Router hooks in the inspector's Lifecycle hooks list | L-M | S | Post-RC1 |
| 101 | R13-1 | JetBrains Toolbox (`jetbrains://`) preset | L-M | S-M | Post-RC1 |
| 102 | R13-5 | Data flow for Aurelia 1 dirty-checked getters | L | S | Won't do: dirty-checked getters record no dependencies; tracing them means running them |
| 103 | R13-6 | Plugins tab content gaps | L | S | Won't do: none recorded since the round 12 check and round 19 v1 panels; new ones arrive as QA findings |
| 104 | R14-16, round 19 "Candidates", QA19-1 | v1 app start in Reload and profile; app-start compile rows on v1 | L-M | S-M | Post-RC1 (the guide states it) |
| 105 | R14-17, round 19 "Candidates" | Names for v1 router hooks that run before their component exists | L | S | Post-RC1 |
| 106 | R14-18 | v1 leak reasons from router hooks | L | S | Post-RC1 |
| 107 | R15-7 | Update outline coloured by rate, "Most updated" sort | L-M | S | Post-RC1 |
| 108 | R15-8 (second half) | Popup "Inspecting: Aurelia 2, 3 frames" while DevTools is open | L | S | Won't do: the popup cannot see DevTools without new messaging; the panel header shows it |
| 109 | R15-9 | What an activating component waits for (request attribution) | M | M | Post-RC1 |
| 110 | R15-11 | Starred components and search qualifiers | M | S each | Post-RC1 |
| 111 | R15-12 | Hide secrets in values, Export and saved profiles | M | S | Post-RC1 |
| 112 | R15-15 | Selection restore after hot module reload | L | S | Won't do: no user asked; HMR keeps the DOM and reload restore exists |
| 113 | R15-16 | Pre-hook stand-down tuning | L | S | Won't do: no report of a late app losing time travel; any change costs pre-hook bytes |
| 114 | R15-17 | Edge check and "What the extension does" in Install | M | S | Post-RC1 |
| 115 | R16-7 (a) | Leak-check allocation near the page's memory limit | L | S | Won't do: only pages near their heap limit; 40 MB steps already |
| 116 | R16-7 (b) | The `gc` flag only says whether `queryObjects` ran | L | S | Won't do: internal flag, no wrong text shown |
| 117 | R18-2 | Find in the inspector's values | M | S | Post-RC1 |
| 118 | R18-3 | Console formatters for view-models | M | M | Post-RC1 |
| 119 | R18-5 | Lazy Store State children | L | S | Won't do: 70 ms at 50k items is under the 100 ms budget; the `shortcut:` note stays |
| 120 | R18-6 | Regex in Find in state | L | S | Won't do: no one asked; plain text matches keys and values |
| 121 | R18-7 | More built-in values (Temporal, typed arrays, WeakMap/WeakSet) | L-M | S | Post-RC1 |
| 122 | R19-2 | v1 container owners without app registrations | L | S | Won't do: matches the Services tab on purpose |
| 123 | QA19-4, R21-6 | v1 plugin shape tests could match a look-alike object | L | S | Won't do: theoretical; an extra panel at worst |
| 124 | QA21-1 | Senior Engineer review tasks unticked in the six round 21 changes and `round-20-leftovers` | L | S | R22-1 `round-21-leftovers` |
| 125 | QA21-2, R22C-4 (a) (b) | Aurelia 1 Scope chain: repeat frames read `repeat item n`; `{ nodeId }` starts at the component's view, not the repeat item | M | S each | Post-RC1: documented limit (`shortcut:` notes, user guide); no wrong value is shown |
| 126 | QA21-3 | `evaluateAstNode` misses Aurelia 1 literal nodes, so v1 `items[0]` has no value in Template | M | S | R22-1 `round-21-leftovers` |
| 127 | QA21-4 | A `null` row edited to `undefined` stores the text "undefined" (product decision: the word sets the value) | M | S | R22-1 `round-21-leftovers` |
| 128 | QA21-5 | Check match splits the path by counting segments; optional or star params in a parent route misplace it | M | S | R22-1 `round-21-leftovers` |
| 129 | QA21-6 | Dimmed Scope chain frames, the `$parent` divider and the `with` label have no e2e | M | S | R22-1 `round-21-leftovers` (e2e on `?scopes`, no fixture change) |
| 130 | QA21-7 | Soak 2x heap check compares against the first-minute reading, so it catches only large leaks | L | S | Post-RC1: sensitivity, not reliability; the leak fixes of #136, #141, #152 have their own tests |
| 131 | QA21-8 | Round 21 changes not archived | M | S | R22-10 `openspec-closeout` |
| 132 | R22C-1 | Definition "Has slots: No" next to an `au-slot` child | M | S | R22-1 `round-21-leftovers` (row "Native <slot>") |
| 133 | R22C-2 | Messaging Subscribers counts follow publishes only after Refresh | M | S | R22-1 `round-21-leftovers` |
| 134 | R22C-3 | Router tab test 15 timeout (watch) | L | S | Won't do: not reproduced in 93 runs after `6c36d8c`; the RC1 QA full run (R22-11) is the watch, and a failure keeps its trace |
| 135 | R22C-4 (c) | Elements binding-context item for a node in a repeat with no custom element between (Aurelia 2) | L | S | Post-RC1: Scope chain with `{ nodeId }` already finds the item |
| 136 | AUD-F1 | Hook `debugValueLookup` never cleared; keeps view-models, values and controllers alive | H | S-M | R22-1 `round-21-leftovers` |
| 137 | AUD-F2 | Message log and store log keep recording after DevTools closes | H | S | R22-1 `round-21-leftovers` |
| 138 | AUD-F3 | Stack parsed per subscriber per publish | M | S | R22-3 `review-nits` |
| 139 | AUD-F4 | Store records keep state twice in the hook and without a budget in the panel | M | M | Post-RC1: medium size; after #137 the hook copies only while DevTools is open |
| 140 | AUD-F5 | Full controller walk per event for a binding the v2 owner walk never finds | M | S | R22-3 `review-nits` |
| 141 | AUD-F6 | Instance registry grows by one entry per controller ever named | M | S | R22-1 `round-21-leftovers` |
| 142 | AUD-F7 | Up to three full tree walks per mutation burst while streaming | M | M | Post-RC1: medium size, only while DevTools is open |
| 143 | AUD-F8 | Legacy property watcher installed and removed on every selection; unbounded value clone | L | S | Post-RC1: changes the selection flow; only while DevTools is open |
| 144 | AUD-F9 | Whole-page fallbacks on a `getComponentByKey` miss | M | S | R22-3 `review-nits` |
| 145 | AUD-F10 | Component search evals a full tree per keystroke | M | S | Post-RC1: changes search timing and its e2e waits |
| 146 | AUD-F11 | Hidden panel tabs stay bound and reload or re-render | M | S-M | Post-RC1: touches every tab's lifecycle |
| 147 | AUD-F12 | List getters subscribe per element and re-run nested | M | M | Post-RC1: medium risk (`@computed` dependency lists) |
| 148 | AUD-F13 | Timeline list not virtualised | M | M | Post-RC1 (with #76) |
| 149 | AUD-F14 | Property list repeat not keyed | L | S | Post-RC1: a visible rendering change late in RC1 for a gain only on hot properties |
| 150 | AUD-F15 | Elements pane keeps polling while hidden | M | S | R22-3 `review-nits` |
| 151 | AUD-F16 | Hook batches go through `window.postMessage` and broadcast `runtime.sendMessage` | L | M | Post-RC1: routing change, medium risk |
| 152 | AUD-F17 | Track updates ring keeps strong binding references | M | S | R22-1 `round-21-leftovers` |
| 153 | AUD-F18 | Messages view evals every 500 ms when idle | L | S | Post-RC1: stops when hidden already |
| 154 | AUD-I1 | `DevtoolsShell` forwarding get/set pairs | L | S | R22-3 `review-nits` |
| 155 | AUD-I3 | Dead `SidebarDebugHost.getComponentTree` and hook `getSimplifiedComponentTree` | L | S | R22-3 `review-nits` (with #144) |
| 156 | AUD-I4 | Three "serialize value" helpers | L | S | Post-RC1 (with #143) |
| 157 | AUD-I5 | `messaging-tab` `subTabs` returns a new array per evaluation | L | S | Won't do: a three-item array, no measurable cost |
| 158 | AUD-I6 | Inspector `errorItems` copies and reverses on every change; errors grow while a component stays selected | L | S | Post-RC1 |

## Counts

| Decision | Items |
|---|---:|
| Round 22 (RC1 blockers, 11 items) | 47 (#1-#9, #12-#27, #29-#32; filled 2026-12-07: #124, #126-#129, #131-#133, #136-#138, #140, #141, #144, #150, #152, #154, #155) |
| Post-RC1 | 70 |
| Won't do | 30 |
| Waiting | 10 (#33-#42; RC1 can ship without each) |
| Resolved into others | 1 (#48) |
| Total | 158 |

No item is left as an undecided candidate. Post-RC1: #43-#47, #49, #50, #54-#61, #63, #65, #66, #68, #69, #71-#74, #76-#85, #87-#89, #93, #94, #96-#98, #100, #101, #104-#107, #109-#111, #114, #117, #118, #121, #125, #130, #135, #139, #142, #143, #145-#149, #151, #153, #156, #158. Won't do: #10, #11, #28, #51-#53, #62, #64, #67, #70, #75, #86, #90-#92, #95, #99, #102, #103, #108, #112, #113, #115, #116, #119, #120, #122, #123, #134, #157. The round 21 never-list (whole-object JSON replace, key rename, string-to-number switch, Store Add/Delete, scope value edits; `explore-round-21.md` §6) stays closed and is not recounted.

## Found done or superseded (not counted)

- R8-1 (rest): the panel's Open in editor already opens custom schemes through `chrome.tabs.update` on the inspected tab (`src/devtools/devtools.ts` `openExternal`), not `window.open`.
- R14-13 and R13-7 rest: v1 Performance track words; round 21 item 4 replaces the history marks with Router spans.
- R14-10 (v1 Templates rows): round 19 `aurelia1-profiler-rows`. R14-15 (v1 click activities): round 18 `aurelia1-events-layer`.
- R11-2, R11-3: round 15 `in-place-switches`. R19-1: round 19 `inspector-di-no-create`. R18-4, R21-1: round 21 `soak-check`.
- D3-19 Overview page: closed in round 21. Copy as Markdown: deferred long-term (user), never planned.
- R22C-4 (d): `template-snapshot.ts` no longer reads `_normalizedItems` (round 21 `data-flow-scopes`).
- Audit idiomatic item 2 (component-search double write): part of #145.
- Feedback round 3 "Owning component of a message subscription": closed earlier with its reason (no runtime link from a callback to a component).

## RC1 is ready when

All eleven round 22 items are built and reviewed, and the round 22 QA (item 11) passes on the RC1 build: zero failing unit, lint, Playwright, Aurelia 1 (three runs) and soak checks, every main spec valid `--strict`, every finished change archived, the docs, changelog, privacy policy and store listing match the build, and the waiting list holds only items marked "RC1 can ship: yes".
