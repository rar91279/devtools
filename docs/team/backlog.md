# Backlog

Closed out for RC1 on 2026-12-07 (roadmap "Next: round 22"). Every entry the
earlier lists held (cross-cutting, feedback round 3, deferred round 3 with its
"Left:" notes, round-7 to round-21 candidates, the round 22 draft, `TODO.md`,
the open review nits) has one decision in
`closeout-round-22.md` (in git history, removed by c8450f28): built in round 22 (`R22-n`),
Post-RC1, won't do with its reason, or waiting. The full earlier lists are in
git history (`724a858:docs/team/backlog.md`). Below are the inbox,
"Waiting", the rows of each round since 23, "Post-RC1" and "Deferred long-term".
A row is open until its state names what closed it. The open rows were last
checked against the code on 2026-12-29; the count stands at the end of "Round 102".

## round-22 candidates

Inbox for round 20 and round 21 QA findings that do not fit a leftovers slot
(the name stays because the round 20 and 21 plans write here). Round 22 item 1
`round-21-leftovers` takes them, or the Project Owner classifies each as an
RC1 blocker, Post-RC1, won't do or waiting in `closeout-round-22.md`.

Empty. Filled into round 22 item 1 `round-21-leftovers` on 2026-12-07: 1 ("Has slots" label) and 2 (live Subscribers counts) are built there; 3 (Router test 15) is won't do, the RC1 QA run is the watch (`closeout-round-22.md` #134); 4 (a)-(c) are Post-RC1 (#125, #135); 4 (d) is done.

## Waiting

Needs the user or an outside event. RC1 can ship without each one.

1. DONE 2026-12-15 (the end of this row). **JetBrains refusal split** (review S2, round-18 candidate 10). The user's manual check against WebStorm with "Allow unsigned requests" off and on (roadmap round 16 item 4, twelve results); then outcome A or B, the former tasks 2.1-2.2 of `save-page-and-ide-refusal` (archived in round 38 with group 1 only; the task text is in `openspec/changes/archive/2026-12-13-save-page-and-ide-refusal/tasks.md`): 2.1 record the results; 2.2 Outcome A: the observed statuses in the GIVEN lines of `openspec/specs/component-source-navigation` and the e2e stub comment; Outcome B: unit first (`/api/about` 200, file 403 gives the refusal text, file 404 the could-not-find text), then `openEditorUrl`, the e2e stub statuses, the spec and the guide "Open in editor". RC1 can ship: yes, a refused request may say "could not find" without the setting hint. Deferred by the user on 2026-12-07: the first try in WebStorm 2026.3.0.1 (built-in server on 63342, "Allow unsigned requests" under Tools > Web Browsers and Preview; RustRover and IDEA also running on 63343/63344) did not open the file. The user suspects it is because WebStorm has this project itself open; not diagnosed, no results recorded. Round 38 (2026-12-13, no IDE setting changed): WebStorm 2026.3.0.1 on 127.0.0.1:63342 answered `GET /api/about` 200 and `GET /api/file` for a path in no project 404; its `other.xml` (read only) has `allowUnsignedRequests="true"`, so these are the setting-on results. Outcome A or B needs `/api/about` with the setting off: the user's own step. #101 stays blocked on it. Round 45 `jetbrains-open-fix`: the cause of the user's failure is known (WebStorm 2026.3 ships no `/api/file`; it moved to the "IDE Remote Control" plugin), so the code no longer depends on outcome A or B: a 404/403 with a working `/api/about` falls back to the `jetbrains://` link for files inside the project root. The setting-off check stays the user's step, now a round 45 checklist item. Round 45 build (`jetbrains-open-fix`): built; about 2xx + file 403/404 gives the `jetbrains://<tool>/navigate/reference` link through the inspected tab (unit and e2e with stubs on both fixtures). Outcome A or B no longer matters to the code; the setting-off message is unchanged and checked by the user (checklist (c)). Done 2026-12-15: the user confirmed Open in editor works in WebStorm ("open in webstorm works"; it opened directly, with no Chrome prompt). WebStorm 2026.3 there has no "IDE Remote Control" plugin, so the file went through the `jetbrains://` fallback; Chrome showed no prompt, most likely because "always allow" was chosen earlier for that site. Closed.
2. **VS Code link from the DevTools link handler** (round-8 candidate 1). DONE 2026-12-07: the user confirmed the dialog appears and VS Code opens the file. The user's check in headed Chrome that a VS Code or Zed link from the handler shows Chrome's "Open …?" dialog and launches the editor (`openspec/changes/devtools-link-handler` task 1.1). RC1 can ship: yes, the handler is opt-in. The change is archived (round 22 `openspec-closeout`).
3. **Live theme switch** (feedback round 3, F10). DONE 2026-12-07: the user confirmed panel and Elements pane switch live. OS dark, DevTools forced Light with the panel open: panel and Elements pane turn light without reopening. Needs a person in real DevTools. RC1 can ship: yes.
4. DONE: Chrome 158 on 2026-12-07, WebStorm with item 1 on 2026-12-15; what waits for Playwright is item 7. **Real Chrome 158 and real WebStorm checks** (round-14 candidate 12). Chrome 158 half DONE 2026-12-07: in the user's Chrome 158.0.8127.108 router navigations show once in the Timeline and Messaging keeps its log. The WebStorm half is the deferred JetBrains check (item 1). Playwright 1.62.1 still bundles Chromium 156.0.8078.4, so item 7 keeps waiting. Manual, by the user. RC1 can ship: yes.
5. **DevTools zoom** (round-18 candidate 8). DONE 2026-12-07: the user confirmed Ctrl + / Ctrl − scale the panel. Does Ctrl + / Ctrl − in DevTools scale the panel; if not, say so in the guide. Manual. RC1 can ship: yes.
6. **Screen-reader pass** (round-11 candidate 9, last part). Deferred by the user on 2026-12-07: no screen reader is available for testing on the team (Narrator or NVDA would be needed); RC1 ships with the automated accessibility checks only (aria names and roles in unit and e2e tests). Needs a person with a screen reader. RC1 can ship: yes. Round 45: not picked as code; a manual checklist item for the user (Narrator is built into Windows), since the round 45 button change touches every toolbar.
7. **E2E on Chrome 158** (round-13 candidate 3). When Playwright's Chrome for Testing reaches 158: follow router navigations without mocking `onNavigated`, assert no duplicates and no Messaging reset. RC1 can ship: yes. Checked 2026-12-29: Playwright 1.62.1 brings Chrome for Testing 151, so it still waits.
8. **Store recheck on a newer 2.1 build** (round-16 candidate 10). Rerun the compat run when npm publishes a 2.1 build newer than 2.0.0-rc.2. RC1 can ship: yes. Checked 2026-12-29: npm has 2.0.0-rc.2 as `latest` and 2.1.0-dev.202509101123 as `dev`, which is older, so it still waits.
9. **"Could not read" instead of "not found"** (round-18 candidate 1, critique P7). Waits for 8, which shows the cause. RC1 can ship: yes.
10. **Attribution across `await`** (round-12 candidate 7). Adopt `AsyncContext` when Chrome ships it. RC1 can ship: yes. Round 57: the same wait now also blocks carrying an update's cause across a timer, `fetch` or `await` (round 57 item 1 `update-causes`).
11. **Chrome Web Store / Edge Add-ons listing** (parity research 2026-12-17, gap 2). Partial: `.github/workflows/chrome-store-deploy.yml`, `release.yml`, `setup-chrome-credentials.yml` and `docs/store/` exist; there is no Edge workflow. Publishing is ruled out by the user's "local only" rule, so nothing is built until the user decides to publish. RC1 can ship: yes.

## Round 23

Picked from "Post-RC1" on 2026-12-08 (roadmap "Next: round 23"); each row
names its item. The RC1 QA report added nothing here (roadmap round 23 item 0).

- #43 Data flow Goes to into `repeat`, `with` and `if` views (round 22 draft item 1). Round 23 `data-flow-into-views`.
- #76 Re-measure rows on font change; virtualise the Timeline, Store log and Messaging log (Timeline part and font re-measure). Round 23 `timeline-virtual-list`.
- #130 Soak heap check against the lowest reading instead of the first minute. Round 23 `store-state-budget`.
- #139 Audit F4: store records keep state once in the hook; panel drops old states and fetches on select. Round 23 `store-state-budget`.
- #142 Audit F7: one ids-only walk per mutation burst; patches skip visited controllers. Round 23 `tree-change-cost`.
- #143 Audit F8: watchComponent first, legacy watcher only as fallback; bounded value copies (with #156). Round 23 `selection-and-search-evals`.
- #145 Audit F10: debounced component search; Aurelia 1 search from the v1 tree. Round 23 `selection-and-search-evals`.
- #146 Audit F11: hidden tabs pause tree reloads, the pending ticker and Timeline rendering. Round 23 `tree-change-cost`.
- #147 Audit F12: `@computed` list getters in Messaging, Timeline and Store. Round 23 `list-render-cost`.
- #148 Audit F13: virtualised Timeline list (with #76). Round 23 `timeline-virtual-list`.
- #149 Audit F14: keyed property list rows. Round 23 `list-render-cost`.
- #153 Audit F18: Messages view pulls only after a message-logged event. Round 23 `messages-pull-on-event`.
- #156 One value serializer (`sanitizeForTransport`) for watchers, snapshots and evaluation. Round 23 `selection-and-search-evals`.
- #158 Cap the inspector's error list and stop copying it per change. Round 23 `list-render-cost`.

## Round 24

Picked from "Post-RC1" on 2026-12-08 (roadmap "Next: round 24"); each row names its item. The round 23 QA defects 1-4 are round 24 item 0 `round-23-leftovers` (they had no backlog rows); defect 5 is a Post-RC1 row below.

- #44 Resources view, slice A: a tab of registered elements, attributes, converters and behaviours (`explore-round-21.md` §5). Round 24 `resources-view`.
- #45 Resources view, slice B: "Used in" per resource. Round 24 `resources-used-in`.
- #46 Remove the Services "Resources" chip, only with #44. Round 24 `resources-view`.
- #55 Watched changes as Timeline rows. Round 24 `watched-changes-timeline`.
- #56 Hover an element-valued property to draw the overlay; Reveal in Elements on the row. Round 24 `element-value-reveal`.
- #111 Hide secrets in values, Export and saved profiles. Round 24 `hide-secrets-in-exports`.

## Round 25

Picked from "Post-RC1" on 2026-12-08 (roadmap "Next: round 25"); each row names its item. Aurelia 1 rows first (user, 2026-12-08: "preffer Aurelia 1 if some items still open"). No round 24 QA defect needed a leftovers item (roadmap round 25 "Item 0"). All rows done 2026-12-08: built, QA-passed (roadmap round 25 status line) and archived (`c8ff569` to `9eda30b`).

- #47 v1 Timeline branch into `src/hook/v1-timeline.ts` (refactor), with the Aurelia 1 navigation Trigger it carries. Round 25 `v1-timeline-module`. Done.
- #88 Aurelia 1 Route section without `routeConfig`; v1 Show in Router to the component's route. Round 25 `v1-route-of-component`. Done.
- #100 Router hooks in the inspector's Lifecycle hooks list. Round 25 `inspector-router-hooks`. Done.
- #104 Aurelia 1 app start in Reload and profile, with app-start compile rows. Round 25 `v1-app-start-profile`. Done.
- #105 Names for Aurelia 1 router hooks that run before their component exists. Round 25 `v1-router-hook-owners`. Done.
- #106 Aurelia 1 leak reasons from router hooks. Round 25 `v1-router-hook-owners`. Done.
- #117 Find in the inspector's values. Round 25 `inspector-value-filter`. Done.
- #125 Aurelia 1 Scope chain: `repeat.for` text on repeat frames and `{ nodeId }` starting at the repeat item view. Round 25 `v1-scope-chain-repeat`. Done.

## Round 26

Picked from "Post-RC1" on 2026-12-08 (roadmap "Next: round 26"); each row names its item. Item 0 `round-25-leftovers` (the Aurelia 1 missing-row flake of the round 25 QA) and item 1 `v1-parity-gaps` (Aurelia 1 gaps a version-gate sweep found, never listed in the guide) have no backlog rows.

- #49 Map and Set entry editing (deeper editing slice B). Round 26 `map-set-editing`. Done.
- #58 Open in Sources for getters, methods and `@watch` callbacks. Round 26 `member-sources`. Done.
- #59 Watch nested paths and getters. Round 26 `watch-nested-paths`. Done.
- #61 Live Map and Set updates; re-read expanded Map and Set rows on the poll. Round 26 `live-map-set`. Done.
- #76 rest: virtualise the Store log and the Messaging log (the Store log follows the Timeline buffer up to 5000 rows, not 500). Round 26 `virtual-store-messaging-logs`. Done.

## Round 27

Picked from "Post-RC1" on 2026-12-08 (roadmap "Next: round 27"; user: "plan 50, 71, 121, 135 78, 94,83  96,97 in round 27"); each row names its item. Item 0 `round-26-leftovers` (the open points of the round 26 QA report) has no backlog row. #96 and #97 are one change.

- #50 Setters in the Computed section (deeper editing slice C). Round 27 `computed-setters`. Done (2026-12-08); getter-only rows still show no value.
- #71 Declared in (owner view) for projected, composed and routed content. Round 27 `declared-in`. Done (2026-12-08) for projected content on Aurelia 2; composed and routed content already sit under their declaring component, and Aurelia 1 shows no line.
- #78 Child-container event aggregators. Round 27 `child-event-aggregators`. Done (2026-12-08); Publish on can target them. On Aurelia 2 an aggregator registered only in `static dependencies` is added after the constructor, so constructor injection still gets the root one: that is Aurelia's order, not a gap.
- #83 Separate update time inside a component's own activate from its own time. Round 27 `profiler-own-update-time`. Done (2026-12-08): update time inside a component's own activation or hooks counts once, in Updates, and the row's details say "updates inside".
- #94 Dependency rows link by name to Services. Round 27 `dependency-name-links`. Done (2026-12-08).
- #96 Request, hook and router-hook spans on the Performance track. Round 27 `profiler-requests-on-track`. Done (2026-12-08): while the Profiler records and the track is on, hooks go to Components, router hooks to Router and requests to a new Requests track.
- #97 Fetch body time in Profiler requests. Round 27 `profiler-requests-on-track`. Done (2026-12-08): a recorded response's `json`, `text`, `arrayBuffer`, `blob` or `formData` read adds a Reading the body segment and "read" to the request, and the activity waits for it.
- #121 More built-in values (Temporal, typed arrays, WeakMap/WeakSet notes). Round 27 `builtin-values`. Done (2026-12-08); typed arrays also offer no Add item or Delete.
- #135 Elements binding-context item for a node in a repeat with no custom element between (Aurelia 2). Round 27 `elements-repeat-item`. Done (2026-12-08); the Aurelia 1 `<li>` also gained its `message` row (it showed only `$index` and the other repeat values before).

## Round 28

Picked from "Post-RC1" on 2026-12-08 (roadmap "Next: round 28"; user: "next round"); each row names its item. Item 0 `round-27-leftovers` holds the round 27 QA open points (the v1 Profiler + Performance track median, three unit-only behaviours) and two notes rows below; item 1 `v1-attribute-aliases` (an Aurelia 1 gap the version-gate sweep found) has no row of its own. All rows done 2026-12-09: built, QA-passed (roadmap round 28 status line) and archived (`78168db` to `bcf44e9`).

- #60 Which container answers a key and why. Round 28 `di-answered-by`. Done (2026-12-09): every Injected row says which container answers it, with the lifetime, and names farther registrations it hides.
- #93 One visible action for each remaining double-click gesture. Round 28 `double-click-actions`. Done (2026-12-09); a double-click that already had a visible control stays as a shortcut.
- #98 Long Animation Frames inside a Profiler activity. Round 28 `profiler-long-frames`. Done (2026-12-09): listed in the activity detail, not drawn on the waterfall.
- #109 What an activating component waits for (request attribution). Round 28 `profiler-waits-for`. Done (2026-12-09).
- #110 Starred components and search qualifiers (`is:starred`, `-term`, `is:activating`, `has:errors`, `is:updated`). Round 28 `tree-stars-and-qualifiers`. Done (2026-12-09); the Star button sits in the inspector header (round 29 item 0 trims its height); the repeated-search slowdown its build found is round 29 item 1.
- (round-21-leftovers build, 2026-12-07) @aurelia/fetch-client keeps the container of the first component that resolved `IHttpClient` (fixture `user-detail`), so that instance is always "still in memory". Framework behaviour; the leak e2e creates it before Start. A user-guide note is Post-RC1. Round 28 `round-27-leftovers` (e): the guide sentence in the Memory chapter. Done (2026-12-09).
- (round 24 QA, 2026-12-08) "local to X" Show in Services on the Resources tab is covered by unit tests only; an e2e on the v2 fixture's `local-tag` would select the owner's container in Services. Round 28 `v1-attribute-aliases`: the v2 e2e rides with the Resources change. Done (2026-12-09).
- (round 25 QA, 2026-12-08) The Aurelia 1 `with` frame in Scope chain is covered by unit tests only (the v1 fixture has no `with`). Round 28 `round-27-leftovers` (b): the v1 fixture gains a `with` and an e2e. Done (2026-12-09).

## Round 29

Picked from "Post-RC1" on 2026-12-09 (roadmap "Next: round 29"; user: "plan next round", "go plan next"); each row names its item. Item 0 `round-28-leftovers` holds the round 28 QA open points (the Star button's header height, the `contact` setter name offset, the Elements-pane Star e2e, the Aurelia 1 `Parent.of` e2e) and has no row of its own; two other open points are new Post-RC1 notes rows below. All rows done 2026-12-09: built, QA-passed (roadmap round 29 status line; its one blocking defect, the spacing test, fixed in `d6d44ac8`) and archived (`ff386ed3` to `df8d23b7`).

- (tree-stars-and-qualifiers build, 2026-12-08) On the 1 000-row `?many=1000` page, setting the Components search seven times in one panel grows from about 250 ms to about 550 ms per search, on `52de1fa` as well as after the change (numbers in the change's design.md). Something grows per search; find it with a heap snapshot of the panel. Round 29 `components-search-cost`. Done (2026-12-09, `d19bf23`): nothing was retained; a search that left the large tree below the virtual threshold rendered all ~2 000 rows, hidden ones included. Now only shown rows render: seven searches take a flat 31 ms each (was 258-612 ms), panel heap after 50 searches 21.3 MB (was 29.2 MB).
- #54 Aurelia 2 Check match descent into child route contexts. Round 26: not picked, needs a spike (which router API exposes a child context before navigation). Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, needs a spike (which router API exposes a child context before navigation); round 28 has no spike slot. Round 29 `route-check-child-contexts`. Done (2026-12-09): Check match on Aurelia 2 asks the open route node's child config context, level by level; the Router tree no longer shows `/*$$residue` on a parent of child routes.
- #63 Show inactive controllers as muted rows. Round 26: not picked, needs the cached-view fields checked against rc.2. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, needs the cached-view fields checked against rc.2; medium value, after the picked rows. Round 29 `inactive-components`. Done (2026-12-09): Settings "Show hidden (cached) components", muted `cached` rows, `is:cached`, read-only inspector with a "Hidden by" note, both fixtures.
- #66 Pin a Store path or property names. Round 26: not picked, low-medium value. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, low-medium value. Round 29 `store-pinned-path`. Done (2026-12-09): a state row's Pin in log shows that path's value on every log row ("–" when missing, "not kept" when the state was dropped), one pin per store, kept per site and store name; the page reads the path only while pinned. Both fixtures.
- #72 `@lifecycleHooks` classes per component. Round 26: not picked, low-medium value; round 25 item 6 lists the component's own router hooks. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, low-medium value; Lifecycle hooks already list the component's own router hooks. Round 29 `lifecycle-hook-classes`. Done (2026-12-09): each hook row lists the classes that run it, with Open in Sources and Open in editor; a class's router hooks show only on routed components. Aurelia 2 only.
- #80 Open template (HTML view) in the editor. Round 26: not picked, low-medium value; next after item 3 if Open in editor gains a template path. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, low-medium value. Round 29 `open-template`. Done (2026-12-09): Aurelia 2 only; Aurelia 1 webpack maps hold no views.

## Round 30

Picked from "Post-RC1" on 2026-12-09 (roadmap "Next: round 30"; user: "go plan next", "start after 29"); each row names its item. Item 0 `round-29-leftovers` holds the round 29 QA open points (the Aurelia 1 Reload and record race, the cached switch and promise views, the Elements pane's lifecycle hook classes and template entries) and has no row of its own; item 2 `hook-minify` is a new performance finding without a row. All rows done 2026-12-09: built, QA-checked (roadmap round 30 status line; its one blocking defect, the container owner label, fixed in `ec38e2c5`) and archived (`8c6d926d` to `a1db3d8c`). The `keepNames` notes row stays open for the owner's decision (round 31).

- #65 Keep the Store log across reloads. Round 26: not picked, storage questions (size, and secrets kept on disk). Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, storage questions (size, and secrets kept on disk) need an ASK USER first. Round 29: not picked, storage questions (size, secrets on disk) need an ASK USER first; round 29 item 5 is the Store item. Round 30 `store-keep-log-on-reload`: Done; Keep on reload (off by default, panel memory only, Store log only) keeps the log under a "Page reloaded at" divider, with e2e on both fixtures.
- #73 Copy a Store action as a test. Round 26: not picked, low-medium value. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, low-medium value. Round 29: not picked, low-medium value; round 29 item 5 is the Store item. Round 30 `store-action-as-test`: Done; Copy as test (after Export) copies the state before, the action and the state after with one assertion, no imports, secrets hidden, with e2e on both fixtures.
- #74 Name-regex rules for the tree. Round 26: not picked, low value. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, low value; round 28 item 5 adds search qualifiers for the common filters. Round 29: not picked, low value; the round 28 qualifiers and round 29 `is:cached` cover the common filters. Round 30 `tree-name-rules`: Done; Settings > Components tree > Hide components whose name matches (one case-insensitive regex with an on/off checkbox, matches the name and the written tag, an invalid rule shows an error and hides nothing), with e2e on both fixtures.
- #82 Profiler drag-to-zoom and re-layout on panel resize. Round 26: not picked, low-medium value. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, low-medium value; round 28 items 3 and 4 change the Profiler detail, not the waterfall axis. Round 29: not picked, low-medium value; wheel, button and key zoom exist and the waterfall is laid out in percentages. Round 30 `profiler-drag-zoom`: Done; dragging across the waterfall ruler zooms to that range (band while dragging, up to 64x, Esc cancels), with e2e on both fixtures and a resize e2e that pins the bars' share of the track.
- (round 28 QA, 2026-12-09) Aurelia 1 `<require as>` names are unit-pinned only (`v1-attribute-aliases` design: the row takes the behaviour's own name, the `as` name is not an alias). Round 29: not picked, an edge of a rare registration with no user-visible gap; an e2e needs a v1 fixture `<require as>` for no user gain. Round 30 `v1-require-as-names`: Done (note closed); the row, header and Dependencies read "person-card (user-card)" on Aurelia 1 and Aurelia 2 (aliases and `<import as>` had the same gap), with e2e on both fixtures.

## Round 31

Picked from "Post-RC1" and the round 30 notes rows on 2026-12-09 (roadmap "Next: round 31"; user: "yes do the plan, how many rounds we need until backlog clean?"); each row names its item. Item 0 `round-30-leftovers` also holds four round 30 QA open points without a row (Find marks the registered name, the star key with the written tag, the Store picker after a reload, the `store.png` alt text). The roadmap round 31 "Backlog burn-down" classifies every row left below. All rows done 2026-12-11: built, QA-checked (roadmap round 31 status line; its one blocking defect, a Console error link opened through an HTML page fetched in place of a script, fixed in `af6f2d7d`) and archived (`6790fe97` to `315a9e58`).

- #68 Timeline duration threshold. Round 26: not picked, low value. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, low value. Round 29: not picked, low value. Round 30: not picked, low-medium value; the Timeline filter and layers find slow rows today; a `>N ms` qualifier is a candidate for the next round with a free S slot. Round 31 `timeline-duration-filter`: Done; event handler and router navigation rows carry a duration while the Timeline records, and the filter takes `>N`, `>Nms` and `>=N`, with e2e on both fixtures.
- #69 `/` focuses the current Find or Filter field. Round 26: not picked, low value; Ctrl/Cmd+F already does per tab. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, low value; Ctrl/Cmd+F already does per tab. Round 29: not picked, low value; Ctrl/Cmd+F already does per tab. Round 30: not picked, low value; Ctrl/Cmd+F already does per tab. Round 31 `find-slash-key`: Done; `/` focuses the Find or Filter field of the current tab and of the inspector, never while typing, with e2e on both fixtures.
- #79 `SourceMap:` header, index maps and inline scripts for Open in editor. Round 26: not picked, low value. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, low value. Round 29: not picked, low value; round 29 item 6 shows first whether source-map coverage is the limit users hit. Round 30: not picked, low value; round 29 `open-template` shows first whether source-map coverage is the limit users hit. Round 31 `source-map-coverage`: Done; Open in editor reads the `SourceMap` response header, index maps and inline scripts' maps, with e2e.
- #81 Per-binding Profiler detail; recording dot on the Profiler tab label. Round 26: not picked, low value. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, low value. Round 29: not picked, low value. Round 30: not picked, low value. Round 31 `profiler-binding-detail`: Done; an update in the Profiler detail lists up to 10 bindings with their counts and times, and the Profiler tab shows the recording dot, with e2e on both fixtures.
- #87 Refresh an expanded plugin section on property pushes. Round 26: not picked, low value. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, low value. Round 29: not picked, low value. Round 30: not picked, low value; no plugin author asked. Round 31 `plugin-section-refresh`: Done; an expanded plugin section refreshes at most every 500 ms on property pushes, with e2e.
- #107 Update outline coloured by rate; "Most updated" sort. Round 26: not picked, low-medium value. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, low-medium value. Round 29: not picked, low-medium value; round 28 `is:updated` finds updated rows. Round 30: not picked, low-medium value; round 28 `is:updated` finds updated rows. Round 31 `update-rate-outline`: Done; the update outline gets stronger with the update rate in the accent colour, and `sort:updates` lists the most updated rows first, with e2e on both fixtures.
- (round 30 `round-29-leftovers` build, 2026-12-09) In the Elements pane, the inspector's More actions menu closed again by itself in 1 of 12 e2e runs right after `user-detail` was selected (likely a fresh read of the same component, which resets the menu in `componentChanged`). Not verified by hand; the e2e opens the menu again. Candidate: keep the menu open when the fresh read is the same component. Round 31 `round-30-leftovers` (a): Done (note closed); the More actions menu stays open when a fresh read is the same component.
- (round 30 `hook-minify` build, 2026-12-09) `keepNames` costs about 1.6 ms (8%) per hook install and 0.18 MB page heap against a minified hook without it (`hook-minify` design, Results); no hook code or test depends on the hook's own names. Owner decides whether to drop it: the hook would then show minified names only in its own stack frames, which the extension already drops. Round 31 `round-30-leftovers` (f): drop `keepNames` (Project Owner, 2026-12-09). Done (note closed); the round 31 QA measured hook install 19.7-21.1 ms (v2) and 20.1-20.7 ms (v1), page heap after install 4.85 MB and 4.28 MB.

## Round 32

Picked from "Post-RC1" on 2026-12-11 (roadmap "Next: round 32"; user: "start, plan and queue next one" 2026-12-09, "proceed" 2026-12-11); each row names its item. Item 0 `round-31-leftovers` holds the round 31 QA open points (the interleaved Timeline recording-cost A/B against `8cc1a3a6`, a docs consistency check of the round 31 features) and has no row of its own. #77 is picked in part: the rest stays in "Post-RC1" as "#77 rest". All rows done 2026-12-11: built, QA-checked (roadmap round 32 status line; its two open defects, a false leak report under full-suite load and the Store picker race across a reload, go to round 33 item 0 `round-32-leftovers`) and archived (`40aa5f51` to `5abe7762`).

- #77 iframe gaps (changed URL, same-URL frames, `about:blank`/`srcdoc`, Open in panel across frames, merged tree). Round 26: not picked, later round (M); the guide states them. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, M, later round; the guide states the gaps. Round 29: not picked, M, low value; the guide states the gaps. Round 30: not picked, M, low value; the guide states the gaps. Round 31: not picked, M, low value; the guide states the gaps; buildable, round 32 candidate. Round 32 `iframe-gaps`: parts (1) changed URL and (4) Open in panel across frames; (2), (3) and (5) stay as "#77 rest" in "Post-RC1". Done (parts 1 and 4); a frame that moved with `pushState` is listed and labelled where it is now, and Open in Aurelia panel from the Elements pane switches the panel to the pane's frame, with e2e on both fixtures.
- #118 Console custom formatters for view-models. Round 26: not picked, later round (M); needs a check of Chrome's "custom formatters" setting. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, M, later round; needs a check of Chrome's "custom formatters" setting. Round 29: not picked, M; needs Chrome's "custom formatters" setting, off by default, so few users would see it. Round 30: not picked, M; Chrome's custom formatters setting is off by default, so few users would see it. Round 31: not picked, M; Chrome's custom formatters setting is off by default, so few users would see it; buildable, round 32 candidate. Round 32 `console-formatters`: Done; with Chrome's "Enable custom formatters" on, a logged view-model shows its class and tag with bindables first and `$controller` last, with page-side e2e on both fixtures (the rendered Console is checked in round 33 item 4).
- (round-21-leftovers build, 2026-12-07) Any hook code that reads a removed controller through its `WeakRef` right before Check for leaks collects keeps it alive for that collection (the e2e showed it). Keep new leak-check paths on the check's own ids (`removedIds`); a lint or test guard is Post-RC1. Round 25: not picked, the guard stays low value; round 25 item 2 adds a leak-check path and its design keeps it on `WeakMap`s and ids. Round 26: not picked, low value; no round 26 item adds a leak-check path. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, low value; no round 28 item adds a leak-check path. Round 29: not picked, low value; no round 29 item adds a leak-check path, item 2 leaves the ids walk untouched. Round 30: not picked, low value; no round 30 item adds a leak-check path. Round 31: not picked, low value; no round 31 item adds a leak-check path; buildable (S), round 32 candidate. Round 32 `leak-check-weakref-guard`: Done; removed components are not read during the second trip of Check for leaks, and a test lists every weak reference read in the hook with its reason. The false leak report the round 32 QA saw once under full-suite load is round 33 item 0 `round-32-leftovers` (a).

## Round 33

Picked on 2026-12-11 (roadmap "Next: round 33"; user: "#89 Sources pane spike, #57 force branches" and, on the proposed closings, "review for implementation each"; "start round 33, plan and queue 34"); each row names its item. Item 0 `round-32-leftovers` holds the round 32 QA open points (the false leak report under full-suite load, the Store picker race across a reload, the navigation-recovery watch) and has no row of its own. Item 4 `console-formatter-rendered` checks the round 32 formatter in the real Console and has no row of its own. Every proposed closing got a review verdict on its row; none is closed. All rows done 2026-12-11: built, QA-checked (roadmap round 33 status line: passed; its open defect, the Store tab announcing "N actions" while another tab is shown, goes to round 34 item 0 `round-33-leftovers`) and archived (`1d6bf8ed` to `2341648d`). #89 and the expand-click row moved to "Round 34" for their build.

- #57 Force template-controller branches (`promise`, `if`, `switch`) with Restore. Round 26: not picked, writes into app state; a Restore design (re-evaluate the controller's own binding) waits until a user asks (user decision on the round 26 ASK USER, 2026-12-08). Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, waits until a user asks (user decision on the round 26 ASK USER, 2026-12-08). Round 29: not picked, held until a user asks (user decision on the round 26 ASK USER, 2026-12-08); no user has asked. Round 30: not picked, held until a user asks (user decision on the round 26 ASK USER, 2026-12-08); no user has asked. Round 31: not picked, held until a user asks (user decision on the round 26 ASK USER, 2026-12-08); burn-down (b). Round 32: not picked, held until a user asks (user decision on the round 26 ASK USER, 2026-12-08); no user has asked; burn-down (b). Round 33 `force-branches` (item 2; the user asked for it, 2026-12-11): Force for `if` on both versions and `switch` and `promise` on Aurelia 2, with Restore through the controller's own binding. Done (round 33 QA passed; archived `a4580a54`).
- #114 Edge check and "What the extension does" in Install. Round 26: not picked, needs Edge installed. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, needs Edge installed. Round 29: not picked, needs Edge installed. Round 30: not picked, needs Edge installed. Round 31: not picked, needs Edge installed; burn-down (b) (or ship the "What the extension does" text without the Edge check, if the user says so). Round 32: not picked, needs Edge installed; burn-down (b). Round 33 `edge-check` (item 6): Edge 158 is now installed on the build machine; an opt-in `EDGE=1` spec and one Install sentence, or back to the user for a two-minute check by hand if Edge will not load the build. Built (2026-12-11): Edge 158 loads the same `dist` headless through `--load-extension`; `EDGE=1` `e2e/tests/edge-devtools.spec.ts` passes on both fixtures and Install names Edge. Done (round 33 QA `EDGE=1` 2/2; archived `2341648d`).
- (round 25 QA, 2026-12-08) Under Reload and profile the start page's router hooks are covered by a unit test only (the v1 fixture's home page has none). Round 26: not picked, test-only, the behaviour is unit-covered; an e2e needs a router hook on the fixture's start page for no user-visible gain. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, test-only, the behaviour is unit-covered; an e2e needs a router hook on the fixture's start page for no user-visible gain. Round 29: not picked, test-only, the behaviour is unit-covered. Round 30: not picked, test-only, the behaviour is unit-covered. Round 31: not picked, test-only, the behaviour is unit-covered; burn-down (c): proposed for closing. Round 32: not picked, test-only, the behaviour is unit-covered; burn-down (c): proposed for closing. Round 33 review: implementable (S), the v1 fixture's `?starthook` gives `home-page` a `canActivate`, plus one e2e. Round 33 `v1-at-scale` (item 1). Built: the e2e "Aurelia 1: Reload and profile shows the start page router hook" on `?starthook` (e1651590). Done (round 33 QA passed; archived `af6d61c4`).
- (round 29 QA, 2026-12-09) The dark-theme look of cached rows and pinned Store pills was not checked by eye. Round 30: not picked, the colours are tokens defined for `:root.dark`; on the user's manual checklist. Round 31: not picked, needs a look in dark DevTools by the user; burn-down (b). Round 32: not picked, needs a look in dark DevTools by the user; burn-down (b). Round 33 review: implementable (S), a token contrast test, a fix where it fails, and two screenshots. Round 33 `dark-look-checks` (item 5): closes with its test and two dark images. Built: `tests/tokens.spec.ts` checks the pinned pill, syntax names, muted text on selected and hover rows and the cached controller row in both themes; dark `--syntax-string` and `--text-muted` were lightened at the same hue and the cached controller row is now muted italic instead of 0.6 opacity; images `docs/antora/modules/ROOT/images/cached-rows-dark.png` and `docs/antora/modules/ROOT/images/store-pinned-dark.png`. Done (round 33 QA passed; archived `81e10846`); the look by eye stays on the user's manual checklist.

## Round 34

Picked on 2026-12-11 (roadmap "Next: round 34"; user: "start round 33, plan and queue 34", and on the proposed closings "review for implementation each"); each row names its item. Item 0 `round-33-leftovers` also holds the round 33 QA open defect (the Store tab announcing "N actions" while another tab is shown) and has no row of its own for it. #85 is picked in part: the rest stays in "Post-RC1" as "#85 rest". No row is closed until its item is built and QA-checked. Round 34 rows done 2026-12-12: built, QA-checked (roadmap round 34 status line: passed) and archived (`9819d776` to `cd665e7b`): #89, the expand-click row, the round 23 Goes to row, #85 in part (row hints, closing dialogs, i18n missing keys), the round 24 short-names row and the round 29 dev-server row. Still open: #151 (measured below the bar, not built; closing waits on the user), the round 28 tab-switch row (a manual check in headed DevTools) and the Data flow own-property row found in the `goes-to-inner-bindings` build.

- #89 Aurelia pane in the Sources panel (spike first: `inspectedWindow.eval` while paused). Round 26: not picked, needs a spike; user deferral. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, needs a spike; user deferral. Round 29: not picked, needs a spike; user deferral. Round 30: not picked, needs a spike; user deferral. Round 31: not picked, needs a spike; user deferral; burn-down (b). Round 32: not picked, needs a spike; user deferral; burn-down (b). Round 33 `sources-pane-spike` (item 3; the user asked for it, 2026-12-11): a spike that ships nothing; a go makes the pane round 34 item 1, a no-go closes this row with the reason. Spike result (2026-12-11): go, build in round 34 item 1 `sources-pane`. Sources takes an "Aurelia" tab next to Scope and Watch. While paused, `inspectedWindow.eval` reads the hook in the paused frame. Stream batches wait for Resume. `sources.onSelectionChanged` fires at each pause. Evidence on both fixtures is in `openspec/changes/sources-pane-spike/design.md`. Round 34 `sources-pane` (item 1, branch A): the pane, built from the spike's outline. Built 2026-12-12 on both fixtures. Done (round 34 QA passed on both fixtures; archived `5eae6a1c`); its never-measured `?many=1000` selection-cost baseline goes to round 35 `round-34-leftovers` (d).
- (round 33 `round-32-leftovers`, 2026-12-11) Under 4x CPU throttling, a click on a closed value in the inspector can do nothing. An inspector refresh drops the debug value the click asked for, `getExpandedValue` answers nothing, and `toggleExpand` returns without opening the row or saying why, so the user has to click again. Found while reproducing the false leak report; the leak e2e now clicks until the row opens. Not yet picked. Round 34 `round-33-leftovers` (item 0, (b)): ask again with the replaced row's debug id, or say why nothing opened. Done (round 34 QA passed; archived `9819d776`).
- (round 23 QA, 2026-12-08) Goes to follows a template-controller view only when the controller's own binding reads the value (`data-flow-into-views`); a view whose inner bindings read an owner property the controller does not read is not followed. Round 25: not picked, documented limit in the guide, no wrong value shown. Round 26: not picked, documented limit, no wrong value. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, documented limit in the guide, no wrong value shown. Round 29: not picked, documented limit in the guide, no wrong value shown. Round 30: not picked, documented limit in the guide, no wrong value shown. Round 31: not picked, documented limit in the guide, no wrong value shown; burn-down (c): proposed for closing. Round 32: not picked, documented limit in the guide, no wrong value shown; burn-down (c): proposed for closing. Round 33: not picked, round 34 `goes-to-inner-bindings`. Round 33 review: implementable (S): `hopsIn` visits a template controller's rendered views anyway within `VIEW_CAP` and keeps the controller node only if a child hop exists; cost only while Data flow is open. Round 34 `goes-to-inner-bindings` (item 2). Built (2026-12-12, `5d92dc28`, `a117b460`): an unread controller is entered after the read ones and kept only with an inner hop; fixtures `?flow` (`flow-card`). Done (round 34 QA passed on both fixtures; archived `b01e9e64`).
- (round 34 `goes-to-inner-bindings` build, 2026-12-12) Data flow lists a component's own (non-bindable) property only when a binding at the component's own level, a `@watch` or a getter reads it. A property read only inside a template-controller view (for example `showSlow` in the v2 `app`, read only by `<slow-panel if.bind="showSlow">` inside `<section if.bind="!many">`) has no row, so its Goes to cannot show. Fix: collect the roots of view bindings that resolve to the owner (the same `readsThrough` walk, under `VIEW_CAP`) when listing properties; it adds rows to many components, so it needs its own item and a look at the e2e that list chains. Round 35: not picked, a new item that adds rows to many components and needs its own look at the chain e2e; round 35 is a leftovers round for the round 34 QA points only. Stays open. Round 36: not picked, a new item that adds rows to many components; round 36 is a defect round for the round 35 QA defect only. Stays open. Round 37: not picked, a new item that adds rows to many components; the user picked the audit fixes and the round 36 leftovers. Stays open. Round 38: not picked, a close-out round builds no new item. Stays open. Round 39: not picked, the user picked the second audit fixes 1-20 only; stays open. Round 40: not picked, a new item that adds rows to many components; round 40 is a defect round for the round 39 QA defects only; stays open. Round 42: not picked, the user picked the first-audit leftovers, plugin extras, narrower host permissions and the merged frame tree; stays open. Round 43: not picked, a defect round builds no new item; stays open. Round 44: not picked, user bugs first. Round 45 `round-45-backlog` (user: "add other leftovers from backlog", 2026-12-14): picked; a property read only inside a template-controller view gets its Data flow row and Goes to, Aurelia 1 first. Closes when the item passes QA. Round 45 build (2026-12-15, `d4e821b5`): built; `buildDataFlow` walks the rendered template-controller views (up to 200) and adds the roots that resolve to the view-model, so v1 `app` lists `stressOn` and v2 `app` lists `showSlow` (and `stressOn` with `?stress`); view locals and `let` give no row. `app` rows with `?stress&scopes`: v2 17 to 23, v1 16 to 19; slowest `getDataFlow` over every component, 3 runs: v2 7.6 to 9.7 ms, v1 8.2 to 10.2 ms (bar 50 ms). Closed 2026-12-15: built in `round-45-backlog`, round 45 QA passed.
- #85 Plugin API extras: row hints, Timeline layers, npm helper, editing plugin values, i18n missing keys, closing dialogs. Round 26: not picked, no plugin author asked. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, no plugin author asked. Round 29: not picked, no plugin author asked. Round 30: not picked, no plugin author asked. Round 31: not picked, no plugin author has asked since round 22; burn-down (c): proposed for Deferred long-term. Round 32: not picked, no plugin author has asked since round 22; burn-down (c): proposed for Deferred long-term. Round 33: not picked, round 34 takes it in part. Round 33 review: implementable in parts: row hints (S), closing dialogs (S) and i18n missing keys (S-M) are round 34 `plugin-extras-a`; editing plugin values (M) and plugin Timeline layers (M) wait for the user or round 35; the npm helper package is not implementable under "local only" (it means publishing to npm). Round 34 `plugin-extras-a` (item 4): row hints, closing dialogs and i18n missing keys; the rest stays in "Post-RC1" as "#85 rest". Round 34: the three parts are built on both versions. Done for those three parts (round 34 QA passed on both fixtures; archived `7861f3c1`); the rest stays in "Post-RC1" as "#85 rest".
- (round 24 QA, 2026-12-08) An app resource class whose bundler shortened its name to two characters or fewer counts as Framework in the Resources tab (`resources.ts` `shortcut:`, documented in the guide). Round 25: not picked, no report of an app resource shown as Framework; revisit with a concrete app. Round 26: not picked, no report of an app resource shown as Framework; revisit with a concrete app. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, no report of an app resource shown as Framework; revisit with a concrete app. Round 29: not picked, no report of an app resource shown as Framework; revisit with a concrete app. Round 30: not picked, no report of an app resource shown as Framework; round 30 item 2 minifies only the hook, not app code. Round 31: not picked, no report of an app resource shown as Framework since round 24; burn-down (c): proposed for closing (the `shortcut:` stays in the code). Round 32: not picked, no report of an app resource shown as Framework since round 24; burn-down (c): proposed for closing (the `shortcut:` stays in the code). Round 33: not picked, round 34 `resource-framework-names`. Round 33 review: implementable (S): generate the Aurelia 2 built-in resource names next to `FRAMEWORK_NAMES` with `scripts/gen-framework-names.ts`; a minified class is framework only when its definition name is in that set; drop the length rule and the `shortcut:`. Round 34 `resource-framework-names` (item 3). Built (2026-12-12): the registered kind and name decide, the length rule and the `shortcut:` are gone. Done (round 34 QA passed, the production-build Framework test is green; archived `d818542f`).
- (round 28 QA, 2026-12-09) A real switch of DevTools to the Aurelia tab from the Elements pane's Open in Aurelia panel is not covered by e2e: headless Chrome answers `shown: true` and ignores `panel.show()`; the round 27 e2e checks the selection once the panel is shown. Round 29: not picked, cannot be asserted headless; needs a person in headed DevTools (the user confirmed the link in round 22 Waiting). Round 30: not picked, cannot be asserted headless; needs a person in headed DevTools. Round 31: not picked, cannot be asserted headless; the user confirmed the link in round 22; burn-down (c): proposed for closing. Round 32: not picked, cannot be asserted headless; the user confirmed the link in round 22; round 32 item 3 changes the frame the message carries, not the tab switch; burn-down (c): proposed for closing. Round 33: not picked, round 34 `e2e-coverage-gaps`. Round 33 review: unknown, spike (S): read the front end's selected tab over CDP after the click; if headless never switches, it is not implementable as an automated check and the user's round 22 confirmation stands. Round 34 `e2e-coverage-gaps` (item 5, (2)): count the switches in 20 headless runs per fixture; the row closes only if one switches. Round 34 build: 0 of 40 headless runs switched (20 per fixture), so the switch is not automatable headless; it stays a manual check in headed DevTools. Round 34 QA: `e2e-coverage-gaps` is archived (`060d84d9`); the switch stays on the user's manual checklist; not closed. Round 35: not picked, cannot be asserted headless (0 of 40 runs switched); a manual check for the user. Stays open. Round 36: not picked, cannot be asserted headless; a manual check for the user. Stays open. Round 37: not picked, cannot be asserted headless; a manual check for the user. Stays open. Round 38: not picked, cannot be asserted headless; a manual check for the user. Stays open. Round 39: not picked, cannot be asserted headless; a manual check for the user. Round 40: not picked, cannot be asserted headless; a manual check for the user. Round 42: not picked, cannot be asserted headless; a manual check for the user. Round 43: not picked, cannot be asserted headless; a manual check for the user. Round 44: not picked as a row, user bugs first; user bug 1 ("Open in Aurelia panel doesnt work at all") is planned in `surface-navigation-fixes`, whose task 6.3 closes this row with its Results. Round 44 `surface-navigation-fixes`: Done (closed). The cause is in Chrome, not headless: the DevTools extension API runs `ExtensionPanel.show()` only while its user-action flag is set, which happens only inside an open-resource handler call or a Recorder replay, never for a runtime message from the pane; read from the front end's `models/extensions/extensions.js` (`show:function(){P&&c.sendRequest({command:"showPanel"…})}`) and confirmed in headless Chrome 151 (`show()` exists, `onShown` never fires, the selected tab stays `elements`). So no Chrome build switches from the pane. The devtools page now answers `shown` only after `onShown` within 1000 ms, and the pane shows a visible note naming the component selected in the panel and telling the user to click the Aurelia tab. The real click in branded Chrome stays on the round 44 manual checklist. Round 45: closed in round 44; the real click on the Aurelia tab stays a manual checklist item for the user.
- (round 29 QA, 2026-12-09) The Aurelia 2 dev-server template name (`user-card.html` for Open template) is unit-covered only: the e2e fixtures serve built bundles. Round 30: not picked, unit-covered and on the user's manual checklist; an e2e needs a dev-server fixture for no user-visible gain. Round 31: not picked, unit-covered; the e2e fixtures serve built bundles; burn-down (c): proposed for closing. Round 32: not picked, unit-covered; the e2e fixtures serve built bundles; burn-down (c): proposed for closing. Round 33: not picked, round 34 `e2e-coverage-gaps`. Round 33 review: implementable (S-M): a `vite` dev-server fixture on a free port (not 4180/4181) and one Open template e2e that expects `user-card.html`. Round 34 `e2e-coverage-gaps` (item 5, (1)): an Open template e2e against the v2 fixture's `vite` dev server on port 4178. Round 34 build: built (`open-template-devtools.spec.ts`, dev server started and stopped by the spec, 5/5); the fixture now lowers decorators to es2022 when serving, because the dev server left them to Chrome. Done (round 34 QA: green in the full suite, port 4178 free afterwards; archived `060d84d9`).
- #151 Audit F16: a long-lived port from the content script to the tab's DevTools. Round 26: not picked, rounds 23 and 24 QA measured no stream cost; a medium-risk routing change buys nothing measurable. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, rounds 23-27 QA measured no stream cost; a medium-risk routing change buys nothing measurable. Round 29: not picked, rounds 23-28 QA measured no stream cost; a medium-risk routing change buys nothing measurable. Round 30: not picked, rounds 23-29 QA measured no stream cost; a medium-risk routing change buys nothing measurable. Round 31: not picked, rounds 23-30 QA measured no stream cost; burn-down (c): proposed for closing. Round 32: not picked, rounds 23-31 QA measured no stream cost; burn-down (c): proposed for closing. Round 33: not picked, round 34 `stream-port-measure`, measure first. Round 33 review: implementable (M): a `chrome.runtime.connect` port per frame and the background forwarding to that tab's DevTools only, no new permission; the page-side `window.postMessage` stays. Built only past a measured bar, since nine QA rounds measured no stream cost. Round 34 `stream-port-measure` (item 6): measure with two DevTools windows first; built only past 50 ms of CPU per minute in the other window's panel and pane, or 100 ms in the service worker. Round 34 measured with two DevTools windows (`STREAM_MEASURE=1`, `stream-measure-devtools.spec.ts`, median of 3 per fixture): every batch of tab A reaches tab B's panel and pane (924 deliveries per minute), but B's panel and pane spend under 10 ms of CPU per minute on them (v2 1.0 + 0 ms script, about 6 ms deserialization; v1 0.6 + 0 ms, about 8 ms) and the service worker about 45-55 ms of its 100 ms bar (script and native time; a first count of 2 ms had left out native time); measured below the bar with two DevTools windows, not built. Not closed: closing waits on the user. Round 34 QA: the verdict stands, below the bar on both measures (tab B's panel and pane under 10 ms of CPU per minute against 50, the service worker 45-55 ms against 100), so the port is not built; `stream-port-measure` archived (`cd665e7b`). Round 35: not picked, measured below the bar; closing waits on the user. Stays open. Round 36: not picked, measured below the bar; closing waits on the user. Stays open. Round 37: not picked, measured below the bar; closing waits on the user. Stays open. Round 38: not picked, measured below the bar; closing waits on the user. Stays open. Round 39: not picked, measured below the bar; closing waits on the user. Round 40: not picked, measured below the bar; closing waits on the user. Round 42: not picked, measured below the bar; closing waits on the user. Round 43: not picked, measured below the bar; closing waits on the user. Round 44: not picked, user bugs first. Round 45: not picked, measured below its bar in round 34 and nothing has changed the stream since; closing is proposed to the user again in the round 45 checklist. Closed by the user on 2026-12-15: measured below its bar in round 34 and nothing has changed the stream since.

## Round 35

Picked on 2026-12-12 (roadmap "Next: round 35"; user: "start roaund 35"). A leftovers round: its one item, `round-34-leftovers`, holds the round 34 QA open points and has no backlog rows: (a) `plugins.png` shows the missing keys table and Close dialog, (b) the opt-in Aurelia 1 Reload and profile measurement step that timed out waiting for "Record" in 3 of 6 runs, (c) the Aurelia 1 Track updates cost watch (one interleaved A/B against `8c266079`), (d) the `sources-pane` `?many=1000` selection-cost baseline that was never measured. No row is picked from "Post-RC1" or "Round 34"; each open row says why ("Round 35: not picked"). No row is closed. Round 35 QA (2026-12-12): (a), (c) and (d) passed; (b) passed its reproduction (`RELOAD_REPEAT=10` 10 of 10) but the full `HOOK_MEASURE=1` measure failed 9 of 25 runs for a different reason, the panel mounting the Profiler tab twice around Reload and profile; carried to round 36 `round-35-leftovers`. Archived 2026-12-13 (`ab5eec72`).

## Round 36

Picked on 2026-12-13 (roadmap "Next: round 36"; user: "start round 36"). A defect round: its one item, `round-35-leftovers` (`cedebf36`), fixes the round 35 QA defect and has no backlog rows: the Aurelia panel can mount the Profiler tab twice around Reload and profile (two `#panel-profiler` elements; the instance that started the recording records and polls but its view is frozen at "Recording… 0 s, 0 activities"; the visible one is idle and shows Record), and a mounting Profiler tab reads the recording status from the hook so the panel never shows Record while the page records. No row is picked from "Post-RC1" or "Round 34"; each open row says why ("Round 36: not picked"). No row is closed. Round 36 QA (2026-12-13): not passed; `round-35-leftovers` passed and its defect is fixed; two open defects outside the change (the Aurelia 1 Computed bindable rows, pre-existing; a one-off error notice after Break and resume) and one review point (the unbounded `awaitingReload`) are carried to round 37 `round-36-leftovers`. Archived 2026-12-13 (`bcc0544f`).

## Round 37

Picked on 2026-12-13 (roadmap "Next: round 37"; user: "start round 37 with audit fixes 1-15,16, 18, 10 and leftovers from 36"). Five items: `round-36-leftovers` (`f736abab`, the round 36 QA defects and review point, no backlog rows) and the audit fixes of the read-only audit of 2026-12-13 in four changes: `audit-hook-cleanup` (`6bfcea30`, audit 1, 5, 6, 11, 18), `audit-panel-state` (`5869f0d5`, audit 2, 8, 9), `audit-trust-boundaries` (`3a548a7b`, audit 3, 4, 7, 10, 16; removing `web_accessible_resources` approved by the user) and `audit-lean-cleanup` (`6384dd29`, audit 12, 13, 14, 15; removing `tslib` approved by the user). The picked audit findings had no backlog rows. No row is picked from "Post-RC1" or "Round 34"; each open row says why ("Round 37: not picked"). No row is closed. Round 37 QA (2026-12-13): passed, no open defect; one watch (`saved-profile-devtools` notice timeout under load, 5 of 5 alone). Archived 2026-12-13 in round 38 (`01fd74e8`, `e50c7f3d`, `eb0318e3`, `8dc48cd0`, `aa0f4ee8`). New open rows from the audit and the user:

- (round 37 audit, 2026-12-13) Audit 17: `onConnect` in the devtools page accepts a port from any tab and re-runs the hook install. Round 37: not picked by the user; open. Round 38: not picked, not approved to build (user, round 38); open. Round 39: not picked, first-audit 17 stays in the backlog (user, round 39); open. Round 40: not picked, first-audit 17 stays in the backlog (user); open. Round 42 `audit-leftovers` (item 1; user: "start round 42 with audit 17, 19, 20", 2026-12-14): ports from other tabs no longer re-install the hook. Closes when the item passes QA. Round 42 QA: item 1 passed (unit port check, no Timeline cost in the A/B, soak caps held). Round 43 `round-42-leftovers` (group 6): the row closes when `audit-leftovers` is archived. Closed 2026-12-14 (round 43, archived in 7954e334).
- (round 37 audit, 2026-12-13) Audit 19: the hook's `knownParents` map and the message-log statistics only grow while DevTools is open. Round 37: not picked by the user; open. Round 38: not picked, not approved to build (user, round 38); open. Round 39: not picked, first-audit 19 stays in the backlog (user, round 39); second-audit 11 frees debug-value roots on close but not `knownParents` or the statistics; open. Round 40: not picked, first-audit 19 stays in the backlog (user); open. Round 42 `audit-leftovers` (item 1; user, 2026-12-14): the Components tab keeps parents only for the current tree and the selected chain and forgets them on navigation; the publish statistics are capped at 1000 names and cleared with the log. Closes when the item passes QA. Round 42 QA: item 1 passed. Round 43 `round-42-leftovers` (group 6): the row closes when `audit-leftovers` is archived. Closed 2026-12-14 (round 43, archived in 7954e334).
- (round 37 audit, 2026-12-13) Audit 20: a repeated warning is spliced into the warnings list again on every repeat instead of counted. Round 37: not picked by the user; open. Round 38: not picked, not approved to build (user, round 38); open. Round 39: not picked, first-audit 20 stays in the backlog (user, round 39); open. Round 40: not picked, first-audit 20 stays in the backlog (user); open. Round 42 `audit-leftovers` (item 1; user, 2026-12-14): the Timeline buffer is keyed by row id, so a repeated warning and the trim cost constant time. Closes when the item passes QA. Round 42 QA: item 1 passed (Timeline mode inside run noise in the A/B against `fe157ce1`). Round 43 `round-42-leftovers` (group 6): the row closes when `audit-leftovers` is archived. Closed 2026-12-14 (round 43, archived in 7954e334).
- (user, 2026-12-13) Open DevTools when the toolbar icon is clicked. Not possible with Chrome APIs: no extension API opens DevTools (not even `chrome.debugger`, which this project does not use). User decision: backlog only, build nothing. Round 37: not picked, not possible with Chrome APIs; open until Chrome adds an API or the user closes it. Round 38: not picked, not possible with Chrome APIs; open. Round 39: not picked, not possible with Chrome APIs; backlog only (user, round 39); open. Round 40: not picked, not possible with Chrome APIs; backlog only (user); open. Round 42: not picked, not possible with Chrome APIs; backlog only (user); open. Round 43: not picked, not possible with Chrome APIs and not approved to build (user, round 43); backlog only; open. Round 44: not picked, user bugs first. Round 45: not picked, still no Chrome API opens DevTools; backlog only.

## Round 38

Picked on 2026-12-13 (roadmap "Next: round 38"; user: "start round 38, close open tasks from older specs, archive finisched"). A close-out round with no product item and no backlog rows: the five round 37 changes and `save-page-and-ide-refusal` are archived (the latter with group 1 only; its group 2 tasks and the setting-on JetBrains statuses moved to Waiting 1). No row is picked from "Post-RC1", "Round 34" or "Round 37"; each open row says why ("Round 38: not picked"). No row is closed.

## Round 39

Picked on 2026-12-14 (roadmap "Next: round 39"; user: "start round 39 with audit fixes 1-20"). The second read-only audit (2026-12-14, `audit-round-39.md` in the session workflows), findings 1-20, in five changes: `audit2-editing` (1, 10, 19, 20), `audit2-hook-values` (2, 3, 8, 15), `audit2-hook-inspect` (4, 5, 11, 16, 17), `audit2-panel` (6, 9, 12, 18) and `audit2-source-maps` (7, 13, 14). The findings are new and have no backlog rows; no open row is resolved by them, so none is closed. Each open row says why it was not picked ("Round 39: not picked").

## Round 40

Picked on 2026-12-14 (roadmap "Next: round 40"; user: "start round 40, hide bindings row on v2"). A defect round: its one item, `round-39-leftovers`, fixes the two round 39 QA defects and has no backlog rows: (a) fast tree clicks leave the earlier component out of the console slots (`$au1`), because the superseded selection answer that records the console reference is dropped (`audit2-panel`, finding 12); (b) Aurelia 2 Properties show a made-up `bindings: Array(n)` row since `getControllerBindings` finds Aurelia 2 bindings (`audit2-hook-values`, finding 15); it is hidden on Aurelia 2, Aurelia 1 keeps it. After the fixes the five round 39 changes are archived. No row is picked from "Post-RC1", "Round 34" or "Round 37"; each open row says why ("Round 40: not picked"). No row is closed.

## Round 42

Picked on 2026-12-14 (roadmap "Next: round 42"; user: "start round 42 with audit 17, 19, 20" and the list "narrower host_permissions; the merged frame tree (#77); plugin value editing; plugin Timeline layers; #84", with the answers host_permissions "Build it", #84 "Close as superseded", #77 "Merged tree only"). Four items: `audit-leftovers` (first-audit 17, 19, 20), `plugin-extras-b` (#85 rest: value editing and Timeline layers), `optional-host-permissions` (the host_permissions row) and `merged-frame-tree` (#77 rest: the merged tree). #84 is closed as superseded now (no build). The same-URL and `about:blank`/`srcdoc` parts of #77 rest are closed as not buildable (user decision). Round 41 archived `round-39-leftovers` and picked no row. Every other open row says why it was not picked ("Round 42: not picked"). The picked rows close when their item passes QA.

## Round 43

Picked on 2026-12-14 (roadmap "Next: round 43"; user: "start round 43, keep host permissions as built"). A defect round: its one item, `round-42-leftovers`, has no backlog rows of its own. It fixes the two round 42 QA defects in `merged-frame-tree` (a reload keeps the restored selection; the Elements pane finds a same-origin iframe that DevTools tracks at its `pushState` URL), checks the lost first row click after a navigation (fixed if the panel drops it), takes the measurements left open in `merged-frame-tree` (1.1, 6.1) and `plugin-extras-b` (1.1, 5.2), then archives `audit-leftovers`, `plugin-extras-b`, `optional-host-permissions` and `merged-frame-tree` and closes their rows: first-audit 17, 19, 20, "#77 rest" (merged tree) and the value editing and Timeline layers of "#85 rest". Host permissions decided now (user: "keep host permissions as built"): the host_permissions row and the per-site prompt row are closed; the manifest stays as built. Not approved and not built: Copy as Markdown, auto-open DevTools, the npm helper, the host-permission prompt. #101 and the screen-reader pass (Waiting 6) stay blocked; the JetBrains check stays Waiting 1. Every other open row says why it was not picked ("Round 43: not picked").

## Round 44

Picked on 2026-12-14 (roadmap "Next: round 44"; user bug report after testing `dist/` in branded Chrome, ending "fix this first"). A user bug round: nine bugs in three changes, no backlog row picked. `editor-opening-fixes` (bugs 6-8: Zed opens only once and then a blank tab; Settings shows JetBrains while Zed opens; the Zed and VS Code choice looks unsaved), `surface-navigation-fixes` (bugs 1-5: Open in Aurelia panel does nothing visible; Open template in Sources opens the compiled module; Reveal in Elements in the Elements pane and Open in Sources in the Sources pane point at the surface the user is on; the Sources pane Bindables have no usable rows), `action-button-consistency` (bug 9: one Elements/Sources/Editor button style everywhere, the Components inspector style). `round-42-leftovers` is archived (`dd0401d1`). Not approved and not built: any backlog row, Copy as Markdown, auto-open DevTools, the npm helper, the host-permission prompt. Every open row says "Round 44: not picked, user bugs first".

## Round 45

Picked on 2026-12-14 (roadmap "Next: round 45"; user: "apply new button style to all other buttons", the WebStorm "could not find" report ending "fix it", "add other leftovers from backlog", "next round"). Three changes: `button-style-everywhere` (every other button in the `nav-action` look; no backlog row), `jetbrains-open-fix` (the WebStorm 2026.3 open; takes #101 and settles Waiting 1 as far as code can) and `round-45-backlog`. The Project Owner's decision per open row, one reason each:

- Auto-open DevTools: not picked, no Chrome API opens DevTools.
- #85 rest, npm helper: not picked; publishing stays out and an unpublished helper reaches no plugin author.
- Aurelia 1 leak flake: not picked, needs a memory-reducing collection only `chrome.debugger` offers.
- Missing-row watch: picked as a QA record in `round-45-backlog`; closing proposed to the user if silent. Round 45 QA: 0 missed rows in the full suite (`failed-activation-row-devtools` `broken-widget` passed, no "Row … missing" line from `e2e/helpers/row-wait.ts`) and 0 in the Aurelia 1 specs three times; closing proposed to the user.
- #151: not picked, measured below its bar in round 34; closing proposed to the user.
- Data flow own-property row: picked, `round-45-backlog`.
- #101 / Waiting 1: picked into `jetbrains-open-fix`; the setting-off check is a manual checklist item.
- Screen-reader pass (Waiting 6): manual only, a checklist item for the user.
- Tab switch: closed in round 44; the real click stays a checklist item.

Not approved and not built: Copy as Markdown, anything that publishes, new permissions, `chrome.debugger`, new dependencies. The picked rows close when their item passes QA.

Manual checklist for the user from `jetbrains-open-fix` (verified only with a stub IDE and a recording `chrome.tabs.update`; no real IDE was called):
- (a) Without the "IDE Remote Control" plugin, Open in editor on `counter` with WebStorm 2026.3 opens `counter.ts` at the right line and column after Chrome's "Open JetBrains?" prompt, and the message names the plugin.
- (b) With "IDE Remote Control" installed, it opens directly and the message starts with "Opened".
- (c) With "Allow unsigned requests" off, the message names that setting (Waiting 1).
- (d) A project renamed in the IDE (not the root folder's name) is not found by the link; the message still names the plugin.

Manual checklist for the user from `button-style-everywhere` (verified headless only, in Chrome for Testing):
- (e) In branded Chrome, light and dark DevTools theme: every panel tab's toolbar, the Elements pane and the Sources pane show borderless buttons with an icon before the label; hover and pressed states are visible.
- (f) Clear, Record / Stop, Pause / Resume, Export, Import, Save and Load still work; the Record icon turns into a red blinking square while recording.

Manual checklist for the user from `round-45-backlog`:
- (g) Screen-reader pass with Narrator (Waiting 6): the panel tabs, the Elements pane, the Sources pane and the names of the new icon buttons are read in plain words.
- (h) After "Open in Aurelia panel" from the Elements pane, a real click on the Aurelia tab shows the selected component (round 44 tab switch).
- (i) Decide: close #151 (measured below its bar in round 34) and the missing-row watch (silent since round 27, if the round 45 QA count is 0)?
- (j) Data flow on `app` (v2) lists `showSlow`; opening it shows `if · (!many)` and, one step in, `if · showSlow` (verified headless only).

## Round 46

Picked on 2026-12-15 (roadmap "Next: round 46"; user: "plan 46"). A test-reliability round, from the round 45 QA: `e2e-server-isolation` (the v2 preview build on its own port 4192 (planned as 4190, which Chrome blocks as an unsafe port) and a guard that reuses only a verified fixture build, so a developer's dev server on 4173 is neither collided with, reused nor stopped) and `round-45-watch-flakes` (the two about-1-in-11 flakes, reproduced first and fixed in the test or the product). Neither takes a backlog row. The Project Owner's decision per open row, one reason each:

- Data flow own-property row (round 34 `goes-to-inner-bindings` build): closed, built in `round-45-backlog` and the round 45 QA passed.
- #151: closed by the user on 2026-12-15 (measured below its bar in round 34, nothing changed since).
- Missing-row watch: closed by the user on 2026-12-15 (0 misses in the round 45 QA and since round 27).
- #101 / Waiting 1: not picked, built in round 45; closes when the user confirms the real WebStorm open (round 45 checklist (a) to (c)).
- Screen-reader pass (Waiting 6): not picked, manual only; round 45 checklist (g) stays with the user.
- Auto-open DevTools: not picked, no Chrome API opens DevTools.
- #85 rest, npm helper: not picked; publishing stays out and an unpublished helper reaches no plugin author.
- Aurelia 1 leak flake: not picked, needs a memory-reducing collection only `chrome.debugger` offers.
- Waiting 7 (E2E on Chrome 158), 8 (Store recheck on a newer 2.1 build), 9 ("Could not read"), 10 (`AsyncContext`): not picked, each waits on an outside release (Chrome for Testing 158, an npm 2.1 build, row 8, Chrome shipping `AsyncContext`).

Outcomes of `round-45-watch-flakes`: the Aurelia 1 Record origins Store flake did not reproduce (30/30 alone, 210/210 with its neighbours), no code change, the test prints a `STORE-FLAKE` diagnostic and it stays a watch for the round 46 QA; the Aurelia 2 promise forced Rejected flake reproduced (2/30) as a test race (the selection call ran before the panel app mounted) and is fixed in the test, 30/30 on the preview and on a dev build.

The round 45 manual checklist (a) to (h) and (j) stays with the user; (i) is answered (both rows closed). Not approved and not built: Copy as Markdown, anything that publishes, new permissions, `chrome.debugger`, new dependencies.

## Round 47

Picked on 2026-12-15 (roadmap "Next: round 47"; user: "plan 47 and run it"). A hygiene round with no product item and no backlog row: `test-type-hygiene` (the deprecated `@aurelia/testing` `tearDown` replaced by `stop(true)` in 27 unit test files, and an `e2e/tsconfig.json` so the IDE and `bun run lint` type-check `e2e/` with zero errors) and `round-47-backlog` (one QA task recording these decisions). `e2e-server-isolation` and `round-45-watch-flakes` are archived (`ed55233b`, `8819fe4e`). The Project Owner's decision per open row, one reason each:

- Aurelia 1 Record origins Store watch (`round-45-watch-flakes` flake 1): stays open; silent in the round 46 QA (4 of 4 runs, no `STORE-FLAKE` line), but a watch closes only on the user's word (as the missing-row watch and #151 did); QA counts it in the round 47 full suite and `aurelia1-devtools` three times, and proposes closing again.
- v2 Timeline recording cost (10.0 ms median in one round 46 run, round 45 up to 9.4 ms): not picked, round 46 changed no product code and the other two runs were in range; QA compares the round 47 `HOOK_MEASURE=1` medians.
- #101 / Waiting 1: not picked, built in round 45; closes when the user confirms the real WebStorm open (round 45 checklist (a) to (c)).
- Screen-reader pass (Waiting 6): not picked, manual only; round 45 checklist (g) stays with the user.
- Auto-open DevTools: not picked, no Chrome API opens DevTools.
- #85 rest, npm helper: not picked; publishing stays out and an unpublished helper reaches no plugin author.
- Aurelia 1 leak flake: not picked, needs a memory-reducing collection only `chrome.debugger` offers.
- Waiting 7 (E2E on Chrome 158), 8 (Store recheck on a newer 2.1 build), 9 ("Could not read"), 10 (`AsyncContext`): not picked, each waits on an outside release.

Outcomes in the round 47 QA (2026-12-15): the Aurelia 1 Record origins Store watch stayed silent again (no `STORE-FLAKE` line in the full suite or in two runs of the Aurelia 1 files three times, 6 of 6 runs over rounds 46 and 47); it stays open and is proposed to the user for closing again. v2 Timeline recording cost: run medians 7.9 to 10.8 ms over five `HOOK_MEASURE=1` runs (round 46: 8.8 to 10.0); every run has two late samples of 14 to 19 ms and the one 10.8 ms median comes from those, with no product code changed since round 45, so no follow-up. `test-type-hygiene` passed. The other rows are unchanged as decided above.

The round 45 manual checklist (a) to (h) and (j) stays with the user. Not approved and not built: Copy as Markdown, anything that publishes, new permissions, `chrome.debugger`, new dependencies.

## Round 48

Picked on 2026-12-15 (roadmap "Next: round 48"; the user: fix the two real-Chrome bugs first, "apply all 10", "apply all 4"). The round 47 QA left no defect, so there is no `round-47-leftovers`. Three changes, in this order:

- `dev-server-class-locate`: user bug 1, Open in editor for a component class says "Could not find this code in the page's scripts" on the Vite dev server even after a reload (reproduced first on a dev server on port 4193); user bug 2, the Elements and Sources Aurelia panes follow their content height instead of Chrome's fixed default.
- `codebase-audit-fixes`: the fourth audit, findings 1 to 10 (BigInt/Symbol/NaN reads, ambiguous function text, per-surface watch owners, stopped apps in the pre-hook, two debounces as throttles, `undefined` eval arguments, poisoned source-map lookups, compact decoded maps, the `setExpression` fallback and `getAllInfo` deleted).
- `editor-handoff-audit`: the third audit, findings 1 to 4 (the `beforeunload` guard on custom-scheme opens, reproduced first; honest "Sent … to VS Code" wording; the jetbrains:// message names the guessed project and both causes; no port scan for DevTools links).

Open after `editor-handoff-audit` (decision for the user): headless Chrome runs a page's `beforeunload` guard before an editor link that goes through the inspected tab. A hidden iframe in the panel crashed headless Chrome, and a background tab would hide Chrome's own "Open Visual Studio Code?" prompt and was not run because this machine has a real `vscode:` handler, so the inspected-tab handoff stays and the guide names the limit. A way without the question would need a new idea or permission; none is built.

The Project Owner's decision per open row, unchanged since round 47 (one reason each): the Aurelia 1 Record origins Store watch stays open until the user decides (silent in 6 of 6 runs); #101 / Waiting 1 closes when the user confirms the real WebStorm open; the screen-reader pass (Waiting 6) stays manual with the user; auto-open DevTools is not picked (no Chrome API); the npm helper is not picked (publishing stays out); the Aurelia 1 leak flake is not picked (needs `chrome.debugger`); Waiting 7 to 10 each wait on an outside release. The third audit's point 5 (the user's own `dev` script in `e2e/fixtures/aurelia-app/package.json`) is not a task: rounds never touch that file.

Left after `codebase-audit-fixes` (not in the audit, not built): a pushed `NaN`, `Infinity` or `-Infinity` (a `property-changed` push, not a read) is expected to arrive as `null`, because pushes travel by extension messaging, which serializes as JSON (not checked in real DevTools); the next read or reselect shows the right value. The fix would be the same preview text in the watcher's sanitizer plus keeping the row type `number` in `pushedType`.

Manual checks for the user (added to the round 48 QA checklist): (a) Open in editor for a component class on your own Vite dev server opens the class file; (b) the Elements and Sources Aurelia panes grow with their content and leave no fixed small box; (c) Open in editor with the VS Code preset on a page with a "Leave site?" guard, normal and paused at a breakpoint: headless Chrome showed the page's "Leave site?" question first (`editor-handoff-audit` Results), so check in branded Chrome with VS Code installed that the same question shows, that Leave opens VS Code with the app tab still loaded, that Cancel opens nothing, and that no empty tab is left. Not approved and not built: Copy as Markdown, anything that publishes, new permissions, `chrome.debugger`, new dependencies.

## Round 49

Picked on 2026-12-15 (roadmap "Next: round 49"; user: "add date picker to round 49, close store watch"). The round 48 QA passed with one watch and no open defect, so there is no `round-48-leftovers`. The three round 48 changes are archived (`8caf1aaa`, `60dd91ac`, `63d04ca5`). Two changes, in this order:

- `date-value-editing`: Date rows in component properties and nested values get a `datetime-local` editor (local time, the zone next to it, the exact instant as title, paste an ISO time with a zone); the hook writes a new `Date` in the old value's realm so bindings update; panel and Elements pane, Aurelia 1 and 2; the Sources pane stays read only.
- `round-48-watch`: `resources-devtools` "Aurelia 2: Show in Services on a resource local to service-scope" found no `local-tag` item within 10 s once in the round 48 suite (36/36 on four reruns); reproduce first with a diagnostic and loops; a cause gets a failing test and a fix, no reproduction keeps it a watch for the round 49 QA. Outcome: not reproduced (30 of 30 single runs and 5 of 5 file runs, 45 tests, passed); no code change, the test now prints a `RESOURCES-WATCH` line (Resources tab labels, loading or error text, the hook's `local-tag` rows, whether `service-scope` is rendered) if it times out; it stays a watch for the round 49 QA full suite, closing it is the user's decision. Closed 2026-12-15 by the user after round 50 QA (silent in rounds 49 and 50); the RESOURCES-WATCH logging is removed from `resources-devtools.spec.ts`.

The Project Owner's decision per open row (one reason each):

- Aurelia 1 Record origins Store watch (`round-45-watch-flakes` flake 1): closed by the user on 2026-12-15 ("close store watch"); silent in every QA since round 46 (6 of 6 runs over rounds 46 and 47, and the round 48 suite and Aurelia 1 specs three times with no `STORE-FLAKE` line). The `STORE-FLAKE` diagnostic line stays in the test.
- #101 / Waiting 1: not picked, built in round 45; closes when the user confirms the real WebStorm open.
- Screen-reader pass (Waiting 6): not picked, manual only; stays with the user.
- Auto-open DevTools: not picked, no Chrome API opens DevTools.
- #85 rest, npm helper: not picked; publishing stays out.
- Aurelia 1 leak flake: not picked, needs a memory-reducing collection only `chrome.debugger` offers.
- Pushed `NaN`/`Infinity` arriving as `null` (left after `codebase-audit-fixes`): not picked, not approved for round 49; the next read shows the right value.
- Open after `editor-handoff-audit` (the page's "Leave site?" question before an editor link): not picked, no way without the question exists within the rules; stays with the user's manual check.
- Waiting 7 to 10: not picked, each waits on an outside release.

Not approved and not built: Store state or plugin value date editing, Temporal types, Copy as Markdown, anything that publishes, new manifest permissions, `chrome.debugger`, new dependencies.

## Round 50

Picked on 2026-12-15 (roadmap "Next: round 50"; user: "plan all findings in the round 50", then the "Open in sources" wording). The round 49 QA passed with one UX note and no open defect, so there is no `round-49-leftovers`. The round 49 changes are archived (`ad14387e`, `b099e361`). Four changes, in this order:

- `editor-reopen-focus`: the round 49 QA note, a value field opened within about a second of a save or right after Escape closes at once (queued row focus or the list re-render after the write); reproduce first in a rendered unit test and an e2e, then fix in the shared `property-list` code.
- `picker-isolation`: audit 1 (the catcher stops pointer, mouse and click propagation) and audit 6 (the wheel scrolls the first scrollable ancestor under the pointer, else the window).
- `push-type-and-load`: audit 2 (Messaging own-instance cache, no miss reset in `getMessageLog`), 3 (`newType` in pushes and the poll diff), 4 (Aurelia 1 Data flow child controllers once per build, one `loadReactivity` at a time), 5 (plugin rows cut before sanitizing).
- `open-in-sources-wording`: "Open in Sources" becomes "Open in sources" in every action name, guide, Antora page, spec and test; the "Sources" button and the panel name stay; a grep test keeps it that way.

The Project Owner's decision per open row (one reason each):

- #101 / Waiting 1: closed by the user on 2026-12-15 after the real WebStorm open (`bd72cf1e`, `d7976a92`; marked in their rows); nothing left to build.
- Resources watch (`round-48-watch`, `RESOURCES-WATCH` line): stays open until the user says close; silent all of round 49, the round 50 QA counts it. Closed 2026-12-15 by the user after round 50 QA (silent in rounds 49 and 50); the RESOURCES-WATCH logging is removed from `resources-devtools.spec.ts`.
- Screen-reader pass (Waiting 6): not picked, manual only; stays with the user.
- Auto-open DevTools: not picked, no Chrome API opens DevTools.
- #85 rest, npm helper: not picked; publishing stays out.
- Aurelia 1 leak flake: not picked, needs a memory-reducing collection only `chrome.debugger` offers.
- Pushed `NaN`/`Infinity` arriving as `null`: not picked, not approved; `push-type-and-load` makes the row keep type `number`, the value text stays `null` until the next read.
- Open after `editor-handoff-audit` (the page's "Leave site?" question before an editor link): not picked, no way without the question exists within the rules; stays with the user's manual check.
- Fifth audit "Left out" line (routerLoad without a router, Router `starts` map, settled requests without a timing entry, 1-3 px pane height, page buffers after DevTools closes): not picked, the user did not ask for them; each is small and stays here for a later round.
- Waiting 7 to 10: not picked, each waits on an outside release.

Not approved and not built: Store state or plugin value date editing, Temporal types, Copy as Markdown, anything that publishes, new manifest permissions, `chrome.debugger`, new dependencies.

## Round 51

Picked on 2026-12-15 (roadmap "Next: round 51"; the user's round 51 report, items 1 to 7 from the manual check in branded Chrome, and item 8 added and approved by the user). The round 50 QA passed with no open defect; the round 50 changes are archived (`a1cb3365`). Six changes, in this order:

- `v1-services-timeline-fixes`: item 5 (Aurelia 1 Services: the State list is replaced on every poll, write and tree change, so an open field and the More actions menu are rebuilt away; keep the row objects) and item 7 (Aurelia 1 Timeline Elements button fails silently; measure the failing step, fix in shared code, show failures in the detail).
- `track-updates-split`: item 2 (Sources pane does not bind the Updates state or Turn on; the button rides above the text) and item 3 (Track updates and Outline updates on the page become two settings, one hook flag). USER DECISION 2026-12-16 (overrides the earlier "defaults to on", also in the round 51 run instructions): "Outline updates on the page" is OFF by default (`au-devtools.updateOutline` absent reads false); see openspec track-updates-split.
- `per-origin-editor-root`: item 1 (project root per inspected page origin, the editor choice stays global, a stored global root moves once to the first origin that reads it).
- `pane-link-and-layout`: item 6 (remove "Open in Aurelia panel" and the frames button from the Elements pane; in-pane component links select in the pane) and item 4 (Resources facts rows rebuilt on every refresh and a taller button row: static rows, equal-height flex).
- `memory-creation-flamegraph`: item 8 (Memory tab "Record creations": sampled creation stacks of components, views, bindings and subscriptions on Aurelia 1 and 2, merged flame graph, kind filter, frame links, scope note; `HOOK_MEASURE` and e2e on both fixtures).
- `round-51-backlog`: fifth audit "Left out" rows routerLoad without a router ("This page has no router.") and settled requests without a Resource Timing entry (pruned after 5 s, no timer).

The Project Owner's decision per item (one reason each):

- Item 1, per-app settings: included; it blocks Open in editor for anyone debugging two apps. Key: the inspected page origin, the rule stars and Store pins already follow. Only the root is per origin, because the editor is the user's, not the app's.
- Item 2, Track updates notice: included; a dead button on a shipped surface (the Sources pane) and a misaligned line.
- Item 3, split Track updates: included; the hook already separates counting from drawing, so two settings cost one flag, and outline off saves layout reads.
- Item 4, Resources row shift: included; small, visible, cause known.
- Item 5, Aurelia 1 Services editing: included first; Aurelia 1 parity and a user-reported broken edit.
- Item 6, Open in Aurelia panel: included as a removal; Chrome cannot switch DevTools panels from a pane, the panel already follows the Elements selection, so the link only told the user to click a tab.
- Item 7, Aurelia 1 Timeline Elements: included; Aurelia 1 parity, and silent failures get a visible line on both versions.
- Item 8, creation flame graph: included after the user bugs, as the user asked; approved scope, no `chrome.debugger`.

Per open row:

- Pushed `NaN`/`Infinity` arriving as `null`: not picked; since round 50 the row keeps type number and the next read shows the value, and a fix needs a special encoding in every push path for a rare value.
- Fifth audit "Left out": routerLoad without a router and settled requests without a timing entry picked (`round-51-backlog`, small, one wrong text and one unbounded list); Router `starts` map, the 1-3 px pane-height gap and page buffers after DevTools closes not picked, no user report and no measured cost; they stay here.
- Screen-reader pass (Waiting 6): not picked, manual only; stays with the user.
- Auto-open DevTools: not picked, no Chrome API opens DevTools.
- #85 rest, npm helper: not picked; publishing stays out.
- Aurelia 1 leak flake: not picked, needs a memory-reducing collection only `chrome.debugger` offers.
- Open after `editor-handoff-audit` (the page's "Leave site?" question before an editor link): not picked, no way without the question exists within the rules; stays with the user's manual check.
- Waiting 7 to 10: not picked, each waits on an outside release.

UI and UX reports (`qa-ui-51.md` QA 1-21, `ux-51.md` UX 1-24, decided 2026-12-16 by the Project Owner; included ones are built in `ui-ux-polish`). Already fixed by this round's changes: QA 1 for "Track updates is off. Turn on" and the Resources facts row (`track-updates-split`, `pane-link-and-layout`).

- Included (bugs a user sees): UX 1 object values turn into quoted text after returning to the panel (the snapshot typed previews as strings; one-line hook fix); UX 2 Router keeps the previous app's state (cleared on an origin change); UX 3 Open in editor hand-over only told screen readers (visible note for 6 s in the inspector); UX 4 header More actions ignores Escape and opens the Console drawer (the row menu's keys, shared).
- Included (cheap, visible): QA 1 and QA 4 buttons off the text line and wrapping labels (two CSS lines); QA 2 Sources header cuts the name (kind shrinks, breakpoint 320 px); QA 3 clipped Messaging filter (min width); QA 6 and UX 18 first part plugin actions look like checkboxes (run icon); QA 8 minimum, captions not upper case; QA 10 one chip check mark (also the creation flame kind buttons); QA 17 "Copy as JSON"; QA 18 "Reveal in Elements"; QA 19 Refresh tooltip; QA 20 "1 · 2 published"; QA 21 Docs icon; UX 6 first part empty-filter text; UX 16 names cut first; UX 17 tab strip jump; UX 20 "Path"; UX 23 Created mark.
- Backlog, one reason each:
  - QA 5 and UX 19 "Record origins" looks like a bullet: the record dot is the DevTools record icon; QA 1 already puts it on the text line.
  - QA 7 Sources pane Refresh: the pane toolbar uses icon tool buttons like the Elements pane; the word button belongs to tab toolbars.
  - QA 8 rest, QA 13, UX 15 detail headings and headers per tab: a layout redesign across five tabs; no wrong behaviour.
  - QA 9 Editor beside Sources in Resources, Router hooks, Router fallback and leak rows: each needs a new editor target the opener does not have.
  - QA 11 Framework chip in Messaging: replaces a working checkbox; QA 3 is fixed without it.
  - QA 12 two link styles for select links: small; needs a decision on the one style first.
  - QA 14 rest (Store, Resources, Services no-match texts): no wrong text, only a missing Clear button.
  - QA 15 "Go to component": touches labels, tests and docs in many places for a small gain.
  - QA 16 hand-made error notices: a refactor with no visible change except the Retry label.
  - UX 5 theme does not follow DevTools Light on a dark OS: may be Chrome for Testing only; manual check by the user first.
  - UX 6 second part messages before the tab opens: capture starts with the tab by design (memory); the empty text now explains the common case.
  - UX 7 Evaluate without `this.`: a feature, not a fix.
  - UX 8 keyboard edit loses focus and announces the tree: seen on Aurelia 1 only, cause unknown; needs a measurement first.
  - UX 9 counts disagree: the two counts count different things; a wording decision.
  - UX 10, UX 11, UX 22, UX 24 Timeline and Store naming, time formats, duplicate change rows, profiler rounding: consistency work across tabs, no wrong data.
  - UX 12 hide empty plugin sections: plugin content is read only when a section opens; hiding empty ones means reading every plugin on every selection.
  - UX 13 Services container tree size: layout change with a split pane; no wrong behaviour.
  - UX 14 Settings Editor block (greyed field, path printed twice): a redesign of the field this round's per-origin root just changed; worth one design pass, not a quick fix.
  - UX 18 rest (i18n empty row, locales string, Cart twice): plugin-provided content; each needs the plugin adapter changed.
  - UX 21 Aurelia 1 `bindings` field: who sets it is not known yet; hiding it by name would also hide an app's own `bindings`.
  - The reports' "Left out" rows stay left out (no user report, no wrong behaviour).

Not approved and not built: a per-origin editor choice, a toast for Turn on, rewording the panel link, Store state or plugin value date editing, Temporal types, Copy as Markdown, anything that publishes, new manifest permissions, `chrome.debugger`, the JS Self-Profiling API, new dependencies.

## Round 52

Picked on 2026-12-16 (roadmap "Next: round 52"). The round 51 QA did not pass (two open defects); the round 51 changes are archived. Six changes, in this order:

- `round-51-defects`: R51-1 (the panel forgets the per-origin project root and stars after a reload: keep the last origin while the URL read fails, retry every 200 ms up to 2 s) and R51-2 (Elements pane scrolls 8 px sideways at 200 px: the value gives way first, the name shrinks last). Record creations with 20 added users (+2.4 to +3.8 ms): not a defect, the D5 target is the click test and it is met; a watch line in the round 52 QA.
- `v1-edit-focus-and-fields`: UX 8 (Aurelia 1 keyboard edit loses focus; no "Tree updated" for an own edit) and UX 21 (Aurelia 1 `bindings` field; measure, skip by identity only if the framework sets it).
- `settings-editor-root-field`: UX 14 (the detected folder shown as the field value with "From your dev server.", no repeated path or button).
- `empty-and-link-consistency`: QA 14 rest (no-match line and Clear filter in Store, Resources, Messaging messages, Services), QA 12 (component names are plain links; decision taken here), UX 9 (count counts custom elements, attributes apart; decision taken here).
- `timeline-store-consistency`: UX 10 part (Duration header, chip counts follow the filter), UX 11 (Store milliseconds), UX 22 (no `from`/`to` strings beside the typed payload), UX 24 second part (one Profiler number per quantity, measure first).
- `round-52-backlog`: fifth audit Router `starts` map (dropped on end/error), UX 13 (Services container tree fits its rows until the divider moves), UX 7 part ("Did you mean this.X?" hint, history cleared on an origin change).

The Project Owner's decision per open row (one reason each):

- R51-1, R51-2: included first; QA defects of round 51.
- Record creations 20-user cost: not a defect; the target was set on the click test, the extra run matches the developer's own numbers, recording is opt-in.
- UX 8, UX 21: included; Aurelia 1 rows come first while open; both measured before any fix.
- UX 14: included; the root code is settled once R51-1 is fixed, as the round 51 decision asked.
- QA 14 rest, QA 12, UX 9: included; small, and the two decisions the round 51 backlog waited for are taken here.
- UX 10 part, UX 11, UX 22, UX 24 second part: included; numbers that disagree on screen read as wrong data.
- UX 10 rest (Type column and chip renames, folding a navigation's three rows): not picked; the Events hint already names watched changes, folding changes the recorded data shape.
- UX 24 first part ("Reload and record" vs "Reload and profile"): not picked; two different actions on two tabs.
- UX 13, UX 7 part, Router `starts` map: included; each is small and the map is memory.
- UX 7 rest (evaluate without `this.`): not picked; a scope fallback changes what an expression means.
- UX 5 theme on a dark OS: not picked; may be Chrome for Testing only, the user's manual check comes first.
- UX 12 hide empty plugin sections: not picked; it means reading every plugin on every selection (performance first).
- UX 15, QA 8 rest, QA 13 detail heading and header redesign: not picked; a layout redesign across five tabs with no wrong behaviour.
- UX 18 rest (i18n empty row, locales string, Cart twice): not picked; plugin adapter content, low value.
- QA 9 Editor beside Sources in Resources, Router hooks, Router fallback, leak rows: not picked; each needs a new editor target the opener does not have.
- QA 16 hand-made error notices: not picked; a refactor with no visible change except the Retry label.
- QA 5 / UX 19, QA 7, QA 11, QA 15, UX 6 second part: stay as decided in round 51 (no change).
- 1-3 px pane height gap, page buffers after DevTools closes: not picked; both bounded, no user report.
- Pushed `NaN`/`Infinity` as `null`: not picked, reason as in round 51.
- Screen-reader pass (Waiting 6), auto-open DevTools, #85 npm helper, Aurelia 1 leak flake, the "Leave site?" question, Waiting 7 to 10: not picked, reasons as in round 51.

Buildable rows left after round 52: QA 9, QA 16, UX 10 rest, UX 12, UX 15 / QA 8 rest / QA 13, UX 18 rest, UX 7 rest, the pane gap and page buffers.

Not approved and not built: Copy as Markdown (deferred), Store state or plugin value date editing, Temporal types, anything that publishes, new manifest permissions, `chrome.debugger`, the JS Self-Profiling API, new dependencies, an own theme setting.

## Round 53

Picked on 2026-12-16 (roadmap "Next: round 53"). The round 52 QA did not pass (one open defect, R52-1); the round 52 changes are archived (`openspec/changes/archive/2026-12-16-*`). One change:

- `round-52-defects`: R52-1 (the stacked Services container tree is measured while still empty, so the last row is cut and the tree scrolls; Aurelia 1 and 2). Decision: delete the container tree fit (`split-pane` `fit-start`, from `3b1e284e`/`9e6316b7`) instead of repairing it; the requirement "Container tree fits its rows" is removed.

The Project Owner's decision per open row (one reason each):

- R52-1: included first; the round 52 QA defect. Deleted rather than fixed: a reliable measure needs a second observer on the slotted rows and a forced layout per measure, for about two rows of height that one stored drag of the divider also gives (performance first).
- UX 13 (Services container tree sized to its rows): won't do; removed with R52-1, reason as above.
- No Aurelia 1 row is open (UX 8 and UX 21 passed in round 52).
- QA 9 (Editor beside Sources in Resources, Router hooks, Router fallback, leak rows): won't do; each needs a new editor target the opener does not have, and Open in sources already reaches the same code.
- QA 16 (six hand-made error notices to `state-notice`): won't do; a refactor whose only visible change is the Retry label, and each Retry already has a visible name.
- UX 10 rest (Type column and chip renames, folding a navigation's three rows): won't do; the Events hint names watched changes, and folding changes the recorded data shape.
- UX 12 (hide empty plugin sections): won't do; it means reading every plugin on every selection (performance first).
- UX 15 / QA 8 rest / QA 13 (detail heading and header redesign across five tabs): won't do; a layout redesign with no wrong behaviour.
- UX 18 rest (i18n empty row, locales string, Cart twice): won't do; plugin adapter text, and "Cart twice" is the fixture's own wording.
- UX 7 rest (evaluate without `this.`): won't do; a scope fallback changes what an expression means, and the round 52 hint covers the common case.
- 1-3 px pane height gap, page buffers after DevTools closes: won't do; both bounded, no user report, no measured cost.
- UX 5 theme on a dark OS: not buildable, waits on the user's manual check in branded Chrome.
- QA 5 / UX 19, QA 7, QA 11, QA 15, UX 6 second part: stay as decided in round 51 (no change).
- Pushed `NaN`/`Infinity` as `null`, screen-reader pass (Waiting 6), auto-open DevTools, #85 npm helper, the Aurelia 1 leak flake, the "Leave site?" question, Waiting 7 to 10: not picked, reasons as in round 51 (waiting on the user, on Chrome, or ruled out by "local only").

Buildable rows left after round 53: none. Every approved row is built, closed as won't do above, or waits on the user or on Chrome.

Not approved and not built: Copy as Markdown (deferred), Store state or plugin value date editing, Temporal types, anything that publishes, new manifest permissions, `chrome.debugger`, the JS Self-Profiling API, new dependencies, an own theme setting.

## Round 54

Picked on 2026-12-16 (roadmap "Next: round 54"). The round 53 QA passed; `round-52-defects` is archived. The user asked for both rows (2026-12-16: "@observable and @autoinject for Aurelia1 are key feature that hould be build, plan next round with both"). Two changes, in this order:

- `v1-autoinject`: Aurelia 1 `@autoinject`, parameter decorators and classes with only `design:paramtypes` metadata list their dependencies in every v1 DI view. Measure first (the hook most likely lists `@autoinject` already, since it sets `inject` at decoration); fix the metadata-only gap in `v1InjectKeys`; v1 fixture `profile-card` in tsc output shape.
- `observable-properties`: an `@observable` is a normal editable Properties row under its public name, Aurelia 1 and 2 (the v2 class form leaves Computed). Measure first where the v1 one shows today (most likely Computed). Both fixtures' `profile-card` gain `@observable step`.

The Project Owner's decision per row (one reason each):

- User test note "Observable wird nicht angezeigt in properties -> Ansonsten vilt eigener Beriech wie für bindables": included as `observable-properties`; under Properties, no own section, because the rows behave like properties and a section adds UI with no behaviour (the user named it only as the alternative).
- @autoinject on Aurelia 1: included as `v1-autoinject`; the user's pick.
- Separate Observables section: won't do, reason above.
- `design:paramtypes` on Aurelia 2: won't do; Aurelia 2 has no `@autoinject` and does not read it.
- Legacy hook method `getDependencies` (reads `Type.inject` directly; no view calls it): won't do; deleting or fixing it changes nothing a user sees.
- Everything closed or waiting in round 53: unchanged, reasons as in round 53.

QA plan: as in the roadmap "Next: round 54" (full suite once; Aurelia 1 specs three times; the two profiler specs on both fixtures; `HOOK_MEASURE` A/B against `03a0ca27` for the component info read; hook and pre-hook sizes; `openspec validate --all --strict`; no soak).

Manual checklist for the user (branded Chrome; a real TypeScript Aurelia 1 app if at hand, else the v1 fixture `/?profile`, Show profile card):

1. An `@observable` shows under Properties, not under Computed; editing it updates the page and runs its `Changed` handler (fixture: `stepChanges` goes up by one).
2. Aurelia 2: a field `@observable` under Properties; a class-level `@observable('name')`, if your app has one, under Properties and not under Computed.
3. An `@autoinject` component lists its constructor dependencies under Dependency injection with the answering container; a `@lazy(...)` parameter reads `Lazy.of(<name>)`; Show in Services selects the registration.
4. A TypeScript class with only `@customElement` and constructor parameters (no `@autoinject`) lists those dependencies too.
5. The Elements pane and the Sources pane show the same dependencies and the same `@observable` row for that component.

Buildable rows left after round 54: none known. Both user rows are planned; every other row is closed or waits on the user or on Chrome (round 53).

## Round 55

Picked on 2026-12-16 (roadmap "Next: round 55"). The round 54 QA passed and both changes are archived; the manual walkthrough of 2026-12-16 raised findings A-I and the user decided "plan findings A-I in next round". Three changes, in this order:

1. `inspector-walkthrough-fixes` (A, B, C, D): one values read after a successful edit; function values read `function <name>`; Definition "Dependencies" renamed "Registered resources"; Elements pane links select the host in Elements while following. Built (round 55 developer): A, B, C and D with unit and real-DevTools e2e on both fixtures (headless only so far; checklist 1-4 are the branded-Chrome checks). Measurement changed D: `getComponentHost` answers a containerless component's first element, so the pane uses a new hook lookup `getHostElement` that answers only an own host (design Results).
2. `services-filter-fixes` (E, I): Resources › Show in Services selects the resource's registration (pinned, with one line); the hidden count leaves resource rows out; the empty-filter message sits under the header; every container count follows the text filter. Built (round 55 developer) with unit and real-DevTools e2e (headless only so far; checklist 5-6 are the branded-Chrome checks). Measurements (design Results): the registration is `au:resource:custom-element:local-tag`, so Resources builds that name; the hidden 12 were framework rows, so the header needed no change; `ownNames` carries only app and framework names (1.7 KB on v2 instead of 5.1 KB with resources). A component that registers only resources keeps the old fallback (nearest container, "<component> has no own registrations").
3. `creation-recording-clarity` (F, G, H): Memory reads "Stop" while recording; the first creation of each kind is sampled and chips read "Views 1 of 4"; framework frames recognised after measuring both fixtures, "Framework (<area>)" cells, a creator line, Editor only on app frames. Built (round 55 developer) with unit and real-DevTools e2e on both fixtures (headless only so far; checklist 7-10 are the branded-Chrome checks). Measurement (design Results): the v2 production build and the v1 bundle are one file each, and the Vite deps chunks name no package, so after Stop the panel maps each distinct frame position once through the page's source maps (52-60 positions per recording, limit 2000) and classifies and names the area from the original file. No v1 stack has an app frame, so v1 shows only Framework cells with hiding on. The flame graph now appears only after the recording is read and mapped, so the totals above it are never stale.

The Project Owner's decision per finding (one reason each):

- A, edited row only: included; one `getPropertySnapshot` read after a successful write reuses `refreshSelectedValues` and costs one eval per edit.
- B, function as `{}`: included; the hook sends the function's preview text, the form the formatter already uses elsewhere.
- C, "Dependencies: 0" next to two injected services: included as a rename to "Registered resources"; the count is right, the name collides.
- D, pane and Elements disagree: included; links select the host through `inspect()` while Follow is on; Follow off, containerless targets and the Sources pane keep the in-pane behaviour, because there the pane is meant to stand alone.
- E, Show in Services from Resources selects nothing: included; the target is pinned and selected with one line, the smallest behaviour that shows it without a new Resources chip in Services.
- F, Memory button label: included; "Stop" as in Timeline and Profiler.
- G, "No views sampled" with 4 views created: included; sampling starts at the first creation of each kind (same rate and caps) and chips show sampled of created.
- H, framework-only stacks: included, measure first; detection by URL and, for one-file bundles, by the source map the panel already reads; no detection by function name.
- I, empty message at the bottom and counts that ignore the text: included; the message moves under the header and the hook sends names per container so every count follows the filter.

Not built: a Resources category in Services; a full re-read or polling after an edit; links that select in Elements while Follow is off; function source previews; keeping every creation's stack; framework detection by function name. Everything closed or waiting in round 54: unchanged.

QA plan: as in the roadmap "Next: round 55" (full suite once; Aurelia 1 specs three times plus the touched inspector, pane-links, Services, Resources and Memory creation specs on both fixtures; `HOOK_MEASURE` A/B against `7ff29e79` for a creation recording and `listContainers`; hook and pre-hook sizes; `openspec validate --all --strict`; no soak).

Manual checklist for the user (branded Chrome; v2 fixture on 5173, v1 fixture on 4181, `/?profile`, Show profile card):

1. A: select `profile-card`, edit `step` to 5 in the panel: `stepChanges` goes up at once, without selecting again; the same in the Elements pane; both fixtures.
2. B: v1 `profile-card` › `getApi` reads as a function, not `{}`.
3. C: Internals › Definition shows "Registered resources" (v1 `service-scope`: 1, title `local-tag`); no "Dependencies" row there.
4. D: in the Elements pane with Follow on, activate an owner, child or Data flow link: Elements selects that component's host and the pane follows; the next Elements click behaves normally. With Follow off the link stays in the pane and Elements does not move. A containerless target (`plain-note`, both fixtures) shows in the pane. On v1 the Scope chain link "Select app view-model" selects `<body>` (where the app started) and the pane shows `app`. The Sources pane (during a pause) still shows links in the pane.
5. E: v2 Resources › `local-tag` › Show in Services: Services selects `service-scope` with `local-tag` selected and the line "local-tag is a resource; shown because you came from Resources."; the selected row is `au:resource:custom-element:local-tag`; selecting another container drops it; Resources › `user-card` › Show in Services selects its row in the Root container the same way.
6. I: type `zzz` in Filter services: the message and Clear filter sit right under the header; every container in the tree reads 0 services; a real text (for example `auth`) gives matching counts per container; both fixtures. Narrow the list pane to about 200 px: the message still sits under the header with no gap (not checked headless).
7. F: Memory › Record creations reads "■ Stop" while recording, "Record creations" after.
8. G: record while showing the profile card: chips read "<kind> <sampled> of <created>", every kind with creations has at least one sample, and no chip says "No … sampled" while the summary counts creations.
9. H: with Hide framework frames on (default), the graph shows only app frames and "Framework (<area>)" cells on both fixtures (on v1 only Framework cells: its repeat renders in a microtask); a selected frame names its creator; "Open in editor" never shows on a framework frame, and a Framework cell has no Sources or Editor. On the 5173 dev server, check that frames from `node_modules/.vite/deps` read as "Framework (templating)" or similar, not plain "Framework" (the area comes from the deps chunk's source map; headless it was checked only on the preview builds).
10. With your own Aurelia app (dev server and production build if at hand): H again; note any framework frame that still shows.

Round 55 QA (2026-12-16): PASSED (roadmap status line). Open, low: the Aurelia 2 Services tab once listed no container at all (" · 0 services", empty tree, no error) when opened right after the page loaded, in 2 of about 90 `services-edit-devtools` setups on 4192 (1 in the Aurelia 1 specs three times, 1 in 10 repeated Aurelia 2 runs; 0 in the full suite and in 5 more repeats). The tab reads the containers once when shown and the 2 s poll reads only registrations, so the empty tree stays until Refresh or a tree change. Not a round 55 regression as far as measured (the read path is unchanged; only the `ownNames` payload is new); the spec is unchanged so the miss stays visible.

Buildable rows left after round 55: none known. All nine walkthrough findings are planned; every other row is closed or waits on the user or on Chrome (round 54).

## Post-RC1

Feature ideas, valuable but not needed for RC1. Not built in round 22; a
later round picks from here. Each row says why rounds 26 to 43 did not pick it (earlier rounds' reasons are in git history). Numbers are the rows of `closeout-round-22.md`. After round 25 no Aurelia 1 row is open: what stays in the guide's "Aurelia 1 differences" is what Aurelia 1 has no concept for (architecture R16-5).

- #77 rest: same-URL frames, `about:blank`/`srcdoc` frames, merged multi-frame tree (the parts of #77 that round 32 `iframe-gaps` does not build). Round 32: not picked, same-URL frames need a frame id, which `inspectedWindow.eval` lacks without `chrome.debugger`; blank frames need content scripts in every blank frame of every page (`match_origin_as_fallback`), a memory and start cost on all sites for a rare embedding; the merged tree is L and breaks the one-frame contract (R6-6); the guide keeps the three limits; not built (recorded default, 2026-12-11); proposed for closing (burn-down (c)). Round 33: not picked, none of the three parts fits the constraints or the round. Round 33 review: same-URL frames not implementable within the constraints (`inspectedWindow.eval` addresses frames only by `frameURL`; a frame id needs `chrome.debugger` or two new permissions; a relay into the frame's hook is L); `about:blank`/`srcdoc` not implementable meaningfully (`match_origin_as_fallback` raises `minimum_chrome_version` to 119, runs three content scripts in every blank frame, and those frames still hit the same-URL limit); the merged multi-frame tree implementable but L, replacing the one-frame contract (R6-6), not planned, user decision (ASK USER 7). Stays open; the guide keeps the limits. Round 34: not picked, same-URL frames not implementable within the constraints (a frame id needs `chrome.debugger` or two new permissions); `about:blank`/`srcdoc` not implementable meaningfully (raises `minimum_chrome_version`, still URL-addressed); the merged multi-frame tree implementable (L) but waits on the user (round 34 ASK USER 3). Stays open. Round 35: not picked, the merged tree is not approved to build (user, round 35); same-URL and blank frames are not implementable within the constraints. Stays open. Round 36: not picked, the merged tree is not approved to build (user, round 36); same-URL and blank frames are not implementable within the constraints. Stays open. Round 37: not picked, the merged tree is not approved to build (user, round 37); same-URL and blank frames are not implementable within the constraints. Stays open. Round 38: not picked, the merged tree is not approved to build (user, round 38); same-URL and blank frames are not implementable within the constraints. Stays open. Round 39: not picked, the merged tree is not approved to build (user, round 39); same-URL and blank frames are not implementable within the constraints. Round 40: not picked, the merged tree is not approved to build (user, round 40); same-URL and blank frames are not implementable within the constraints. Round 42 `merged-frame-tree` (item 4; user: "Merged tree only", 2026-12-14): the merged multi-frame tree is built for frames with distinct URLs, replacing the Frame select and R6-6. Same-URL frames and `about:blank`/`srcdoc` frames: closed as not buildable (user decision, 2026-12-14); they stay documented limits in the guide. The row closes when the item passes QA. Round 42 build (2026-12-14, `220080b1`..`f1384888`): built; the eval-count and `HOOK_MEASURE` A/B against `fe157ce1` is left for QA. Round 42 QA: not passed, two defects in the merged tree (a reload loses the restored `user-card` selection 4 in 30; the Elements pane shows no component in a same-origin iframe that DevTools tracks at its `pushState` URL). Round 43 `round-42-leftovers` (items (a), (b), (e)): fixes both, measures evals per tree read and tree read time against `fe157ce1`, then archives `merged-frame-tree`; the row closes with that archive. Round 43: both defects fixed (ddbd9908, dd9ae115), no extra eval per tree read against `fe157ce1`. Closed 2026-12-14 (round 43, archived in da936e54).
- #84 Reactivity graph zoom and pan, a graph across components, fewer crossings. Round 26: not picked, low value. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, low value. Round 29: not picked, low value. Round 30: not picked, low value, M. Round 31: not picked, low value, M-L; buildable, round 32 candidate as its one L. Round 32: not picked, superseded: the graph was removed in `data-flow-chains` (`f2b2adf6`, 2026-12-06) and Data flow hops already cross components; not built (recorded default, 2026-12-11); proposed for closing (burn-down (c)). Round 33: not picked, superseded. Round 33 review: not implementable as written; there is no graph since `f2b2adf6` and Data flow hops already cross components; a new graph view would be a new L feature reversing that decision. Close as superseded unless the user asks for a new graph (stays open until the user says close). Round 34: not picked, superseded (no graph since `f2b2adf6`); stays open until the user says close (round 34 ASK USER 8). Round 35: not picked, not approved to build (user, round 35); superseded, stays open until the user says close. Round 36: not picked, not approved to build (user, round 36); superseded, stays open until the user says close. Round 37: not picked, not approved to build (user, round 37); superseded, stays open until the user says close. Round 38: not picked, not approved to build (user, round 38); stays open until the user says close. Round 39: not picked, not approved to build (user, round 39); stays open until the user says close. Round 40: not picked, not approved to build (user, round 40); stays open until the user says close. Round 42: closed as superseded (user decision "Close as superseded", 2026-12-14): there is no graph since `f2b2adf6` and Data flow hops already cross components; nothing is built. Closed 2026-12-14.
- #85 rest: editing plugin values, plugin Timeline layers, npm helper (the parts of #85 that round 34 `plugin-extras-a` does not build). Round 34: not picked, editing plugin values (M) and plugin Timeline layers (M) each need a new contract method and no plugin author has asked; they wait on the user (round 34 ASK USER 2). The npm helper means publishing to npm, which "local only" rules out. Round 35: not picked, plugin value editing and plugin Timeline layers are not approved to build (user, round 35); the npm helper stays ruled out by "local only". Round 36: not picked, plugin value editing and plugin Timeline layers are not approved to build (user, round 36); the npm helper stays ruled out by "local only". Round 37: not picked, plugin value editing and plugin Timeline layers are not approved to build (user, round 37); the npm helper stays ruled out by "local only". Round 38: not picked, plugin value editing and plugin Timeline layers are not approved to build (user, round 38); the npm helper stays ruled out by "local only". Round 39: not picked, plugin value editing and plugin Timeline layers are not approved to build (user, round 39); the npm helper stays ruled out by "local only". Round 40: not picked, plugin value editing and plugin Timeline layers are not approved to build (user, round 40); the npm helper stays ruled out by "local only". Round 42 `plugin-extras-b` (item 2; user, 2026-12-14): plugin value editing (`onEdit`) and plugin Timeline layers (`timeline(record)`) are built; the npm helper stays ruled out by "local only" and is not built. The row closes for the two built parts when the item passes QA; the npm helper part stays open. Round 42 QA: value editing and the Plugins layer passed on both fixtures. Round 43 `round-42-leftovers` (group 6): the two built parts close when `plugin-extras-b` is archived; the idle and Timeline cost (tasks 1.1, 5.2) cite the round 42 QA A/B against `fe157ce1`. The npm helper part stays open: not approved to build (user, round 43) and ruled out by "local only". Round 43: plugin value editing and plugin Timeline layers closed 2026-12-14 (round 43, archived in 77e4d998); the npm helper part stays open. Round 44: not picked, user bugs first (npm helper part). Round 45: not picked (npm helper part); publishing stays out, and a helper that is not published reaches no plugin author: the plugin page already documents the contract. Stays open until the user approves publishing.
- #101 JetBrains Toolbox (`jetbrains://`) preset. Round 26: not picked, waits on the JetBrains check (Waiting 1). Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, waits on the JetBrains check (Waiting 1). Round 29: not picked, waits on the JetBrains check (Waiting 1). Round 30: not picked, waits on the JetBrains check (Waiting 1). Round 31: not picked, waits on the JetBrains check (Waiting 1); burn-down (b). Round 32: not picked, waits on the JetBrains check (Waiting 1); burn-down (b). Round 33: not picked, still waits on the JetBrains check (Waiting 1); blocked on the user. Round 34: not picked, blocked on the JetBrains check (Waiting 1). Round 35: not picked, blocked on the JetBrains check (Waiting 1). Round 36: not picked, blocked on the JetBrains check (Waiting 1). Round 37: not picked, blocked on the JetBrains check (Waiting 1). Round 38: not picked, blocked on the JetBrains check with "Allow unsigned requests" off (Waiting 1; the setting-on statuses were observed in round 38). Round 39: not picked, blocked on the JetBrains check with "Allow unsigned requests" off (Waiting 1). Round 40: not picked, blocked on the JetBrains check with "Allow unsigned requests" off (Waiting 1). Round 42: not picked, blocked on the JetBrains check with "Allow unsigned requests" off (Waiting 1). Round 43: not picked, blocked on the JetBrains check with "Allow unsigned requests" off (Waiting 1). Round 44: not picked, user bugs first. Round 45 `jetbrains-open-fix` (user: "fix it", 2026-12-14): picked; the JetBrains preset falls back to the `jetbrains://…/navigate/reference` link when the IDE has no `/api/file` (WebStorm 2026.3 without the "IDE Remote Control" plugin), so no separate preset is added. Closes when the item passes QA and the user confirms the open in the real IDE. Round 45 build: built (tool host from `CopyTBXReferenceAction.IDE_TAGS`, 0-based line and column from `LogicalPosition`, project = the root folder name); verified only with stubs, the real open is checklist (a) and (b). Done 2026-12-15: the user confirmed Open in editor works in WebStorm ("open in webstorm works"; it opened directly, with no Chrome prompt). WebStorm 2026.3 there has no "IDE Remote Control" plugin, so the file went through the `jetbrains://` fallback; Chrome showed no prompt, most likely because "always allow" was chosen earlier for that site. Closed.
- (leak-check-recheck build, 2026-12-07) Under parallel load (4 workers) the Aurelia 1 route round trip of Check for leaks still reports 2-5 in 100 removed components with no reason; they stay through 25 rounds and 15 s of waits and go only in a memory-reducing collection (heap snapshot). Documented in the guide as a limit; the suite runs on one worker. If a later Chrome offers a memory-reducing collection without `chrome.debugger`, use it in `LEAK_FINISH`. Round 25: not picked, waits on Chrome (round 24 QA: failed once, 20/20 and 24/24 on rerun). Round 26: not picked, waits on Chrome (a memory-reducing collection without `chrome.debugger`). Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, waits on Chrome (a memory-reducing collection without `chrome.debugger`). Round 29: not picked, waits on Chrome (a memory-reducing collection without `chrome.debugger`). Round 30: not picked, waits on Chrome (a memory-reducing collection without `chrome.debugger`). Round 31: not picked, waits on Chrome (a memory-reducing collection without `chrome.debugger`); burn-down (c): proposed to move to "Waiting". Round 32: not picked, waits on Chrome (a memory-reducing collection without `chrome.debugger`); round 32 item 1 removes another cause of false leaks, not this one; burn-down (c): proposed to move to "Waiting". Round 33: not picked, waits on Chrome. Round 33 review: not implementable; a memory-reducing collection is available to extensions only through `chrome.debugger`, which is excluded. Stays a guide limit; proposed to move to "Waiting" (a memory-reducing GC API for extensions). Round 33 item 0 (a) checks whether the round 32 Aurelia 2 report is the same case. Round 34: not picked, not implementable without `chrome.debugger` (a memory-reducing collection); proposed for "Waiting" (a memory-reducing GC API for extensions); stays open (round 34 ASK USER 8). Round 35: not picked, not implementable without `chrome.debugger`; waits on Chrome. Stays open. Round 36: not picked, not implementable without `chrome.debugger`; waits on Chrome. Stays open. Round 37: not picked, not implementable without `chrome.debugger`; waits on Chrome. Stays open. Round 38: not picked, not implementable without `chrome.debugger`; waits on Chrome. Stays open. Round 39: not picked, not implementable without `chrome.debugger`; waits on Chrome. Round 40: not picked, not implementable without `chrome.debugger`; waits on Chrome. Round 42: not picked, not implementable without `chrome.debugger`; waits on Chrome. Round 43: not picked, not implementable without `chrome.debugger`; waits on Chrome. Round 44: not picked, user bugs first. Round 45: not picked, not implementable without `chrome.debugger`; waits on Chrome.
- (store-listing-and-privacy build, 2026-12-08) `host_permissions` stay `file:///*`, `http://*/*`, `https://*/*`. The content scripts already match `<all_urls>`; the explicit hosts serve the source-map and workspace-file reads from the inspected page and the IDE request on localhost. Narrowing them (for example to localhost plus optional host permissions asked per site) needs an ASK USER and a check that Open in Sources still finds sources on other hosts. Round 25: not picked, needs an ASK USER first; no user report asks for narrower hosts. Round 26: not picked, the user kept them (recorded default, 2026-12-08); no user report asks for narrower hosts. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, the user kept them (recorded default, 2026-12-08); no user report asks for narrower hosts. Round 29: not picked, the user kept them (recorded default, 2026-12-08); no user report asks for narrower hosts. Round 30: not picked, the user kept them (recorded default, 2026-12-08); no user report asks for narrower hosts. Round 31: not picked, the user kept them (recorded default, 2026-12-08); burn-down (c): proposed for closing. Round 32: not picked, the user kept them (recorded default, 2026-12-08); burn-down (c): proposed for closing. Round 33: not picked, no visible gain. Round 33 review: implementable (M) with `http://localhost/*`, `http://127.0.0.1/*` and `optional_host_permissions`, but the content scripts match `<all_urls>`, so the install warning stays the same and every source-map read of another origin gains a prompt. Default: keep as is and close the row; user decision (ASK USER 6). Round 34: not picked, no visible gain (the install warning stays while the content scripts match all sites); waits on the user (round 34 ASK USER 1). Round 35: not picked, narrower host permissions are not approved to build (user, round 35). Round 36: not picked, narrower host permissions are not approved to build (user, round 36). Round 37: not picked, narrower host permissions are not approved to build (user, round 37). Round 38: not picked, narrower host permissions are not approved to build (user, round 38). Round 39: not picked, narrower host permissions are not approved to build (user, round 39). Round 40: not picked, narrower host permissions are not approved to build (user, round 40). Round 42 `optional-host-permissions` (item 3; user: "Build it", 2026-12-14): `http://localhost/*` and `http://127.0.0.1/*` stay required, `file:///*`, `http://*/*` and `https://*/*` move to `optional_host_permissions`, asked per origin from Open in Sources and Open in editor, with notices for declined access and an e2e on a non-local host after a grant. Closes when the item passes QA. Round 42 result (developer, 2026-12-14): the manifest split, the listing, privacy and decision R42-3 and the e2e `site-access-devtools` on `aurelia.test` are built. The spike found that Chrome counts the content scripts' `<all_urls>` match as site access for the extension pages: a map on `http://aurelia.test` loads with no optional permission granted, so the per-site request and its notices are not built (they would show Chrome's prompt with no effect); see the row below. Round 43: closed, kept as built (user, 2026-12-14: "keep host permissions as built"; architecture R42-3): `http://localhost/*` and `http://127.0.0.1/*` required, `file:///*`, `http://*/*` and `https://*/*` optional, no prompt flow, no notices. `optional-host-permissions` is archived in round 43 with tasks 3.x and 4.x closed as not built by user decision. Closed 2026-12-14.
- (optional-host-permissions, 2026-12-14) Per-site `chrome.permissions.request` from Open in Sources / Open in editor and the declined and CDN notices (design D2-D5) are not built: Chrome already grants the extension pages read access to every site the content scripts match, so a request would gate nothing (spike in `openspec/changes/optional-host-permissions/design.md`, Results). A trusted click in the panel is accepted as a gesture; no headless grant method worked (developerPrivate, seeded preference). Project Owner decision: keep the reserved `optional_host_permissions` list (user answer, current state), drop it (the release-packaging rule "a permission no code uses SHALL be removed"), or build the prompt anyway for a future Chrome that stops counting content-script hosts. Open. Round 43: closed, not built by user decision (user, 2026-12-14: "keep host permissions as built"; the host-permission prompt is not approved): the reserved `optional_host_permissions` list stays, no `chrome.permissions.request`, no notices; reason as in the spike (Chrome counts the content scripts' hosts as site access, so a request would gate nothing). Closed 2026-12-14.
- (round-23-leftovers build, 2026-12-08) Defect 1 (`broken-widget` row missing in 3-5 of 25 fresh panels) did not reproduce on the build machine: 0 of 125 Aurelia 2 panels and 0 of 5 Aurelia 1 panels; round 24 QA 0 of 25 and 0 of 5. The panel-side refresh shipped (the Components tab reads the tree again when an error names a component without a row). Watch: `failed-activation-row-devtools.spec.ts` in the round 25 QA run; if it still misses a row, log `getComponentTreeV2()` and the tree-changed count it prints and look inside the hook's tree observer. Round 25: not picked, nothing to fix while it does not reproduce; the watch stays. Round 25 QA: 0 of 30 for `broken-widget`; two Aurelia 1 tests once waited in vain for a component row (`counter` after the panel opened, `message-log` after a router link) and passed every rerun (3/3, 15/15); watch these too. Round 26: not picked, nothing to fix while it does not reproduce; the watch stays in the round 26 full suite. The Aurelia 1 missing-row symptom of the round 25 QA is round 26 item 0 `round-25-leftovers`. Round 26 item 0 (2026-12-08): 0 missing rows in 126 fresh Aurelia 1 panels (75 plain: 25 opened on /about, 25 with the about link clicked as the panel opened, 25 opened after the link; 51 more at 4x CPU throttling), so no product change. `v1-row-flake-devtools.spec.ts` (`ROW_LOOP=1`) repeats the count, and the e2e row waits (`e2e/helpers/row-wait.ts`) now print the hook tree, app versions and tree-changed count when a row never comes. Watch: the round 26 full suite; a miss now names whether the hook had the id. Round 26 QA: 1 Aurelia 1 miss in 150, the hook had all 28 components and the panel none, with 0 tree-changed. Round 27: item 0 `round-26-leftovers` (a) gives the first tree read on open the navigation retry; the watch stays in the round 27 full suite. Round 28: not picked, round 27 QA showed neither watch (0 of 25 and 0 of 5); the watch stays in the round 28 full suite. Round 29: not picked, round 28 QA showed neither watch; the watch stays in the round 29 full suite. Round 30: not picked, round 29 QA showed neither watch; the watch stays in the round 30 full suite. Round 31: not picked, round 30 QA showed neither watch; the watch stays in the round 31 full suite; burn-down (d): close after the round 31 QA if it stays silent. Round 32: not picked, the round 31 QA showed neither watch; the watch stays in the round 32 full suite; burn-down (d): close if the user agrees. Round 33: not picked, a watch; the round 32 QA showed neither watch; it stays in the round 33 full suite. Round 34: not picked, a watch; the round 33 QA showed neither watch; it stays in the round 34 full suite. Round 35: not picked, a watch; the round 34 QA showed neither watch; it stays in the round 35 full suite. Round 36: not picked, a watch; the round 35 QA showed neither watch; it stays in the round 36 full suite. Round 37: not picked, a watch; the round 36 QA showed neither watch; it stays in the round 37 full suite. Round 38: not picked, a watch; the round 37 QA showed neither watch; it stays in the next full suite. Round 39: not picked, a watch; the round 38 QA showed neither watch; it stays in the next full suite. Round 40: not picked, a watch; the round 39 QA showed neither watch; it stays in the next full suite. Round 42: not picked, a watch; the round 40 QA showed neither watch; it stays in the next full suite. Round 43: not picked, a watch; the round 42 QA showed neither watch; it stays in the next full suite. Round 44: not picked, user bugs first. Round 45 `round-45-backlog`: picked as a QA record; the round 45 full suite counts missed rows on both fixtures. If it is silent again, closing is proposed to the user (silent since round 27). Closed by the user on 2026-12-15: 0 missed rows in the round 45 QA (full suite and the Aurelia 1 specs three times) and none since round 27.
- (parity research 2026-12-17, gap 1) **Agent tools through the Chrome DevTools third-party tools API.** Missing, M. A self-removing MAIN-world content script answers tool discovery and loads `build/hook.js` lazily; tools wrap the existing serializers (`tree.ts`, `di-snapshot.ts`, `reactivity.ts`, `errors.ts`). No new permission, but an all-sites MAIN-world script and an experimental API (chrome-devtools-mcp 0.25.0+ with `--categoryExperimentalThirdParty`). Before any plan: verify the API names (`devtoolstooldiscovery`, `respondWith`, `ToolGroup`) against a Chrome release; values pass through `sanitize.ts`, which does no secret redaction, so tools must apply `hide-secrets`; closing DevTools tears down hook state the tools rely on. Zero-cost option today (research (b) route d): chrome-devtools-mcp or Playwright MCP evaluates `build/hook.js` and calls `__AURELIA_DEVTOOLS_GLOBAL_HOOK__`, no extension change. Routes with a service-worker WebSocket (`scripting`, Chrome 116) or native messaging (`nativeMessaging`) need new permissions: ASK USER, not planned; WebMCP is too early. Round 57: not picked, ASK USER 1. Round 58 `agent-tools` (item 3; user: "1 - try it", 2026-12-17): API names verified 2026-12-18 against the Chrome docs (see "## Round 58"); a read-only first slice (component tree, component state by id, Timeline rows) answers discovery from the installed page hook, with default secret keys masked; no new content script. The row stays open for edit tools and the all-sites reach (`web_accessible_resources`, a user decision). Round 59 `round-58-leftovers`: the tools follow the user's Hide values pattern. Checked in round 102: the edit tools are built, `aurelia_set_property` in round 63 and `aurelia_act` in 96/8 (da1a2d82). Tools on every site without DevTools stay not built (user, A1 no).
- (parity research 2026-12-17, gap 3) **Overview page**: versions, plugins, dev or production build, and why a tab is hidden. Partial (the toolbar shows version and frame), S. Round 57: not picked, no user has asked. Round 63 `overview-tab`: picked, the user asked on 2026-12-18 (decision C); one card per app with version, root, router, store, plugins and component counts. Closes when the item passes QA. Closed: built in round 63 and made new in round 94 (`overview-page`, archived).
- (parity research 2026-12-17, gap 4) **Command palette** (Ctrl/Cmd+K) over `src/shared/shortcuts.ts`. Missing, M. Round 57: not picked, no user report and the shortcuts cover the frequent actions. Round 60 `command-palette` (item 2): picked, panel only, tabs, panel actions and loaded component rows. Built: Ctrl+K / Cmd+K (verified in real DevTools on both fixtures), commits 727951e7 and 640ac95b. Closes when the item passes QA. Closed: the QA of round 60 passed.
- (parity research 2026-12-17, gap 6; Effect UI "stop-recording rules") **Persistent exclude rules** for Timeline and Messaging by event name, component or channel, enforced in the hook before the buffer, with chips that add a rule. Partial (per-layer recording is saved, `PREF_TIMELINE_LAYERS_OFF`), S. Round 57: not picked, it touches the recording path round 57 item 1 changes; first candidate for round 58. Round 58: not picked, the user decisions of round 57 went first. Round 59 `exclude-rules` (item 2): picked; event, component and message rules applied in the hook before the buffer. Closes when the item passes QA. Closed 2026-12-18 (round 59 QA fixes `668457e0`, archived in `eea83f81`).
- (parity research 2026-12-17, gap 7) **Old → new value per update** in Recent updates and the tree badge. Partial (target ← expression, and from round 57 the cause), M; costs a copied or held value per recorded write. Round 57: not picked, after item 1. Round 58: not picked, the user decisions of round 57 went first. Round 59 `update-values` (item 3): picked, measure first (raw values held weakly or previews at write). Closes when the item passes QA. Closed 2026-12-18 (round 59 QA fixes `668457e0`, archived in `eea83f81`).
- (parity research 2026-12-17, gap 8) **Warnings attributed to components** with a per-component warning badge. **BUILT round 68 (`component-warning-badges`)**: an amber "N warnings" badge on the Components row from the warnings the Timeline recorded (pulled on attach, pushed rows, dropped on Timeline Clear and navigation); capturing warnings while not recording is the open ASK USER 1 of round 68. Partial (source site and dedup exist, `timeline.ts` `recordWarning`), M; warnings are captured only while the Timeline records. Round 57: not picked. Round 60: not picked, hook-side and the hook is at its byte bar; warnings caused by a recorded event already link to it through "Caused by"; next: measure how many fixture warnings carry an owner once `hook-headroom` freed bytes. Round 61: built as `warning-owners` (a Warning row names the custom element whose lifecycle or event handler runs when it is printed, also with the Events layer off; on the fixtures only Warn twice warns, and its row names `app` on both). Not built: the per-component badge, since warnings exist only while recording, the Timeline Component column groups them, and a badge needs its own count channel; warnings printed after an `await` or a timer name no component (needs `AsyncContext`, Waiting 10).
- (parity research 2026-12-17, gap 9) **Performance track entry → panel.** Partial (the "Aurelia" track group exists, `performance-track.ts`), M. Verify first whether Chrome offers extensions a reveal hook for track entries. Round 57: not picked. Round 88: Chrome offers extensions no such hook; the research of 2026-12-23 found only an undocumented argument, which our spec rules out. Waits for Chrome.
- (parity research 2026-12-17, gap 11) **SSR / hydration inspection.** Missing, M; needs a server-rendered fixture first. Round 57: not picked. Closed: built without a server-rendered fixture. An app made by `hydrate()` is found and marked (4b88a9ad), and Definition says whether a component took over server HTML (2dae2c23).
- (parity research 2026-12-17, gap 12) **Component-state time travel** (store-like replay of view-model state). Missing, L; snapshots per change cost memory. Round 57: not picked. Round 61: not picked, L, page memory per change, the restore path would not fit the hook bytes left, and the Store already travels store state.
- (round 57 spike gaps 6 and 8; Effect UI "lifecycle entries with causes") **Update causes, part 2**: the cause on profiler activities, lifecycle entries, `tree-changed`, store actions and the Messaging log, and a per-binding carry (`handleChange`) for writes in a later task. M. Round 57: not picked, item 1 builds the cause model first. Round 60: not picked, hook-side, waits for `hook-headroom`. Round 61: the Messaging log and store action parts built as `log-causes` (Messaging and Store details show "Caused by" linking to the Timeline row, both fixtures, +104 hook bytes); profiler activities, lifecycle entries, `tree-changed` and the per-binding carry not built (own interaction start, no user-facing reader, needs `AsyncContext`). Round 68 `messaging-owner-and-causes`: BUILT for Profiler activities ("Caused by" above the waterfall, +65 hook bytes) and Components track entries (a `cause` property). Still not built: `tree-changed` (nothing reads it) and the per-binding carry (needs `AsyncContext`, Waiting 10).
- (round 60, 2026-12-18) **Hook headroom.** `build/hook.js` is 249,715 of 249,800 bytes, so every hook-side row is blocked. Measure bytes per module, cut at least 3 KB without behaviour change, and make the build fail above the hook and pre-hook bars. S-M. Round 60 `hook-headroom` (item 1): built. `hook.js` is 246,667 bytes (3,048 freed, 3,133 under the bar), `prehook.js` 3,714; the production build now fails above either bar. Closes when the item passes QA. Closed: the QA of round 60 passed.

## Manual walkthrough 2026-12-16

The user went through the open manual checklist of rounds 48-54 in branded Chrome (Aurelia 2 Vite dev server on 5173, Aurelia 1 on 4181).

- Passed: checks 1-14, 16, 18-31 (editor and per-site root, date editing and DST, edit focus, v1 Services state, `@observable` and `@autoinject` on both versions, the panes, 200 px, Services split, Resources button, Track updates and Outline off, v1 Timeline Elements, Timeline chip counts, empty filters, Evaluate hint, Escape in menus).
- **UX 5 closed:** the panel follows DevTools Light on a dark OS in branded Chrome; the earlier report was Chrome for Testing only.
- Fixed during the walkthrough: the dev server folder was cleared after a navigation (`?profile` on 4181) and never read again; `99c44646` reads it with the origin `refreshStars` resolves.
- Skipped by the user: 15 (metadata-only `@customElement` class, unit test only), 17 (picker in an open dropdown, headless e2e only), 32 (Narrator pass).
- Findings A-I from the walkthrough go to round 55 (user, 2026-12-16: "plan findings A-I in next round"); planned as `inspector-walkthrough-fixes` (A-D), `services-filter-fixes` (E, I) and `creation-recording-clarity` (F-H).

## Manual walkthrough round 55 (2026-12-16)

The user checked round 55 in branded Chrome (5173, 4181).

- Passed: A-D (`getApi` reads `function`: the `@lazy` resolver function has no name, so the plain form is right), E (Resources > `local-tag` > Show in Services), F, G, H (app frames such as `App.togglePanel` and `get initials` show; framework-only stacks collapse into one cell).
- By design, not a defect: Components > Show in Services selects the container, not a service (services-tab spec, "Show in Services from a component").
- Changed during the walkthrough (user: "build it now", 2026-12-16): Record creations keeps every creation's stack (`CREATION_RATE` 1, limits unchanged); chips read "<kind> <created>" and "<kept> of <created>" only at the limit (`ffcd08fa`). Adding 20 users while recording: 24 ms instead of about 8 ms on Aurelia 2, 12 ms instead of about 8 ms on Aurelia 1. The docs screenshot `memory-creations.png` and its alt text still show the old "of" chips: retake in the next screenshot run.
- Skipped: check 6 at 200 px (passed headless in `services-edit-devtools`), check 10 (own app).
- **J (open, low):** Aurelia 2 Services opened from Components showed an empty container tree on the first visit, with the header "service-scope · 13 services"; Refresh filled it and it then held over reloads. Not reproduced afterwards. Likely the round 55 QA open defect above (D1) seen once in real Chrome, though D1 showed " · 0 services". Next step: reproduce with Services opened through Components > Show in Services right after DevTools opens.
- **K (open, cosmetic):** on the 5173 dev server a framework-only stack reads plain "Framework", not "Framework (<area>)": the area is not found for `node_modules/.vite/deps` frames.
- **Old hook after an extension update (open, idea):** DevTools installs the hook only when the page has none (`src/devtools/devtools.ts` `installIn`), so after an extension update an open page keeps the old hook until it reloads, and panel code that reads newer hook fields fails (for example `ownNames` in the Services tree counts). Smallest fix: stamp the hook build and show "The page runs an older inspector. Reload the page." when it differs; reinstalling over the old hook would wrap framework methods twice.

## Round 56

Picked on 2026-12-16 (roadmap "Next: round 56"). The round 55 QA passed and its three changes are archived (`286cfdf9`); the round 55 manual walkthrough left J, K, the old-hook idea and the stale Memory screenshot open, and the round 55 QA left D1 open. User request, verbatim: "plan the next round"; including or backlogging each item was left to the Project Owner. Three changes, in this order:

1. `services-first-visit-tree` (J, D1): measure-first e2e loop; while the container list is empty the 2 s poll also reads the containers; J fixed only where the loop finds it.
   Built: D1 fixed (the poll reads the container list while it is empty, `8b049b9d`). J still a watch: neither symptom reproduced in 370 samples (v2: 50 page loads, 50 Show in Services, 50 runs with reloads giving 150 samples, 20 Show in Services at 4x CPU; v1: 20, 20 and 20 runs giving 60 samples); the one v1 miss was Show in Services clicked on a Components row from before the reload, not the Services tree. Watch with `SERVICES_LOOP=<n>` on `e2e/tests/services-first-visit-devtools.spec.ts`.
2. `stale-hook-notice` (old hook): build stamp in `__au_devtools_installed__`, one status line "The page runs an older inspector. Reload the page." with Reload page; no reinstall.
   Built: the stamp is a sha1 of `src/hook/**` and the 8 `src/shared/` files the hook imports, made once per build in `vite.config.mjs` (about 15 ms); the panel, Elements pane and Sources pane show the line with Reload page while the app is detected and the stamps differ. `build/hook.js` +8 bytes, pre-hook unchanged. The e2e stamps the installed hook as older instead of building an old hook. Watch mode keeps the stamp it started with, so the line only follows full builds.
3. `dev-deps-framework-area` (K, screenshot): measure the dev server deps frames, one-place fix for the area; retake `memory-creations.png` and its alt text.
   Built: K did not reproduce headless. On the v2 fixture served by Vite on 4194 (same folder and deps cache as 5173) every deps frame (`chunk-*.js?v=<hash>`) mapped to its `@aurelia/*` file and the 9 framework-only stacks drew Framework (templating) and Framework (binding); same on the production build and v1, also after a reload. Still built, because the spec names it: the area now comes from the innermost framework frame that has one (`191fcbca`). New e2e `dev-deps-area-devtools` keeps the check. K stays a watch for the manual check on 5173 (it may have been the old hook of item 2). `memory-creations.png` retaken (chips read "Views 3") with new alt text.

The Project Owner's decision per item (one reason each):

- D1, " · 0 services" on a first visit: included; the symptom (an empty container list that nothing reads again) is certain from the code, so the empty-list re-read is built even if the loop does not reproduce it, at no cost once the list is filled.
- J, "service-scope · 13 services" over an empty tree: included, measure first; a filled list with no rows is a different cause from D1, so it is fixed only where the loop finds it and otherwise stays a watch with counts.
- Old hook after an extension update: included as the notice only; it makes every future hook change fail visibly, costs one field in a read the shell already does, and reinstalling would wrap framework methods twice.
- K, plain "Framework" on the dev server: included, measure first; cosmetic, but the round 55 design promised the area and the fix is expected to be one expression or one key.
- Memory screenshot: included in the K change, so the Memory docs are touched once; the page text already reads "Views 3", only the image and its alt text are stale.

Not built: reinstalling over an old hook; automatic reloads; a manifest-version check; a retry loop or delay before the first Services read; reading containers on every poll; framework detection by function name. Everything closed or waiting in round 55: unchanged. Copy as Markdown stays deferred.

QA plan: as in the roadmap "Next: round 56" (full suite once; Aurelia 1 specs three times plus the touched Services, first-visit loop, stale-hook and Memory creation specs on both fixtures; `HOOK_MEASURE` A/B against `e8fb83b0`; hook and pre-hook sizes; `openspec validate --all --strict`; no soak).

Manual checklist for the user (branded Chrome; v2 fixture on 5173, v1 fixture on 4181):

1. J/D1: reload the page, open DevTools and go straight to Aurelia › Services: the container tree shows without Refresh. Repeat with Components › `service-scope` › Show in Services right after DevTools opens: the tree shows with `service-scope` selected and the header reads "service-scope · <n> services". Try each a few times on both fixtures; note any empty tree and whether it fills within about 2 s.
2. Old hook: with a fixture page open, rebuild the extension after a hook change (or after this round's build), reload the extension in `chrome://extensions`, close and reopen DevTools without reloading the page: the panel and the Elements pane show "The page runs an older inspector. Reload the page."; Reload page reloads once and the line goes. A freshly loaded page shows no line.
3. K: on 5173, Memory › Record creations while showing the profile card, Stop, Hide framework frames on: framework-only cells read "Framework (<area>)" (for example templating or binding), not plain "Framework".
4. Docs: the Antora Memory page's creation screenshot shows chips like "Views 3" (no "of") and its alt text matches the image.
5. With your own Aurelia app if at hand: 1 and 3 again.

Round 56 QA (2026-12-16): PASSED; the three changes are archived (`e593babd`). The checklist above is still open for the user (J and K stay watches until then).

## Round 57

Picked on 2026-12-17 (roadmap "Next: round 57"), on HEAD `ea3d813d` after round 56 passed QA and was archived (`e593babd`). Inputs: the parity research against Vue, React, Angular, Ember, Svelte, Solid, Preact, Lit, Redux and Effect UI devtools (13 verified gaps); the two earlier reports of the same session (Effect UI ideas; agent connection routes); the `spike/caused-by` branch (`20b163f1`; the user: "it works as mvp but not the quality i would have"); and a new user requirement found while trying the spike: "user should be able to change width and visibility of columns for tables of dev tools panes". The round loop runs under the user's 90% weekly cap (66% now), so this is a normal round, ready to build. Three changes, in this order:

1. `update-causes` (the spike, built properly; M). A new change; `spike/caused-by` stays unmerged and is only a reference.
   - A cause is a Timeline row, not text: `{ rowId, label }`; a later row of the same task and a binding write carry it. The task ends when the next task starts, not on a `setTimeout(0)` that other events can overtake.
   - Event detail shows "Caused by <label>" as a link that selects the causing row (or says it was dropped from the buffer); no raw `causedBy` key in the property list or in Copy.
   - Recent updates show "after <label>" as a link to that row in the Timeline (panel) and as plain text in the Elements and Sources panes; the cause also reaches `update-counts` `last`, so the tree badge title names it.
   - A nested cause names its parent once ("publish `x` ← click `button.save`"), no deeper chain.
   - Without a Timeline recording the recent-updates section says once "Record the Timeline to see what caused each update" instead of showing nothing.
   - Spec in `openspec/specs` (timeline and update-highlighting deltas), guide and Antora text, unit tests and real-DevTools e2e on both fixtures; `HOOK_MEASURE` A/B for a recording with Track updates on.
2. `table-columns` (user requirement; M). Every panel table with a header row gets resizable column widths and a column menu to show or hide columns, saved per table with `readPref`/`writePref` (as `split-pane` saves its ratio): Timeline, Services, Profiler ranked list, Profiler waterfall (name column width only), Profiler compare table, Memory snapshot table.
   - Widths live in CSS custom properties on the table container, so a drag or a key changes one style and re-renders no row; virtual lists (Timeline) keep their row height.
   - Each resize handle is a `role="separator"` with `aria-valuenow`, arrow keys step the width and Home resets it (the `split-pane` pattern); the column menu opens from the header (button and context menu) with a checkbox per column, the main column cannot be hidden, and "Reset columns" restores the defaults.
   - The narrow layouts stay container queries; a hidden column stays hidden at every width, a narrow container may still hide more.
   - Plain CSS in `src/sidebar/styles/` if the element is shared, or in the tab's own CSS if panel-only; button style as the Components header buttons; no new dependency.
   - Built 2026-12-18 (`table-columns`). Left for later: a saved width wider than a later, narrower panel is not shrunk at render time (the row clips it; the handle clamps on the next drag or key); the Memory table, which is not full width, cannot narrow a column below its widest text; the Columns menu closes after each pick.
3. `timeline-export` (parity gap 5; S). Save the Timeline buffer to a JSON file and load one back into a read-only view, reusing `src/panel/profile-file.ts` and `src/panel/download.ts`; the export applies the same hide-secrets mask as Store and Messaging (`src/shared/hide-secrets.ts`; the Timeline does not apply it today), carries the round 57 cause ids, and the loaded view says where it came from and offers "Back to live".
   - Built 2026-12-18 (`timeline-export`). Left for later (design D6): saving a loaded file again, merging two files, loading into the hook, and links from loaded rows to the live page (component, element, source, Router, Profiler, Messaging), which stay off because saved ids name another page load.

OpenSpec changes (created 2026-12-17, `openspec validate --strict` clean): `openspec/changes/update-causes` (measure first: overtaking events, write timing, cause cost; the spike quality gaps are in its design), `openspec/changes/table-columns` (measure first: a drag on 500 Timeline rows within one frame; Memory gets the Measure width and the Change column in the menu, snapshot columns are data and stay; the Profiler waterfall gets the name width only, no menu) and `openspec/changes/timeline-export` (no measure-first task).

The Project Owner's decision per input (one reason each):

- Spike `caused-by` (`20b163f1`): included as item 1, built new; the user asked for quality and the gaps below are all in the hook-to-UI path the spike already proved, so the spike's mechanism is kept and its shape is redone.
- Column widths and visibility (user requirement): included as item 2; a direct user request, and the `split-pane` preference and keyboard pattern already exist to copy.
- Parity gap 1, agent tools through the DevTools third-party tools API: not picked, Post-RC1; the API is experimental (chrome-devtools-mcp 0.25.0+ with `--categoryExperimentalThirdParty`), its names (`devtoolstooldiscovery`, `respondWith`, `ToolGroup`) are unverified against a Chrome release, and it adds an all-sites MAIN-world content script (ASK USER 1).
- Parity gap 2, store / Edge listing: Waiting 11; "local only" rules out publishing.
- Parity gap 3, Overview page: not picked, Post-RC1; S, but no user has asked and the toolbar already shows version and frame.
- Parity gap 4, command palette: not picked, Post-RC1; M with no user report, and `src/shared/shortcuts.ts` covers the frequent actions.
- Parity gap 5, Timeline export/import: included as item 3; S, reuses the profile save and load, and makes the item 1 causes shareable.
- Parity gap 6, persistent exclude rules (with the Effect UI "stop-recording rules"): not picked, Post-RC1; it changes the Timeline recording path that item 1 also changes, so it waits one round.
- Parity gap 7, old → new values per update: not picked, Post-RC1; M and a memory cost per recorded write (values must be copied or held), next after item 1 lands.
- Parity gap 8, warnings attributed to components: not picked, Post-RC1; M, and warnings are captured only while the Timeline records, the same limit item 1 meets.
- Parity gap 9, Performance track entry to the panel: not picked, Post-RC1; needs a reveal handler Chrome may not offer for track entries; verify first.
- Parity gap 10, reactivity graph: Deferred long-term 2; the user closed #84 as superseded on 2026-12-14.
- Parity gap 11, SSR / hydration: not picked, Post-RC1; neither fixture renders on the server, so it needs a new fixture first.
- Parity gap 12, component-state time travel: not picked, Post-RC1; L, and snapshots of view-model state cost memory on every change.
- Parity gap 13, Firefox / standalone / remote: Deferred long-term 3; ruled out earlier, L, and the transport is `inspectedWindow.eval` only.
- Copy as Markdown / "copy context for AI": stays Deferred long-term 1; ruled out by the user, not offered.
- Research (a) Effect UI ideas: causedBy is item 1; stop-recording rules join the exclude-rules row; lifecycle entries with causes join the "update causes, part 2" row; the full model per update, a WebSocket or MCP server and tracer ids are not adopted (no need shown, and a server breaks "local only" plus the transport).
- Research (b) agent connection: route d (chrome-devtools-mcp or Playwright MCP evaluating `build/hook.js` and calling the global hook) needs no extension change and is recorded in the agent-tools row as the zero-cost option; route a (`scripting`, Chrome 116) and native messaging (`nativeMessaging`) need new permissions (ASK USER, not planned); WebMCP is too early.

Spike quality gaps (read from `git show 20b163f1`; each is closed by item 1 unless it says otherwise):

1. Causes exist only while the Timeline records: the event listeners and the bus tap are patched only then, and `updates.ts` reads `timeline.cause()`. Item 1 says so in the UI instead of hiding it; recording causes without the Timeline is not built.
2. The cause is a label (`title + target`), not a row: no row id, no link, no navigation to the causing row, and two equal clicks cannot be told apart.
3. The cause is cleared by `setTimeout(0)`: a second event dispatched before that timer runs (key sequences, a quick second click, an app timer queued earlier) is filed under the first cause and never becomes its own cause.
4. `causedBy` sits in `detail`, so the Event section's property list and Copy show a raw `causedBy` key.
5. `.recent-update-cause` has no CSS rule, so "after …" renders unstyled.
6. Nothing reaches `update-counts` (`last`), profiler activities, `tree-changed`, store actions or the Messaging log; item 1 adds `update-counts` only, the rest is the part 2 row.
7. Lost after a timer, `fetch` or `await` (the spike's own `shortcut:` comment); needs `AsyncContext` (Waiting 10). Not built.
8. No per-binding carry (`handleChange`): a write scheduled in a later task by a binding of the cause shows none. Not built; part 2 row.
9. Nested causes are not chained: a publish inside a click names the click but the row does not show it was itself caused.
10. No spec in `openspec`, no guide or Antora text, and the e2e adds three lines to one Aurelia 2 spec (`watched-changes-timeline-devtools`), none on Aurelia 1.

Column requirement, current state (measured 2026-12-17):

- Timeline: header Time, Type, Event, Duration, Component; fixed flex widths (`timeline-tab.css`, Time 84 px, Type 72 px); a container query narrows it below 400 px. No resize, no hide.
- Services: header Service, Lifetime, Origin, Created; Origin shows only when a row has one (`showOrigin`). No resize, no user hide.
- Profiler ranked list: grid header Component, Count (grouped), Own time, Waiting, Requests (`profiler-tab.css` fixed `ch` tracks, narrower below 480 px). No resize, no hide.
- Profiler waterfall: name column `--wf-name-w: min(260px, 40cqw)`, fixed; the `col-resize` cursor on the ruler is range selection, not a column. No resize.
- Profiler compare table and Memory snapshot table: plain `<table>`. No resize, no hide.
- No header, so no columns today: Store log rows (index, label, time), Messaging messages and subscribers (label, preview, kind and owner chips), Resources (tree plus a two-column detail grid), Router (tree and sections). Adding headers there is ASK USER 2.
- Elements and Sources panes: no table of their own; the shared settings page (shortcuts) and plugin-provided tables (`plugin-content.html`) are the only tables, and plugin tables belong to the plugin. Not in item 2.
- What resizes today: only `split-pane` (list against detail), keyboard-operable and saved per pane through `splitPrefKey`; and the Messaging publish box (`resize: vertical`).

Not built: causes without a Timeline recording; causes across timers, `fetch` or `await`; a per-binding carry; causes on profiler activities, `tree-changed`, store actions or the Messaging log; chains deeper than one parent; old → new values; columns for Store, Messaging, Resources and Router (no headers); column reordering or sorting; plugin table columns; a Timeline export of the loaded file again or a merge of two files; Markdown or "for AI" export. Merging `spike/caused-by`. Everything closed or waiting in round 56: unchanged.

QA plan: as in the roadmap "Next: round 57" (full suite once; Aurelia 1 specs three times plus the touched Timeline, update-highlight, inspector recent-updates, Services, Profiler and Memory specs on both fixtures; `HOOK_MEASURE` A/B against `ea3d813d`; hook and pre-hook sizes; `openspec validate --all --strict`; soak 10 min, because item 1 holds a reference per task).

Manual checklist for the user (branded Chrome; v2 fixture on 5173, v1 fixture on 4181):

1. Causes: record the Timeline, click a button that publishes and changes a bound value: the publish row's Event section reads "Caused by click …" as a link that selects the click row; no `causedBy` key appears in the property list or in Copy; both fixtures.
2. Causes: with Track updates on, select the component: Recent updates read "after click …"; the link selects the click row in the Timeline (panel); the Elements and Sources panes show the same text without a link. Stop recording: the section says to record the Timeline to see causes.
3. Causes: two quick clicks on different buttons give two cause rows, each update named after its own click.
4. Columns: in Timeline, Services, Profiler (ranked and waterfall), compare table and Memory, drag a column edge and use the arrow keys on it; hide and show a column from the header menu; close and reopen DevTools: widths and hidden columns stay; "Reset columns" restores them. Narrow the panel to about 400 px: nothing overlaps.
5. Columns: with Narrator or keyboard only, the resize handle announces its width and the column menu is reachable with Tab and Enter.
6. Export: Timeline › Save, then Load the file in another tab's DevTools: the rows, their causes and "Back to live" show; a payload with a `password` field shows it masked in the file.
7. Round 56 checklist 1-5 if not done yet.

Buildable rows left after round 57: the parity rows in "Post-RC1" (Overview page, command palette, exclude rules, old → new values, warning attribution, Performance track jump, SSR, component time travel, agent tools after ASK USER 1) and the "update causes, part 2" row.

ASK USER:

1. Agent tools: add a self-removing MAIN-world content script on all sites that answers the DevTools third-party tools discovery and loads `build/hook.js` lazily (no new permission, experimental Chrome API)? Default: not built; route d needs nothing from the extension. Closed 2026-12-18: user decision "1 - try it" (2026-12-17); round 58 item 3 `agent-tools` builds a read-only first slice in the page hook after the API was verified against the Chrome docs (no permission, no `chrome.debugger`, no new content script).
2. Columns for Store log, Messaging and Resources need header rows first: add headers there (and then resizing), or keep them as lists? Default: keep them as lists. Closed 2026-12-18: user decision "2 - yes add column header" (2026-12-17); round 58 item 2 `list-columns` adds headers and columns to the Store log, Messaging and Router history, and to Resources after a verify-first check.

## Round 58

Picked on 2026-12-18 (roadmap "Next: round 58"), on HEAD `42aad847` after the round 57 QA, its fixes (`9d65f8ba`, `42aad847`) and the archive of `update-causes`, `table-columns` and `timeline-export` (`dbb8a203`). Inputs: the user decisions on the round 57 ASK USER items (2026-12-17, verbatim "1 - try it / 2 - yes add column header"), the round 57 QA and ponytail-review leftovers, and the agent tools API check below. The round loop runs under the user's 90% weekly cap. Three changes, in this order:

1. `round-57-leftovers` (S-M).
   - D2 (pre-existing, also on `ea3d813d`): after a quick hide and show of `toggled-panel` the Components tree can miss the row for more than 5 s (`panel-components-live` "stale header" 3 of 5; `inactive-components-devtools` Aurelia 1 once). Measure first: log pushes and reads over 10 runs on both fixtures; fix only the cause found ((a) an older read overwrites a newer one, (b) the hook sends no diff for a hide and show in one batch, (c) a push during the throttle gets no trailing read); stop and report if none fits.
   - The scheduled tree reload (`treeTimer`) still fires after the Components tab is hidden: cancel it on hide and mark the tree stale.
   - `inspector-view` `loadRecentUpdates` calls `configureTimeline()` only to read `recording`, re-running `configure()` side effects and adding an eval per refresh: `getRecentUpdates` returns `{ updates, recording }` instead.
2. `list-columns` (user decision 2; M). Header rows with resize handles and the Columns menu (`TableColumns`, `column-handle`, `column-menu`) for the Store log, Messaging messages, Messaging subscribers and Router history; main columns Action, Message, Subscriber, Path. Resources gets Name and On page only if the shared `tree-view` takes a trailing column without a change the Components tree sees (verify first); otherwise Resources keeps its list and the reason is recorded here. The Router route tree and detail sections are not tabular and stay. Built 2026-12-18: all five lists, Resources included; the verify-first check found that the count badge takes its own class (`resources-count`) styled only in `resources-tab.css`, so `tree-view` and the Components tree are unchanged.
3. `agent-tools` (user decision 1; first slice, spike quality; M). The installed page hook answers `devtoolstooldiscovery` with an "Aurelia DevTools" tool group: `aurelia_component_tree`, `aurelia_component_state` (by id, default secret keys masked) and `aurelia_timeline_rows` (last N, masked, says when not recording). Read-only; no new content script, manifest entry, permission or pre-hook byte.
   - Result (2026-12-18): built in `src/hook/agent-tools.ts`, wired once in `install()`; the state tool reuses `getPropertySnapshot`. API names re-checked on the build day (Chrome docs page and devtools-frontend guide), unchanged. Unit `tests/hook-agent-tools.spec.ts` (9) and e2e `agent-tools-devtools` on both fixtures pass. `build/hook.js` 245,343 → 247,997 bytes (+2,654). Open: the real chrome-devtools-mcp round trip (manual checklist), edit tools, the all-sites reach.

OpenSpec changes (created 2026-12-18, `openspec validate --strict` clean): `openspec/changes/round-57-leftovers`, `openspec/changes/list-columns`, `openspec/changes/agent-tools`.

Agent tools API check (2026-12-18, web): the Chrome docs page "Expose custom application states to AI agents with third-party tools" (developer.chrome.com/docs/devtools/agents/use-cases/third-party-tools), the Chrome blog post of 2026-06-18 and devtools-frontend `for_agents/docs/third-party-developer-tools.md` confirm `devtoolstooldiscovery` on `window`, `event.respondWith(ToolGroup)`, `ToolGroup { name, description, tools }`, `ToolDefinition { name, description, inputSchema (JSON Schema draft-07), execute(args) }`, agent calls `list_3p_developer_tools` and `execute_3p_developer_tool`, chrome-devtools-mcp 0.25.0+ with `--categoryExperimentalThirdParty=true`; experimental, names may change. It needs no manifest permission and no `chrome.debugger`, so the slice is built. Not documented: whether `respondWith` must be synchronous (the slice calls it synchronously) and whether extension MAIN-world scripts are covered (the slice uses the page hook, which is page JavaScript). An all-sites discovery listener that loads the hook on demand would need `build/hook.js` in `web_accessible_resources` (the file becomes readable by every site): not built; ask the user if the hook-only reach is not enough.

Not built: agent tools that write, call methods or publish; a selected-component tool; an all-sites discovery script or `web_accessible_resources`; the user's own hide pattern page-side; columns for the Router route tree and detail sections; column reordering or sorting; plugin table columns; Copy as Markdown or "copy context for AI". Everything closed or waiting in round 57: unchanged.

QA plan and manual checklist: as in the roadmap "Next: round 58".

Buildable rows left after round 58: the parity rows in "Post-RC1" (Overview page, command palette, exclude rules, old → new values, warning attribution, Performance track jump, SSR, component time travel), agent tools beyond the first slice, and the "update causes, part 2" row.

ASK USER: none for this round.

Round 58 QA (2026-12-18): NOT PASSED with one defect, D1 (the agent tools discovery listener bypassed `listen()`), fixed in `e0bbc0bb`; the three changes are archived (`cb0467be`). Leftovers for round 59: the Store, Messaging and Router history columns e2e failed once in 60 runs on Aurelia 2 (22 of 22 alone, step not recorded); the agent tools mask only the default keys, not the user's Hide values pattern.

## Round 59

Picked on 2026-12-18 (roadmap "Next: round 59"), on HEAD `cb0467be` after the round 58 QA, its fix (`e0bbc0bb`) and the archive of `round-57-leftovers`, `list-columns` and `agent-tools` (`cb0467be`). The round loop runs under the user's 90% weekly cap. Three changes, in this order:

1. `round-58-leftovers` (S).
   - Columns flake: measure first under load (`--repeat-each=20 --workers=4`, then 6, Aurelia 2 counted); fix the cause found (test wait on a layout shift, or stored columns applied late); if 0 of 80 fail, record the counts and keep it a watch.
   - Agent tools follow the Hide values pattern: the devtools page sends the stored pattern to the hook through a `PREF_HOOK_CALLS` row (`setHideKeys`), after every install and on change; an empty pattern masks nothing, an invalid one never reaches the hook. Settings hint and guide name the agent tools. Cheap because the replay already exists, so the documented limit is lifted.
2. `exclude-rules` (Post-RC1 parity gap 6; S-M). Event (layer + title), component and message rules in one preference (`au-devtools.excludeRules`, at most 50), sent to the hook like the other settings and applied before the buffer (`timeline.ts` `push`, `message-log.ts` `record`); excluded rows are not stored, emitted or used as causes; excluded messages do not count as published. Buttons in Timeline Event detail and Messaging message detail, a "Not recorded" chip list per tab. Measure first: no-rule cost within the spread.
3. `update-values` (Post-RC1 parity gap 7; M). Recent updates and the tree badge title show "<previous> → <value>"; the previous value is the one the same binding wrote before. Measure first: hold raw values (primitives, `WeakRef` for objects, previews at read) or preview at write; build the cheaper; stop if neither stays within the spread. Values stay unmasked in the inspector, like all inspector values.

OpenSpec changes (created 2026-12-18, `openspec validate --strict` clean): `openspec/changes/round-58-leftovers`, `openspec/changes/exclude-rules`, `openspec/changes/update-values`.

Not picked, one reason each: Overview page (S, the toolbar already shows the version and no user asked); command palette (M, no user report, shortcuts cover the frequent actions); warning attribution (M, warnings exist only while recording and the component at warn time needs a new owner lookup; after exclude rules); Performance track jump (verify first whether Chrome offers a reveal hook; none known); SSR (needs a server-rendered fixture first); component time travel (L, memory per change); update causes, part 2 (M, less direct value than old → new values); agent tools that write or reach all sites (user decision).

QA plan and manual checklist: as in the roadmap "Next: round 59".

Buildable rows left after round 59: the parity rows in "Post-RC1" (Overview page, command palette, warning attribution, Performance track jump after a verify, SSR, component time travel) and the "update causes, part 2" row.

ASK USER: none for this round.

Round 59 QA (2026-12-18): NOT PASSED with three defects (D1 the update preview read missing from the weak-read list, D2 the exclude chip buttons without the action look or an exception, D3 the Event detail Exclude buttons off the section indent), fixed in `668457e0`; the three changes are archived (`eea83f81`). Leftover: the devtools page resends the Hide values pattern and the exclude rules to a frame that leaves the shown set; not built in round 60 (harmless, see "## Round 60").

## Round 60

Picked on 2026-12-18 (roadmap "Next: round 60"), on HEAD `eea83f81` after the round 59 QA, its fix (`668457e0`) and the archive of `round-58-leftovers`, `exclude-rules` and `update-values` (`eea83f81`). The round loop runs under the user's 90% weekly cap. `build/hook.js` is 249,715 of 249,800 bytes, so hook growth must be paid for by savings in the same round. Two changes, in this order:

1. `hook-headroom` (S-M). Measure first: bytes per module of the minified hook and a `chrome111` build target; cut at least 3,000 bytes with no behaviour change; the production build fails above 249,800 bytes (`build/hook.js`) and 3,840 bytes (`build/prehook.js`). Stop rule: build what the leads give and record the gap.
2. `command-palette` (Post-RC1 parity gap 4; M; panel only). Verify first that Ctrl+K reaches the panel in real DevTools (else Alt+K); "Run a command" over Go to <tab>, the state-named panel actions and the loaded component rows; no hook byte.

OpenSpec changes (created 2026-12-18, `openspec validate --strict` clean): `openspec/changes/hook-headroom`, `openspec/changes/command-palette`.

Not picked, one reason each: the round 59 leftover (a leaving frame keeps the user's mask, which is safer than an off value, and a returning frame gets the settings again; two evals per leaving frame are not worth a change); warnings attributed to components (warnings caused by a recorded event already link to it through "Caused by"; a component at warn time needs an owner lookup in the hook, so it waits for the bytes of item 1 and a measure-first of how many fixture warnings carry an owner); update causes, part 2 and component time travel (hook-side, wait for item 1's bytes); Overview page (S, no user asked, the toolbar and detection line already show version and frame); Performance track jump (no known Chrome hook to reveal a track entry); SSR (needs a server-rendered fixture first); agent tools that write or reach all sites (user decision).

QA plan and manual checklist: as in the roadmap "Next: round 60".

Buildable rows left after round 60: warnings attributed to components, update causes part 2 and component time travel (hook-side, after the headroom), the Overview page, SSR after a fixture, and the palette's not-built entries.

ASK USER: none for this round.

Round 60 QA (2026-12-18): PASSED with no defect; review nice-to-haves fixed in `909679d4`; the two changes are archived (`eb779897`). `build/hook.js` 246,667 bytes, 3,133 under the bar.

## Round 61

Picked on 2026-12-18 (roadmap "Next: round 61"), on HEAD `eb779897` after the round 60 QA (passed), its review fixes (`909679d4`) and the archive of `hook-headroom` and `command-palette` (`eb779897`). The round loop runs under the user's 90% weekly cap. `build/hook.js` has 3,133 bytes free under the 249,800 bar. Two changes, in this order:

1. `warning-owners` (Post-RC1 parity gap 8; S; about 250 hook bytes). Measure first: warnings per source (lifecycle, event owner, none) on both fixtures and the A/B with the warnings layer on. A Warning row carries the component whose lifecycle runs synchronously at the warning, else the recorded event handler's owner; a repeat keeps the first row's component; component exclude rules apply. No tree badge.
2. `log-causes` ("Update causes, part 2", log slice; S; about 150 hook bytes). Verify first: the Aurelia 1 store records an action before the next timer task. Messaging log entries and app store actions keep the held Timeline cause; their details show "Caused by <label>" linking to the Timeline row.

OpenSpec changes (created 2026-12-18, `openspec validate --strict` clean): `openspec/changes/warning-owners`, `openspec/changes/log-causes`.

Not picked, one reason each: component time travel (L, page memory per change, and the restore path would not fit the remaining bytes; the Store already travels store state); a per-component warning badge (warnings exist only while recording, the Timeline Component column groups them, a badge needs its own count channel); the rest of update causes part 2 (profiler activities start at their own interaction, `tree-changed` has no user-facing reader, the per-binding carry needs `AsyncContext`, Waiting 10); Overview page and the palette's not-built entries (no user asked); Performance track jump (no known Chrome reveal hook); SSR (needs a server-rendered fixture first); agent tools that write or reach all sites (user decision).

QA plan and manual checklist: as in the roadmap "Next: round 61".

Buildable rows left after round 61: none of real value without a user ask. Component time travel stays L and memory-bound; the Overview page, palette extras and the warning badge wait for a user request; SSR waits for a fixture. If round 61 passes, round 62 has nothing buildable unless QA or the user adds rows.

ASK USER: none new.

Round 61 QA (2026-12-18): PASSED with no defect (`c2cd25c8`); the two changes are archived (`41896d26`). `build/hook.js` 247,110 bytes, 2,690 under the bar. The ponytail review's should-fix and nice-to-have are round 62 item 1.

## Round 62

Picked on 2026-12-18 (roadmap "Next: round 62"), on HEAD `41896d26` after the round 61 QA (passed) and the archive of `warning-owners` and `log-causes`. The round loop runs under the user's 90% weekly cap. One change:

1. `round-61-leftovers` (S; no backlog row). Verify first: a unit test that fails on HEAD (publish then write in a click handler, Event bus recorded, Events off, performance track on). The event wrapper counts depth and calls `leaveHandler` only when it pushed an Events row; the warnings-only fast path goes. One `causeParent` helper for the "Caused by" parent text in Messaging, Store and Timeline.

OpenSpec change (created 2026-12-18, `openspec validate --strict` clean): `openspec/changes/round-61-leftovers`.

Not picked, one reason each: Overview page and the palette's not-built entries (no user asked); per-component warning badge (needs its own count channel, warnings exist only while recording); component time travel (L, page memory, does not fit the free hook bytes); the rest of update causes part 2 (own interaction start, no reader, needs `AsyncContext`, Waiting 10); Performance track jump (no known Chrome reveal hook); SSR (needs a server-rendered fixture first); agent tools that write or reach all sites (user decision).

QA plan and manual checklist: as in the roadmap "Next: round 62".

Buildable rows left after round 62: none without a user ask or an outside release. If round 62 passes, round 63 plans zero items unless QA, a review or the user adds rows.

ASK USER: none new.

Round 62 QA (2026-12-18): PASSED with no defect from round 62 (`85a7aabe`); the review's excluded-handler cause bug is fixed in `a031ad11`; `round-61-leftovers` is archived (`b5792b35`). `build/hook.js` about 247,015 bytes, about 2,785 under the bar.

## Round 63

User decisions of 2026-12-18 (approved, build them; recorded verbatim in substance):

- (A) **Two-app e2e fixture.** Add a second Aurelia app started in the same document of the v2 fixture (and the v1 fixture if cheap; never edit `e2e/fixtures/aurelia-app/package.json`), and cover Components (two top-level app roots), Messaging (one top level per app), Services (one root container per app) and Router with two apps in one document; fix any bug it finds.
- (B) **Agent tools write.** The chrome-devtools-mcp agent tools (`src/hook/agent-tools.ts`) may set a component property value, through the same edit path the inspector uses; same sites and same opt-in as the read tools today, no new permission, no reach to other sites; Hide values keys stay unreadable and unwritable; document it.
- (C) **Overview page.** A first panel tab listing each app on the page (version, root, router, store, plugins, component counts), panel side reusing existing hook calls; any hook growth must be small; Components-header button style; update docs and screenshots.
- Still ASK USER, not built: an on-demand hook through `web_accessible_resources` so the agent tools work on any site; anything needing a new permission.

Picked on 2026-12-18 (roadmap "Next: round 63"), on HEAD `d57fdb70` after the round 62 QA and the archive of `round-61-leftovers`. The round loop runs under the user's 90% weekly cap. Three changes, in this order:

1. `two-app-fixture` (A; S). `?twoApps` starts `second-app` (one child, one singleton service, channel `second:ping`, no router or store) after the fixture app; v1 too within a one-hour time box. Verify first with a `"Two apps"` real-DevTools e2e over Components, Messaging, Services and Router; fix only what it shows red, test first.
2. `agent-set-property` (B; S; budget 400 hook bytes). `aurelia_set_property` (`id`, `name`, `value`) through the inspector's `setPropertyById`; only names `aurelia_component_state` lists; refuses Hide values names and values holding a hidden key; an empty pattern refuses neither. Verify first that the open inspector shows a write the panel did not start.
3. `overview-tab` (C, parity gap 3; S-M; budget 350 hook bytes). A first tab "Overview", one card per app; `getApps` gains `router`, `stores`, `plugins`; roots and counts from the tree; "Show root" and Router/Store links. The panel keeps opening on the remembered tab (fallback Components).

OpenSpec changes (created 2026-12-18, `openspec validate --strict` clean): `openspec/changes/two-app-fixture`, `openspec/changes/agent-set-property`, `openspec/changes/overview-tab`.

Not picked, one reason each: agent tools on any site through `web_accessible_resources` and anything needing a new permission (user decision needed); nested-path writes for the agent tools (not asked); the remaining Post-RC1 rows (no user ask, reasons as in round 62).

QA plan and manual checklist: as in the roadmap "Next: round 63".

Buildable rows left after round 63: none without a user ask or an outside release.

ASK USER:

1. Should the Aurelia panel open on Overview for a user with no remembered tab (today it falls back to Components; round 63 keeps that)? Answered yes on 2026-12-19, built in round 68.

## User request 2026-12-18: DI as a first-level citizen

1. **Injected services and DI at top level** (`openspec/changes/di-first-class`, M, hook budget 850 bytes). User: "extend the Dependency injection pane with injected services and promote that to top level". Explored and proved (design.md probe on both fixtures): v2 "No dependencies." comes from reading only `Type.inject`, so `resolve()` components (`counter`, `nav-bar`, `store-panel`, `second-app`) show nothing; `second-note` really injects nothing. Build order: (1) v2 declared list from Aurelia's DI metadata cache, (2) "Held services" by identity of view-model fields against held container instances (v1 and v2, under 1 ms), (3) Dependency injection section out of Internals to after Properties, (4) Services registration detail "Used by". DECIDED by the user 2026-12-18: the Services tab is not renamed to "Dependency injection" or "DI" ("Services is a good naming for what it is — it shows services with their scopes and their containers. It has already helped 2 teams find double-initialised services that had to be singletons."). DECIDED 2026-12-18: the inspector shows one list "Injected services". DONE round 64 (steps 1 to 3): the DI cache, services found in fields on both versions, and the section after Properties with "Injected services" and "Injects no services."; D1 and D2 cost 789 hook bytes against 510 budgeted.
2. **Used by in the Services registration detail** (`openspec/changes/di-first-class` D4, tasks 2.3 and 3.2; S to M; hook about 350 bytes). ASK USER: the change says D4 waits when D2 goes over its budget, and it did (`build/hook.js` 249,097 of 249,800, 703 left). Spend about 350 of the 703 bytes on "Used by" (the components of the app that declare the key or hold the instance, each a link to Components), or wait until the hook has more room? Round 66 archived `di-first-class` without D4 (design D4 stays in `openspec/changes/archive/2026-12-18-di-first-class/design.md`); when the user says yes, a new change re-adds these two requirements:
   - `di-introspection` "Consumers of a registration": the hook answers, for one registration (container id and name), the components of that container's app that declare its key or hold its instance, each with its component id, name and how ("declared" or the field name), reading the tree once and creating nothing. Scenario [e2e]: consumers of `IEventAggregator` in the v2 fixture's root container include `counter` with field `ea` and not `second-app`.
   - `services-tab` "Used by": the registration detail shows a "Used by" section listing those components, each a link "Select <name> in Components" followed by "declared" or "field <name>", read once when the registration is selected; with none it says "No component uses it." Aurelia 1 and Aurelia 2. Scenarios: [e2e] selecting `IEventAggregator` in the v2 root container lists `counter` with "field ea" and the link selects it; [unit] an empty answer says "No component uses it."
   BUILT round 68 (`services-used-by`, D2 585 hook bytes after a byte cut, stop line 700): "Used by" after Registration, read once per selected registration; a component container answers for its own subtree, a root container for its app. Closes tab review 3.29; closes when the item passes QA.

## User request 2026-12-18: Services review

1. **Double registrations in Services** (`openspec/changes/services-double-registrations`, S to M, hook about 90 bytes). User: "Feel free to review UX and DevEx of the Services tab." Reviewed by PO, UX and DevEx with a throwaway probe on both fixtures (light and dark, 1280 and 640 px; design.md). The "created twice" job has no signal today: it needs the (minified) name, the filter and a click per container. On the v2 fixture the inspector is wrong on exactly that case: `service-scope` gets the Root's ScopedCounter (its own `dependencies` registration comes after the constructor and is never created), but Dependency injection says "from service-scope, also registered in Root (not used)". Build order: (1) hook: a never-created nearest singleton does not answer, about 90 bytes; (2) "in N containers" on app rows registered in more than one container of the same app (from `ownNames`, 0 bytes; 1 row on each fixture); (3) a notice line above the list naming them; (4) "Registered in" in the detail with each container's state and a how-many-instances sentence; (5) "Found in …" links when the filter matches only other containers. Not picked: Created column "yes"/blank, detail kept for a filtered-out row, containers with only framework registrations not listed (unprobed), plugin attribution (needs the 4096-byte pre-hook). Fits `di-first-class` (settles its task 1.1; "Used by" sits after "Registered in"), `panel-tab-groups` and `overview-at-a-glance` (no overlap). DECIDED by the user 2026-12-18: deliberate per-component instances (v1 `NewInstance.of`) get the marker as a fact, not an error; framework services (a feature's own `IEventAggregator`) are covered too, as their own group shown only while the Framework chip is on (D7). DONE round 64 (hook +123 bytes, not 90: the lifetime of every found registration is read in the loop). Seen while building: Show in Services from the inspector dependency link still selects the nearest container that registers the key (service-scope on v2), while the inspector now says "from Root"; `di-first-class` (held rows) is the place to align it.
2. **List containers with only framework registrations** (follow-up of the Services review, problem 7; S; hook bytes, about 60). A container whose own registrations are all framework ones (a feature that registers only its own `IEventAggregator`) is not in the Services tree, because `ownsRegistrations` in `src/hook/services.ts` needs an app row; per-component providers must stay out or every component container is listed. Not in round 64: its hook bytes are spent (940 for four changes). Probe first with a fixture feature that registers only an event aggregator. Built 2026-12-19 (134dc3d2).
   BUILT round 68 (`services-used-by` D1, 67 hook bytes): a framework row with a real resolver counts unless it is an instance, so the router's route context (Aurelia 2 app root) and the shadow boundary (Aurelia 1 `shadow-card`) stay out; `static-badge` on both fixtures now registers only its own event aggregator. Closes when the item passes QA.

## User request 2026-12-18: Overview review

1. **Overview at a glance** (`openspec/changes/overview-at-a-glance`, S, 0 hook bytes, after `overview-tab` is archived). User: "Review the Overview pane. I'm not happy with its UX. Compare it with others." Reviewed and proved with throwaway shots (three options, light and dark, 1280 and 420 px; design.md). Chosen option B: one section per app headed by the root name with "Show root", only present facts (current route and route count, store, components and attributes counted as the Components toolbar counts them, lifecycle errors, plugins when any), "No router, no store" for a bare app; a "This page" list (errors, Timeline and Profiler recording, iframe apps) from data the panel already has plus the existing `getErrorCounts`. Fixes the attribute count mismatch (Overview 7, Components toolbar 27 on the v2 fixture). Keeps Overview first and links by tab id, so it fits the tab-regroup work; no overlap with `di-first-class`. DECIDED by the user 2026-12-18: "This page" gets no leak-check result and no store action count; the Components count rule is tried and kept only if it reads well in the screenshot; the app switcher is a separate idea (row 2). PLANNED round 64, item 3. DONE round 64 (0 hook bytes; the "N components · N attributes" line read well in the shots and was kept); closes when the item passes QA.
2. **App switcher in the toolbar** (idea, option C of the Overview review; M). The toolbar "Aurelia 2" label becomes a switcher ("app ▾ 1 of 2 · Aurelia 2") with a popover of the page's apps and one fact line each; picking an app would scope the other tabs to it. Not built: the user asked for it as a separate idea on 2026-12-18. Open points before a change: it takes the tab bar's room at 420 px (only Components and "»" stay in the probe shot), and scoping every tab to one app is a cross-tab change. Shots: `overview-review/C-switcher-*` in the round 64 PO session scratchpad (temporary). PLANNED round 68, item 3 (`openspec/changes/app-switcher`). BUILT round 68 (0 hook bytes): shown only with two or more apps in the frame, scopes Components, Services and Messaging, one icon button below 720 px; closes when the item passes QA.

## User request 2026-12-18: tab regroup

1. **Group the panel tabs** (`openspec/changes/panel-tab-groups`, S code, M with tests, docs and shots; 0 hook bytes; after `overview-tab` is archived). User: "Regroup tabs: Components, Services, Resources are a logical group; Profiler, Memory and Timeline another one. Prove by PO and UX expert." Proved with a throwaway mockup in the real panel (light and dark, 1280/760/554/360 px; options: reorder with 1 px separators, group labels, two-level tabs). Recommended: Overview | Components, Services, Resources | Timeline, Profiler, Memory | Router, Store, Messaging | Plugins, with a zero-width `--divider` line where a group starts among the shown tabs; no labels, no second row, ids unchanged. Only Services and Resources move. At the default 554 px no order fits (today 3 tabs in "»", after 4: Memory, Router, Store, Messaging; labels would hide 6); all tabs fit from about 765 px. Works with `di-first-class` (no new tab; Services now sits next to Components; renaming Services to "Dependency injection" would hide one more tab at 554 px). DECIDED by the user 2026-12-18: Timeline first in Performance; one more tab in "»" at 554 px is accepted; the group lines also appear in the "More tabs" menu. PLANNED round 64, item 4. DONE round 64 (0 hook bytes; separators at `--space-2` insets read in light and dark); closes when the item passes QA.

## User request 2026-12-18: plugin tabs

1. **i18n and Validation tabs** (`openspec/changes/plugin-tabs`, M to L; main hook about −1,850 bytes net, new on-demand `build/hook-plugins.js` with its own bar; after `panel-tab-groups` and `overview-tab` are archived). User: "explore separate tabs for registered plugins like i18n (message catalog, missing translations) and validation (as pretty confusable plugin configuration)". Explored by PO, UX and DevEx from the framework sources the fixtures install (design.md, file:line evidence, v1 and v2). DECIDED by the user 2026-12-18: one tab per detected plugin, shown only when registered, in the App state group after Router and Store; Messaging moves between Timeline and Profiler (order Overview | Components · Services · Resources | Timeline · Messaging · Profiler · Memory | Router · Store · i18n · Validation | Plugins). i18n: Keys (catalog per locale, untranslated cells, filter), Missing (records missing and fallen-back keys only while recording, "Re-translate page"), Config, key usages with Reveal in Elements. Validation: controllers by component, trigger, renderers, fields, rules, errors, Validate and Reset, and a notice for v2 `& validate` bindings no controller sees (silent today). The i18n panel and watch leave the Plugins tab and the main hook; the inspector Validation section stays. Verify-first items V1-V7 in design.md come before building. PLANNED round 67 (roadmap "Next: round 67"), four items, with the row 2 and row 4 decisions; the change was re-checked against HEAD in `797b67c3`.
2. **Validation link from the inspector section** (idea, follow-up of row 1; S, 0 hook bytes). "Show in Validation" on the inspector Validation section, selecting that controller in the tab. Picked by the user 2026-12-18 (row 4); now in `plugin-tabs`, round 67 item 4.
4. DECIDED by the user 2026-12-18 on the `plugin-tabs` questions: (1) i18n and Validation stay listed in the Plugins tab, each with a link that opens its own tab (the i18n panel content and the missing-keys watch still move out of the Plugins tab and the main hook); (2) "Re-translate page" is accepted; build it first in the i18n tab; (3) "Show in Validation" from the inspector Validation section is wanted (row 2 is picked); (4) a cap of 5,000 keys for the Keys view is right.
5. Round 67 item 3 leftover: **column widths and the column menu on the i18n Keys and Missing tables** (design R2, S, 0 hook bytes). The Keys table has one column per loaded locale, so `TableColumns` needs its column list built from the snapshot instead of a fixed list; both tables are plain `plugin-table` tables today, without `column-handle`/`column-menu`. Built 2026-12-19 (round 68, `overview-first-and-i18n-columns`): fixed `i18n-missing` columns; `i18n-keys` columns built from `snapshot.loaded` only when that list changes, a hidden locale removed from the header and rows.
3. DECIDED by the user 2026-12-18 (tab review Q6 "no"): the Plugins tab does not become a sub-tab strip. Dedicated tabs are built only for well-known plugins where it is exactly known what to show (i18n, Validation); any other registered plugin stays in the Plugins tab, because the extension cannot know every plugin.

## User request 2026-12-18: footer status bar and Overview logo

1. **Footer status bar** (S to M, 0 hook bytes). User: "move stats to status bar on footer of panels". DECIDED 2026-12-18: a footer status bar in the panel tabs like the Chrome Network panel; it takes each tab's totals and the search match counts ("N matches", then "1 of N"); previous/next match arrows stay by the search box; per-item summaries in detail toolbars stay. Build through the round loop with a PO and UX plan. Round 65 was stopped in planning on the user's request; nothing was written but the archive `a55045b2`.
2. **Aurelia logo instead of the Overview tab label** (S, 0 hook bytes). User: "drop Overview as tab name in favour of the Aurelia logo". The separate logo left of the tab bar becomes the Overview tab; "Overview" stays as screen-reader text (tests find tabs by text) and in the tooltip.

## User request 2026-12-18: tab review

Full report: `docs/team/tab-review-2026-12-18.md` (UX and DevEx review of every panel tab, read-only, high-priority findings spot-checked against the code). Consistency patterns C1-C11, top changes 1-15, per-tab findings 3.1-3.81, keep list K1-K11. DECIDED by the user 2026-12-18: build all of it (C1-C11, 1-15 and 3.1-3.81), split over rounds; decisions below override single findings (for example 3.70 is dropped by Q6). DECIDED by the user 2026-12-18 on its questions:
- Q1 yes: hide the Store and Router tabs when the page has no store or router, like plugin tabs.
- Q2 yes: Services drops the App chip; app services always show and only the Framework chip stays (finding 3.25). The user wrote "q3 drop app chip" on 2026-12-18, meaning this question.
- Q3 yes, be consistent: "Keep on reload" becomes "Preserve log" (Chrome's word), and Messaging gets the same option.
- Q4 fold: the Timeline folds "Navigating to" into "Navigated to" (one row per navigation), like the Router history (finding 15).
- Q5 yes: Dependency injection stays open by default when the component injects something (finding 2 covers the empty case). Also: explore a simplified output with a single row per service in Injected services.
- Q6 no: see "plugin tabs" row 3.
- (Q5 follow-up) **One row per injected service**: proposed as `openspec/changes/di-single-row` (2026-12-18, validated strict). Recommends one line `field  Key  kind · lifetime · Owner` with an "in N containers" flag, details in the title and Services, no instance preview, and the Container hierarchy folded to one line; panel only, 0 hook bytes. DECIDED by the user 2026-12-18 on its open questions: (1) the instance preview goes; (2) the kind word stays on the row at panel width; (3) on Aurelia 1 `NewInstance.of(...)` rows say "new instance" instead of the registration lifetime; (4) the Container hierarchy becomes one line. Waits only for `di-first-class` to be archived (planned for round 66).
- Round 65 item 3 (tab-consistency 3.1-3.8) done. Left over: no e2e for Messaging Preserve log (unit only); the Store "Toolbar order" scenario for a non-current row is tested only through the current row; the change's `plugin-ui` delta still holds the long "Plain table cells" sentence that `openspec/specs` had to split for the 500-character limit, so split it the same way at archive.

- Round 66 (roadmap "Next: round 66", 2026-12-18): `tab-consistency` archived (`474ee0cf`, the plugin-ui "Plain table cells" split was already in the main specs). The rest of the review is planned as `di-single-row` (with finding 2), `navigation-and-detail-facts` (Q4, 15, 5, 6, 8, 3.27, 3.28, 3.37, 3.38), `tab-review-top` (1, 3, 4, 14, 3.2-3.5, 3.9, 3.10, 3.13-3.17, 3.19-3.23, 3.60) and `tab-review-rest` (7, 11, 3.30-3.34, 3.41-3.48, 3.51-3.58, 3.65-3.69, 3.73-3.78, 3.80). Closed by round 65: 9, 10, 12, 13 and 3.1, 3.3, 3.6-3.8, 3.11, 3.12, 3.18, 3.24-3.26, 3.32, 3.35, 3.36, 3.39, 3.40, 3.42, 3.43, 3.46, 3.49, 3.50, 3.53, 3.54, 3.59, 3.61-3.64, 3.72, 3.79. Not in round 66: 3.71 (moves with the i18n panel in `plugin-tabs`, round 67), 3.29 (waits with "Used by"; closed by round 68 `services-used-by`), 3.81 (ASK USER below).
- ASK USER (tab review Q7, finding 3.81): should the palette get tab actions such as each tab's Clear and Record, or stay tabs and toggles only? Default: tabs and toggles only; not built until the user answers. Answered on 2026-12-19: tabs and toggles only; widened on 2026-12-28 by recording and finding services (round 99).
- Round 66 `tab-review-rest` leftover (finding 3.65, part): **Received by names the owner**. A delivered message's listener record carries no owner id or name (only signal subscribers do), so the Received by row cannot link its owner to Components or open its subscribe site in Sources without hook bytes; round 66 had 0. Needs the hook to keep the owner id and the subscribe site with each delivered listener (about 150 bytes, est.), then a "Select <owner> in Components" link and a Sources button per row. The other 3.65 parts (Received by wording, no "(class)", Kind hidden, first row selected) are built. BUILT in round 68 `messaging-owner-and-causes` (owner and full site on every listener row, Select <owner> in Components and Sources per Received by row; owners only for subscriptions made while the hook is attached, both fixtures; +220 hook bytes together with the Components track cause).

## Awaiting reporter confirmation (2026-12-17)

1. **Use in Navigate drops parent paths** (external report). In a nested router app, Use in Navigate on `home/budget-forecast` filled `/budget-forecast`, and Go landed on the app's 404. Fixed in `4c00c0f2`: `prefill()` now joins each route's `finalPath || path` from the top of the tree down. The unit test and the router e2e pass. The user cannot reproduce it, so it waits for the reporter to confirm in their app. Aurelia 1 checked 2026-12-17: an active parent holds the whole fragment, so `/reports/q1` came out as `/reports/q1/q1`; fixed in `381ab375` (each level keeps only the part before its active child) and covered by the Aurelia 1 router e2e. If the reporter says it still fails, reopen it as a round item.

## Deferred long-term

Not offered in a round plan unless the user asks for it again.

1. **Copy as Markdown** [round 15 draft item 6 `network-and-markdown`, round-16 candidate 1]. "Copy as Markdown" for the inspector, a Profiler activity (slow interactions included) and a Timeline row. S. Deferred "for a long time" by the user on 2026-12-07. "Show in Network" was dropped earlier: `chrome.devtools.panels.openResource` opens Sources only and `chrome.devtools.network` cannot reveal a request (checked 2026-12-06). The parity research of 2026-12-17 listed it again as "copy context for AI"; still deferred, not offered.
2. **Reactivity graph view** (parity research 2026-12-17, gap 10; earlier #84). A visual graph of bindings and dependencies. L. The user closed #84 as superseded on 2026-12-14 (Data flow hops already cross components); offered only if the user asks for a new graph. The user asked for it again: built in round 93 (`reactivity-graph`, bdaca687).
3. **Firefox build, standalone or remote mode** (parity research 2026-12-17, gap 13). L. Ruled out earlier (`deferred-analysis.md`, `tool-critique-round-17.md`); the transport is `inspectedWindow.eval` only and a WebSocket bridge breaks "local only".

## User decisions 2026-12-19

- D4 "Used by" (DI as a first-level citizen, row 2): WAIT. Not built; the hook keeps its headroom.
- Open on Overview: YES. With no remembered tab the panel opens on Overview instead of Components (S, 0 hook bytes). Built 2026-12-19 (round 68): missing or unknown stored tab opens Overview; a left-out tab still falls back to Components. The e2e panel openers seed Components as the start tab.
- Q7 (tab review finding 3.81): STAY. The command palette keeps tabs and toggles only; no tab actions.
- D4 "Used by", later the same day: PICKED for round 68 ("start round 68 with 1, 2, 3, 4, 5, 6, 7, 8"), replacing the WAIT above.

## Round 68

Picked by the user on 2026-12-19 (rows 1-8 of the round 68 authorization), planned in the roadmap "Next: round 68" on HEAD `d22b03f7` (`plugin-tabs` archived there). Five OpenSpec changes, validated strict, in build order: `overview-first-and-i18n-columns` (Open on Overview; "plugin tabs" row 5), `app-switcher` ("Overview review" row 2), `services-used-by` ("Services review" row 2; "DI as a first-level citizen" row 2 and tab review 3.29), `component-warning-badges` (parity gap 8, the badge), `messaging-owner-and-causes` (round 66 "Received by names the owner"; "Update causes, part 2", Profiler activities and Components track entries). Hook estimate about 810 of the 2,499 bytes left; each hook design has a stop line.

ASK USER:

1. Warnings are captured only while the Timeline records with the Warnings layer on, so the new warning badge counts only those. Capturing them always means wrapping the page's `console.warn` for as long as DevTools is open, and Chrome would then show every Aurelia warning in the Console as coming from the extension's hook instead of the app's line. Keep capture tied to recording (default, as built), or capture always and accept that? Answered on 2026-12-21 (Q7 under round 77): only while recording.

## Round 69

Planned on 2026-12-19 by the Project Owner with the Architect, the UX expert and the DevEx expert, on HEAD `3aed3495`, from the user's "take Agent tools into next, meanwhile repeat research and comparison with others as well as review by ux-devex experts" (2026-12-19) and two read-only reports of the same day: the competitive and parity research (agent tools gaps, competitor news) and the UX/DevEx review (top 10 and per-tab items). The round 68 changes were archived in `10af8e4c` (plain move; the main specs already held their requirements, and the archive's stale rewrite of `service-registry-inspection` was dropped). OpenSpec changes (validated strict, `83b651ff`): `agent-tools-more`, `tab-review-round-69`, `round-68-leftovers`.

Hook at HEAD: `build/hook.js` 248,386 of 249,800 (1,414 left; group A may use about 1,150 so 250 stay free), `hook-plugins.js` 14,661 of 16,000, pre-hook 3,714 of 3,840.

### Group A: agent tools (picked, `agent-tools-more`)

Checked on HEAD: `src/hook/agent-tools.ts` has four tools (tree, state, Timeline rows, set one property), discovery through `devtoolstooldiscovery` from the installed hook. Estimates from reading it and the hook calls it would reuse (`install.ts` 550-680), in build order by value per byte:

| Order | Research gap | What | Est. bytes | Reuses |
|---|---|---|---|---|
| 1 | 5 | Error `cause`: `sanitizeForTransport` keeps it; error entries get `causes` (up to 5 messages); inspector Errors and Timeline error detail show "Cause: …" | ~120 (the research said 40-80 for sanitize alone; entries add ~70) | `sanitize.ts:71`, `errors.ts` `record()` |
| 2 | 2 | `name` filter on `aurelia_component_tree` → flat `matches` | ~100 | the existing `trim()` walk |
| 3 | 3 | `host` element in `aurelia_component_state`; `aurelia_component_for_element` only if the element input schema is verified | ~200 (host ~40) | `getHostElement`, `getCustomElementInfo` |
| 4 | 1 | `aurelia_read { area, id? }` over errors, warnings, router, store, services, resources, apps, activations; all masked | ~450 | `getErrors`, Timeline rows, `getRouterSnapshot`, `getStoreSnapshot`, `listContainers`/`listRegistrations`, `listResources`, `getApps`, `getPendingActivation` |
| 5 | 4 | `aurelia_profiler { action: start/stop/status }`; stops only its own recording | ~300 | `profiler.start/stop/status` |
| 6 | 8 | Guide agent section | 0 | |

Total about 1,170 against about 1,150: the profiler tool is the expected budget stop. PO judgement on A2: Profiler start/stop is a recording toggle, not an app write (no app state changes), so it stays in, with one guard found while checking the code: `profiler.stop()` returns and then resets the profile, so an agent stopping a panel recording would take the user's profile; the tool stops only what it started. Gap 8 shrank: the guide already names the four tools and the flag; it gains the new tools and "tools exist only after DevTools opened the tab".

Built 2026-12-19 (item 1): causes 178 bytes (`91e56971`); name filter, `host` and `aurelia_read` together 931 bytes (`3122b2a7`, with shorter tool descriptions and the Hide values sentence moved to the group description). `build/hook.js` 249,495 of 249,800: group A 1,109 of the 1,150 allowed, 305 bytes free. The estimates were about half the real cost.

Dropped at the budget stop, open for a later round:
- `aurelia_profiler { action: start | stop | status }` (gap 4): measured 777 bytes as built and unit-tested (stops only a recording it started, `{ trigger, ms, spans }` per activity, "Already recording" note). It does not fit in the 305 bytes left. Needs a byte cut elsewhere in the hook or a raised bar (the user's call). Built in round 70 (dd27e34f).
- `aurelia_component_for_element { element }` (gap 3, ~160 est.): not built. The devtools-mcp third-party tools guide does not say how an `inputSchema` declares an element input or what `execute` receives for it (only "DOM elements are handled via special UIDs"); the source was not checked. `host` in `aurelia_component_state` (element output) is built. Built in round 74 (76927022).

Not picked from the research: gap 6 (a component's dependencies tool, ~150-250) and gap 7 (owner and definition source tool, ~150), no bytes left after 1-5; gap 9 blocked (no track-click API); gap 10 deferred long-term (#84); gap 11 needs an SSR fixture; gap 12 = A1; gap 13 = A2; gap 14 cleanup only.

### Group B: UX/DevEx review (picked, `tab-review-round-69`, 0 hook bytes)

Every row checked on HEAD `3aed3495`:
- Top 1 Timeline detail header: open (`timeline-tab.ts:139` drops the title, no header). Picked.
- Top 2 i18n and Validation listboxes: open (`<tr click>` rows). Picked.
- Top 3 i18n count announced: open (`i18n-tab.ts:154` "N of M keys match"; `panel-app.ts:575` skips " of "). Picked (shared `matchesText`).
- Top 4 Overview "This page" errors link: open (`overview-tab.ts:98` `tab: 'components'`). Picked.
- Top 5 Overview plugin links: open (`overview-tab.html:38`). Picked.
- Top 6 Validation way back: open (no Select in Components). Picked.
- Top 7 first-run hint: U3, not built.
- Top 8 Refresh placement: U1, not built; the guide's Refresh list (near line 172) is fixed instead.
- Top 9 i18n noise: open (footer, Namespace column, detail repeats, checkbox). Picked, plus N1 (locale title) in the same file.
- Top 10 bare h3 sections: open. Picked.
- Smaller, picked: TL2 "(3×)" → "(3 times)" (`timeline-tab.ts:194`, also in the Warnings spec); RT1 Router path equal to the header (`router-tab.ts:377`); M1 "Page memory – – –" (`memory-tab.ts:327`; the existing spec already says no row when not isolated, so this is a code-to-spec fix); ST1 Store origin after the state tree (`store-tab.html:250`); PL1 Plugins title twice (`plugin-content.html:9`); P1 Profiler list too tall when narrow (the narrow half only: at most 3 rows below 480 px).
- Dropped as done: the guide's "opens on Components the first time" (already Overview at `user-guide.md:149` and 178); T2 narrow switcher (round 68, icon below 900 px since `3aed3495`).
- Known limit of P1, accepted for this round: below 480 px `profiler-tab.css` caps the list with `min(var(--split-start), 3 rows)`, and `split-pane` always sets `--split-start` inline, so dragging the separator cannot make the list taller and its `aria-valuenow` reports the uncapped size. Later fix: let `split-pane` take a narrow default or `max-start` that it clamps itself, so dragging and the aria values stay right.
- Not picked this round (small, recorded for later): O2 Overview fact inset, O3 "Store default" wording, I1 computed "get"/"get set" place, I2 star toggle look, S1/S2 Services header summary and container name, R1 Resources header summary, RT2 Router lowercase fact labels, RT3 History details cut, P2 legend chips vs keys, P3 Profiler vs Timeline chip look, M2 Memory uppercase heading, M3 Memory column menu place, MS1 Subscribers "Owner" column after round 68 (check in QA), V1 "Ran" → "Validated", PL2 Plugins status bar, E1 Sources pane Refresh icon, T3 palette screenshot.

### Group C: round 68 leftovers (picked, `round-68-leftovers`, 0 hook bytes)

- Services Used by error notice 16 px off its header: fix the shared rule found by measuring first.
- QA question, PO decision: a container listed only for framework registrations reads "framework only" in the tree while the Framework chip is off and the filter is empty, instead of "0 services".
- Specs follow `3aed3495` (narrow switcher at 900 px; a DevTools selection while the panel shows keeps the scope); found while checking: the archived specs still said 720 px and "any selection widens".
- e2e: Aurelia 1 `?twoApps`, pick `second-app`, wait 2 s, Messaging keeps only App 2.
- Docs screenshot spec: the app switcher (menu open) and the warning badge.

ASK USER (open; the defaults are what round 69 builds):

- A1. Agent tools without opening DevTools? It needs `build/hook.js` in `web_accessible_resources` (any site can then read the file) or pre-hook bytes (3,714 of 3,840, no room). Default NO: tools exist only after DevTools installed the hook.
- A2. Agent tools that write beyond one property (call a method, dispatch a store action, navigate)? Default NO. The PO counted Profiler start/stop as a recording toggle, not a write (built with "stops only its own recording").
- U1. Refresh in the status bar (bottom right) on every tab, as Overview has it? Default NO (Refresh stays in each toolbar).
- U2. When an open optional tab (Router, Store, i18n, Validation, Plugins) disappears, fall back to Overview instead of Components? Default: Components.
- U3. A one-line first-run hint on Overview ("Alt+P picks a component. Ctrl+K finds any tab or component") until the picker or palette is first used? Default: no hint.
- U4. Validation "Renderers: none" as a warning on Aurelia 1 only ("errors are not shown on the page")? Default: a plain fact on both.
- Round 68 question 1 (still open): capture Aurelia warnings always, or only while the Timeline records with the Warnings layer? Default: only while recording.

## Round 70

Planned on 2026-12-19 by the Project Owner with the Architect and the UX expert, on HEAD `b7e3be11`, from the user's standing round loop and the round 70 authorization (three groups from "Round 69"). Round 69's three changes were archived in `b7e3be11` (plain move; the main specs already held their requirements; open only QA and the user's manual check, agent-tools task 7.3). OpenSpec changes (validated strict, `95108e7f`): `hook-headroom-profiler-tool`, `polish-round-70`.

Hook at HEAD: `build/hook.js` 249,498 of 249,800 (302 left), `hook-plugins.js` 14,661 of 16,000, pre-hook 3,714 of 3,840.

### Group A: hook headroom, then the Profiler agent tool (picked, `hook-headroom-profiler-tool`)

Checked on HEAD by reading `dist/build/hook.js` and `src/hook/`: no behaviour-free cut is left in dead code (Rollup drops unused exports; round 60's leads are done), but the minified hook spells out long built-in statics each time, and two style sheets keep their source spacing. Cuts in build order, estimates from source occurrences × saved bytes (a call through a two-letter alias costs 3 bytes):

| Order | Cut | Occurrences in `src/hook` | Est. bytes |
|---|---|---|---|
| 1 | `Array.isArray` alias | 70 | ~750 |
| 2 | `Object.getPrototypeOf` alias | 23 (+1 in `subscribe-recorder.ts`, kept) | ~400 |
| 3 | `Object.getOwnPropertyDescriptor` alias | 15 (+1 kept) | ~390 |
| 4 | `Object.keys` alias | 44 | ~370 |
| 5 | `Object.defineProperty` alias | 12 (+2 kept) | ~200 |
| 6 | `Object.entries` alias | 12 | ~120 |
| 7 | Compact overlay and update-flash CSS (`overlay.ts:36`, `updates.ts:66`) | 2 | ~150 |

Total about 2,380; the target is at least 1,100. Not aliased: `JSON.stringify`/`JSON.parse` (unit tests spy on them, an alias would bypass the spy), anything in `src/shared` (panel code) and `subscribe-recorder.ts`/`devtools-optout.ts` (bundled into the pre-hook). Then `aurelia_profiler { action: start | stop | status }` (777 bytes measured in round 69) only if `build/hook.js` stays at or under 249,550; else it is removed and the measured numbers are recorded here.

### Group B: small UX items (picked, `polish-round-70`, 0 hook bytes)

Every row checked on HEAD `b7e3be11`:
- O2 Overview fact inset: open (`.facts` padding `--space-3` in `panel-app.css:391`; the header and lines use `--space-4`). Picked.
- O3 "Store default": open (`overview-tab.ts:91` names only). Picked: "1 store · default".
- I1 computed "get"/"get set" place: open (`computed.png`; `inspector-view.html:377`). Picked.
- I2 star toggle look: dropped as done. The shared `star-btn` (`inspector-view.ts:611`) renders ☆ unstarred and ★ starred on both surfaces; `elements-pane.png` and `more-actions.png` both show ☆.
- S1/S2 Services header summary and container name: open (`services-tab.html:89` lifetime · state only). Picked: "singleton · created · in Root container", key kind in the header and no Registration section when the key kind is its only fact and there is no Registered in list.
- R1 Resources header summary: open (`resources-tab.html:53` name only). Picked: "custom element · 2 rendered".
- RT2 Router lowercase fact labels: open (`router-tab.ts:377-382`). Picked: "Path", "Final path", "Component", "Title".

### Group C: round 69 QA ponytail leftovers (picked, `polish-round-70`, 0 hook bytes)

- `PLUGIN_TABS` (`overview-tab.ts:57`) stores labels equal to their keys: picked, name to tab id only.
- Profiler narrow-list known limit (`profiler-tab.css:250` CSS cap against the inline `--split-start`): picked as `split-pane` `stackedStart` (px default for the stacked layout while no size is stored), the CSS cap removed. Accepted side effect: the Profiler's stacked default is 3 rows at every stacked width (below 720 px), not only below 480 px. Stop rule: more than about 25 changed lines in `split-pane.ts`, or another tab's split changes, means revert and keep the limit recorded.

Not picked this round (still recorded under "Round 69"): RT3, P2, P3, M2, M3, MS1, V1, PL2, E1, T3; research gaps 6 and 7; `aurelia_component_for_element`.

ASK USER (open; the defaults are what round 70 builds, nothing in round 70 depends on them):

- A1. Agent tools without opening DevTools? Default NO: tools exist only after DevTools installed the hook.
- A2. Agent tools that write beyond one property (call a method, dispatch a store action, navigate)? Default NO. Profiler start/stop counts as a recording toggle, not a write.
- U1. Refresh in the status bar on every tab? Default NO.
- U2. Fall back to Overview instead of Components when an open optional tab disappears? Default: Components.
- U3. A one-line first-run hint on Overview? Default: no hint.
- U4. Validation "Renderers: none" as a warning on Aurelia 1 only? Default: a plain fact on both.
- Round 68 question 1: capture Aurelia warnings always, or only while the Timeline records with the Warnings layer? Default: only while recording.

## Round 71

Planned on 2026-12-19 by the Project Owner with the Architect and the DevEx expert, on HEAD `5ebb25cf`, from the user's standing round loop and the round 71 authorization (two groups). Round 70's two changes were archived in `5ebb25cf` (specs already in sync; open only the user's manual check, task 4.3 of `hook-headroom-profiler-tool`). Round 70 QA's D1 and D2 were fixed in `8e006edc`. OpenSpec changes (validated strict, `0af7dc46`): `agent-read-dependencies-definition`, `round-70-leftovers`.

Hook at HEAD: `build/hook.js` 248,757 of 249,800 (1,043 left), `hook-plugins.js` 14,632 of 16,000, pre-hook 3,714 of 3,840.

### Group A: agent tools gaps 6 and 7 (picked, `agent-read-dependencies-definition`)

Checked on HEAD: `aurelia_read` already maps an area to a hook call with an optional id, masks the result and checks the id for `activations`; the hook already has `getEnhancedDISnapshot` (Dependencies, Aurelia 1 and 2, `di-snapshot.ts`) and `getDefinition` (`definition.ts`, both versions), and `getComponentByKey` carries `declaredIn` (`component-info.ts:252`). So both gaps are built as two `aurelia_read` areas, not two tools:

| Order | Gap | What | Bytes |
|---|---|---|---|
| 1 | 6 | `dependencies`: the component's DI snapshot (key, answering container, lifetime, shadowed, held, chain) | ~120 |
| 2 | 7 | `definition`: definition facts plus `declaredIn` when another template declared it | ~80 |

Measured with a throwaway prototype of both (reverted): `build/hook.js` 248,956 (+199), 844 left; with the unknown-id error about +250. Stop rule: above 249,400 keep `dependencies` only and record `definition` with its measured cost here. `natives.ts` aliasing of `Object.keys`/`defineProperty`/`entries` is not needed and stays skipped. Not in `definition`: the class's source file and line (page JavaScript cannot read where a function is defined; the panel's Sources and Editor buttons cover it). Aurelia 1: both areas work; `declaredIn` never appears there (its tree already follows the declaring template), as in the inspector.

### Group B: round 70 ponytail leftovers (picked, `round-70-leftovers`, 0 hook bytes)

Checked on HEAD:
- (3) Split-pane start before the first measure: open (`split-pane.ts` `startSize` clamps 0 to `minStart`, 160 for the Profiler, before the first ResizeObserver callback). Picked: `stackedStart` or `minStart` while the width is 0.
- (4) Services Registration blink: open (`services-tab.ts:488` `keyKindOnly` reads `!this.registeredIn`, `null` while loading). Picked: decide from `holdersOf(selected)`, which is known at selection; no loading flag.

Not picked this round (still recorded under "Round 69"): RT3, P2, P3, M2, M3, MS1, V1, PL2, E1, T3; `aurelia_component_for_element` (element input schema still unverified).

After round 71 nothing from the authorized lists is left buildable without a user answer or a new authorization: the "Round 69" not-picked review rows need the user to authorize them, `aurelia_component_for_element` needs the element input format checked first, and the rest waits on the questions below.

ASK USER (open; the defaults are what round 71 builds, nothing in round 71 depends on them):

- A1. Agent tools without opening DevTools? Default NO: tools exist only after DevTools installed the hook.
- A2. Agent tools that write beyond one property (call a method, dispatch a store action, navigate)? Default NO. Profiler start/stop counts as a recording toggle, not a write.
- U1. Refresh in the status bar on every tab? Default NO.
- U2. Fall back to Overview instead of Components when an open optional tab disappears? Default: Components.
- U3. A one-line first-run hint on Overview? Default: no hint.
- U4. Validation "Renderers: none" as a warning on Aurelia 1 only? Default: a plain fact on both.
- Round 68 question 1: capture Aurelia warnings always, or only while the Timeline records with the Warnings layer? Default: only while recording.

## Round 72

Planned on 2026-12-19 by the Project Owner with the Architect and the UX expert, on HEAD `2b77d099`, from the user's standing round loop and the user's answers of 2026-12-19. Round 71 QA's D1 was fixed in `d9a823ca`; both round 71 changes were archived in `a9591a10` with only QA and the user's manual check open (plain move, specs already in sync). OpenSpec changes (validated strict, `2b77d099`): `status-bar-refresh`, `overview-fallback-renderers-warning`, `overview-first-run-hint`.

Hook at HEAD: `build/hook.js` 249,030 of 249,800 (770 left), `hook-plugins.js` 14,632 of 16,000, pre-hook 3,714 of 3,840. Round 72 is panel code only: 0 hook bytes.

### User answers (2026-12-19), the open questions of rounds 69-71

- A1. Agent tools without opening DevTools: **NO** (answered). Tools exist only after DevTools installed the hook, as today.
- A2. Agent tools that write beyond one property: **NO** (answered). `set_property` stays the only write; Profiler start/stop stays.
- U1. Refresh in the status bar on every tab: **YES** (answered). Bottom right on every tab, as Overview has it; one Refresh per tab, none in the toolbar; keep the keyboard shortcut, the accessible name, the busy state and the Components-header button style. Picked: `status-bar-refresh`.
- U2. Fallback tab when an open optional tab disappears: **Overview** (answered). Picked: `overview-fallback-renderers-warning`.
- U3. First-run hint on Overview: **YES** (answered). "Alt+P picks a component. Ctrl+K finds any tab or component" with the real shortcut texts, until the picker or the palette is first used; in the existing preferences storage, dismissible, no setting. Picked: `overview-first-run-hint`.
- U4. Validation "Renderers: none" as a warning on Aurelia 1 only: **YES** (answered). Aurelia 2 keeps the plain fact. Picked: `overview-fallback-renderers-warning`.
- Not answered, defaults kept: warning capture stays tied to Timeline recording (round 68 question 1); the unpicked "Round 69" review rows (RT3, P2, P3, M2, M3, MS1, V1, PL2, E1, T3) stay unbuilt.

### Checked against HEAD

- U1: `StatusSource.statusRefresh` already exists (`src/panel/status.ts`), but only Overview sets it and the footer hard-codes `things="apps"` (`panel-app.html:120`). Refresh today: Overview (status bar), Components, Services, Resources, Messaging (Subscribers toolbar only), Router (Routes row only, not History), Store, i18n, Validation (its toolbar holds nothing else), Plugins (detail toolbar). Timeline, Profiler and Memory have none and get none (recorders). Plugins has no `statusItems`, so no bar today; it gets "N panels". In-content Retry and empty-state Refresh buttons and the Elements and Sources panes' Refresh stay. **Finding:** the shared `refresh-button` has no keyboard shortcut and no busy state on HEAD (no `aria-keyshortcuts`, no `disabled` binding, no Refresh entry in `SHORTCUTS`); the tabs' busy indicators (Components tree busy, Store dimmed content with progress bar, Messaging progress line) are in content and stay. So "keep" carries over the name, tooltip, word and look; nothing is added (U5 below).
- U2: `panel-app.ts:446` (`refreshOptionalTabs`) and `:451` (`showAvailableTab`) set `'components'`; both become `'overview'`; the "<Tab> tab closed: no <thing> on this page" announcement stays. Overview is always in the bar on a detected page and is already the first-run default.
- U3: preferences are `localStorage` via `readPref`/`writePref` (no permission). Every panel picker start goes through `togglePicker` (button, Alt+P, palette action); the palette opens only in `PanelApp.onKeydown`. Shortcut texts come from `SHORTCUTS` ("Alt+P", "Ctrl+K / Cmd+K"; Cmd on macOS with the Profiler's platform test). Hint shows only with at least one app; `overview.png` stays without it (the screenshot spec marks it used).
- U4: `validation-tab.ts:92` returns `'none'`; `snapshot.version === 1` is known. The Aurelia 1 fixture's `plugin-demo` controller adds no renderer, so the warning is testable there; the Aurelia 2 fixture shows `validation-container`.

### Build order

| Order | Item | Change | Size |
|---|---|---|---|
| 1 | U1 Refresh in the status bar on every tab | `status-bar-refresh` | M (nine tabs, footer, e2e selectors, docs) |
| 2 | U2 Overview fallback and U4 Aurelia 1 Renderers warning | `overview-fallback-renderers-warning` | S |
| 3 | U3 first-run hint | `overview-first-run-hint` | S |

After round 72 nothing is left buildable without a user answer or a new authorization: the "Round 69" not-picked review rows need the user to authorize them, `aurelia_component_for_element` needs its element input format checked first, and the questions below are open.

ASK USER (open; the defaults are what round 72 builds):

- U5. Refresh has no keyboard shortcut and no busy state today (see "Checked against HEAD"). Add a Refresh shortcut (for example Alt+R; F5 and Ctrl+R belong to DevTools) and a disabled-while-reading state to the status bar button? Default NO: the button moves as it is.
- Round 68 question 1: capture Aurelia warnings always, or only while the Timeline records with the Warnings layer? Default: only while recording.
- The unpicked "Round 69" review rows (RT3, P2, P3, M2, M3, MS1, V1, PL2, E1, T3): build them? Default: not built.

## Round 73

Planned on 2026-12-19 by the Project Owner with the Architect and the UX expert, on HEAD `19004d66`, from the user's standing round loop and the user's decision of 2026-12-19: build all the unpicked "Round 69" review rows (details in the 2026-12-19 UX review). Round 72 QA passed; its three changes were archived in `19004d66` with only the user's manual check open (plain move, specs already in sync). OpenSpec changes (validated strict, `578b1806`): `profiler-legend-chips`, `tab-polish-round-73`, `sources-refresh-palette-shot`.

Hook at HEAD: `build/hook.js` 249,030 of 249,800, `hook-plugins.js` 14,632 of 16,000, pre-hook 3,714 of 3,840. Round 73 is panel code and docs only: 0 hook bytes.

### Checked against HEAD

| Row | State at HEAD | Pick |
|---|---|---|
| P2 Profiler legend keys | The keys "Waiting" and "Reading the body" are already plain spans without a chip border (`profiler-waterfall.html:10-11`); missing: a divider before them and hiding them below 420 px (the waiting segment has no title yet, the read segment has one) | built, `profiler-legend-chips` |
| P3 Profiler vs Timeline chips | Profiler chips hold a 10 px colour swatch; Timeline chips show the layer colour as a pressed bottom border (`timeline-tab.css:75-80`). Pick the Timeline underline; the chip already carries `wf-<type>`, so it knows its colour | built, `profiler-legend-chips` |
| M2 Memory uppercase heading | Open: `h2.memory-section-title` with `text-transform: uppercase` (`memory-tab.css:83-90`) | built, `tab-polish-round-73` |
| M3 Memory Columns button | Open: inside `th.memory-measure` (`memory-tab.html:33`). The i18n Keys and Missing tables use the same inline place; not in the row, recorded only | built, `tab-polish-round-73` |
| RT3 Router History Details | Open: the cell has no title, the row's title is the channel. Pick the cell title; Details stays resizable | built, `tab-polish-round-73` |
| MS1 Messaging Subscribers Owner | Round 68's owner landed: the cell reads `<owner>` when known, else the site (`messaging-tab.ts:936`). Open: the header still says "Owner" over a column of sites. Pick: "Subscribed at" in the header and the Columns menu when no shown row has an owner | built, `tab-polish-round-73` |
| V1 Validation "Ran" | Open (`validation-tab.html:84`) | built, `tab-polish-round-73` |
| PL2 Plugins status bar | **Done at HEAD**: round 72 `status-bar-refresh` gave Plugins "N panels" and the status bar Refresh (`plugins-tab.ts:63-67`) | dropped, nothing to build |
| E1 Sources pane Refresh | Open: icon-only `tool-btn` right before "Read only" (`sources-app.html:5-16`). Pick the shared `refresh-button` with the word ("Refresh values"); no divider needed | built, `sources-refresh-palette-shot` |
| T3 palette screenshot | Open: no palette case in `e2e/docs/screenshots.spec.ts`, no image in Antora. The builder adds the case and the `index.adoc` reference; QA's run makes the image | built, `sources-refresh-palette-shot` |

### Build order

| Order | Item | Change | Size |
|---|---|---|---|
| 1 | P2, P3 Profiler legend and chip look | `profiler-legend-chips` | S |
| 2 | M2, M3, RT3, MS1, V1 Memory, Router, Messaging, Validation | `tab-polish-round-73` | S-M (four tabs, one layout check) |
| 3 | E1 Sources pane Refresh, PL2 check, T3 palette screenshot case | `sources-refresh-palette-shot` | S |

Not in round 73: round 74 (already authorized: `aurelia_component_for_element`, plugin value editing and Timeline layers, SSR/hydration inspection, Chrome 151 promises with `minimum_chrome_version` 151; planned next round); the i18n Columns button place (same pattern as M3, not in the user's list); screenshots (QA's run, once).

ASK USER (open; the defaults are what round 73 builds):

- U5. A keyboard shortcut for the status-bar Refresh and a disabled state while reading. Default NO: nothing built.
- Round 68 question 1: capture Aurelia warnings always, or only while the Timeline records with the Warnings layer? Default: only while recording.
- U6 (new). The i18n Keys and Missing tables put their Columns button inside the Key header cell, as Memory does today (M3). Move them to the row end the same way? Default NO: only Memory moves this round.

## Round 74

Planned on 2026-12-20 by the Project Owner with the Architect and the UX expert, on HEAD `e5a9e1bb` (round 73 archived with only the user's manual check open, plain move), from the user's decisions of 2026-12-19: four items. Every item was checked against HEAD first. OpenSpec changes (validated strict, `b15d8ac4`): `chrome-151-promises`, `agent-component-for-element`, `hydrated-apps`.

Hook at HEAD: `build/hook.js` 249,030 of 249,800 (770 free), `hook-plugins.js` 14,632 of 16,000, pre-hook 3,714 of 3,840. Prototypes built on HEAD and reverted measured each item's hook bytes.

### Checked against HEAD

| Item | State at HEAD | Hook bytes (measured) | Pick |
|---|---|---|---|
| Chrome 151 Promise forms, `minimum_chrome_version` 151 | `@types/chrome` 0.2.8: Promise forms since Chrome 151 for `inspectedWindow.eval` (`{ result, exceptionInfo }`), `getResources`, `Resource.getContent`, `network.getHAR`; `panels.create`, `createSidebarPane`, `setExpression`, `setObject`, `openResource` only since Chrome 152 (they stay callbacks). Sites: `devtools.ts` (`evalIn` and 8 direct `eval` calls), the host's `evalAt` and `pageDocuments`, `open-resource.ts` (3 `getResources`, 2 `getContent`). Dead gates at 151: the Performance track "Needs Chrome 128" state, the hook's `typeof WeakRef`/`FinalizationRegistry` fallbacks. Playwright Chromium is 151.0.7922.34, so 151 keeps the e2e running (152 would not) | -128 (guards dropped) | built, `chrome-151-promises` |
| `aurelia_component_for_element` | Not built; held since round 69 for the element input format. The user's research (2026-12-19) gives it: top-level `{ type: 'object', 'x-mcp-type': 'HTMLElement' }`, `execute` gets an `Element`, guard with `instanceof Element`. No chrome-devtools-mcp source on this machine to read. `overlay.nearest` already gives the Inspect pick for both versions | +481 | built, `agent-component-for-element` |
| #85 rest: plugin value editing, plugin Timeline layers | **Done at HEAD**: round 42 `plugin-extras-b` built `onEdit` with `editPluginValue` (Plugins tab and inspector sections) and `timeline(record)` with the Plugins layer chip (`src/hook/plugins.ts:21-22,132-163`, `plugins-tab.ts:39`, `timeline-tab.ts:38`, specs `plugin-api`, `timeline-tab-ui` "Plugins chip"); closed in round 43 (archive `77e4d998`). The fixtures' Cart plugins use both. Only the npm helper is left, and publishing stays out | 0 | dropped, nothing to build (ASK USER A3) |
| SSR/hydration inspection | Missed at HEAD: rc.2 `Aurelia.hydrate()` (`@aurelia/runtime-html` `aurelia.ts:108-117`) skips `start()`, so no `$aurelia` and no `au-started`; `apps.ts:21-25` scans only `$aurelia`. The root controller has `$au` on its host and a public `ssrScope`. Detection already scans `$au`. Aurelia 1 has no hydrate | +210 | built, `hydrated-apps` |

Total after all three: about 249,593 of 249,800. If a real build is over, item 2's description is shortened first; the bar is never raised.

### Build order

| Order | Item | Change | Size |
|---|---|---|---|
| 1 | Chrome 151 Promise forms, minimum 151, dead gates, docs; small extra: Sources pane pause-read flake if a unit test confirms it | `chrome-151-promises` | M (many test mocks) |
| 2 | `aurelia_component_for_element` | `agent-component-for-element` | S |
| 3 | Hydrated apps: fixture page, app-list fallback, "Hydrated" in the Overview | `hydrated-apps` | M (fixture) |

Not in round 74: #85 plugin value editing and Timeline layers (built in round 42; A3); the #85 npm helper (publishing stays out); U5, U6 and the guide sentence on `performance_analyze_custom_track` (open questions, defaults hold); screenshots (QA's run, once).

ASK USER (new; the defaults are what round 74 builds):

- A1. Chrome 152 would also give Promise forms to `panels.create`, `createSidebarPane` and `openResource`, but the e2e's Playwright Chromium is 151, so the e2e could not load the extension. Default: stay at 151, those three keep callbacks.
- A2. `aurelia_component_for_element` follows your research note; no chrome-devtools-mcp source was on this machine to confirm the element input. Please try one call with chrome-devtools-mcp (manual check). Default: built to the note.
- A3. Plugin value editing (`onEdit`) and plugin Timeline layers (`timeline(record)`) were built in round 42 and closed in round 43. Did you mean something more, for example the built-in i18n and Validation plugins recording Timeline rows (locale changes, validation runs)? Default: nothing built.

## Round 75

Planned on 2026-12-20 by the Project Owner with the Architect and the UX expert, on HEAD `0120499b` (round 74 archived in `903e25a3` with only the user's manual check open, plain move), from the user's decisions of 2026-12-20: A3 yes, U6 yes, the guide sentence yes, U5 no. A2 (`aurelia_component_for_element` through a real chrome-devtools-mcp) is the lead's own check; the lead's `0120499b` already found the Aurelia 1 root for view elements with chrome-devtools-mcp 1.17.0. OpenSpec changes (validated strict, `ef971f9b`): `i18n-columns-place`, `builtin-plugin-timeline`.

Hook at HEAD: `build/hook.js` 249,689 of 249,800 (111 free), `hook-plugins.js` 14,632 of 16,000, pre-hook 3,714 of 3,840. Prototypes built on HEAD and reverted measured each item's bytes.

### Checked against HEAD

| Item | State at HEAD | Hook bytes (measured) | Pick |
|---|---|---|---|
| U6 i18n Columns button place | Keys and Missing put `column-menu` inside the Key `th` (`i18n-tab.html:45,129`, `i18n-tab.css:106-111` inline override); Memory moved its own to a zero-height caption in round 73 (`memory-tab.html:30`, `memory-tab.css:43-50`) | 0 | built, `i18n-columns-place` |
| Guide sentence on `performance_analyze_custom_track` | Tool checked in chrome-devtools-mcp `docs/tool-reference.md` (`main`, 2026-12-20): one of four performance tools, parameters `pageId`, `trackName`, optional `trackGroup`, `min`, `max`, `pageIdx`, `pageSize`; works on the trace summary's custom tracks; no category flag. The hook's track group is "Aurelia" (`performance-track.ts:37`). Neither the guide nor Antora names it | 0 | built, `i18n-columns-place` (docs) |
| A3 i18n Timeline rows | Built-ins have no `timeline`; `syncTimeline` serves registered plugins only and returns early when nothing changes, so a late `hook-plugins.js` gets no `record`. i18next `languageChanged` fires for `setLocale` on both versions (Aurelia 2 `i18n.ts:157-164`, aurelia-i18n `changeLanguage`); `on`/`off` need no patch | `hook.js` +22 (`pluginKit` `record`), `hook-plugins.js` part of +971 | built, `builtin-plugin-timeline` |
| A3 Validation Timeline rows | `ValidationController.validate` resolves to `{ valid, results, instruction }` on both versions and `validateBinding` goes through it (Aurelia 2 `validation-controller.ts:367-451`, aurelia-validation `:839-1019`); the class is reachable only through an instance (DI factory) | `hook-plugins.js` part of +971 | built, `builtin-plugin-timeline` |
| U5 Refresh shortcut and busy state | Declined by the user | 0 | not built |

Not picked: handing `timeline(record)` to the built-ins through `syncTimeline`, measured +108 without and +161 with a hand-off for a late script (over the bar). Total after the round: `hook.js` about 249,711, `hook-plugins.js` about 15,600; no headroom cut needed.

### Build order

| Order | Item | Change | Size |
|---|---|---|---|
| 1 | i18n Columns button place, guide sentence | `i18n-columns-place` | S |
| 2 | i18n Timeline rows and the shared frame (kit row function, host loader, Plugins chip) | `builtin-plugin-timeline` | M |
| 3 | Validation Timeline rows | `builtin-plugin-timeline` | S |

ASK USER (new; the defaults are what round 75 builds):

- A4. Validation controllers are found when recording starts, so a form that opens later (no controller on the page at Record) adds no validation rows until the Timeline restarts. Finding them later costs a tree walk per run. Default: keep the limit, say it in the guide.
- A5. A validation run that throws (a failing custom rule) adds no Timeline row; its error shows in the Errors layer only if the app does not catch it. Default: no row.

## Round 76

Planned on 2026-12-20 by the Project Owner with the Architect and the UX expert, on HEAD `66d7eb78` (round 75 archived in `c82b63c6` with only the user's manual check open, plain move), from the user's decisions of 2026-12-20: A5 yes, A4 yes; byte bars set by the user (`hook.js` 260,000, `hook-plugins.js` 20,000, pre-hook 4,096; the earlier 249,800, 16,000 and 3,840 were set by agents). OpenSpec change (validated strict, `048097fd`): `validation-timeline-late-and-failed`.

Bytes at HEAD: `build/hook.js` 249,711 of 260,000, `hook-plugins.js` 15,959 of 20,000, pre-hook 3,714 of 4,096. A prototype on HEAD, reverted, measured each item.

### Checked against HEAD

| Item | State at HEAD | Bytes (measured) | Pick |
|---|---|---|---|
| A5 failed-run rows | `src/hook-plugins/timeline.ts` drops a rejected `validate` (`() => {}`). Both versions reject through the promise chain (Aurelia 2 `async`, aurelia-validation `finishValidating.then(execute)`), never synchronously. The Errors layer titles rows with the raw message (`errorText`); Hide values masks Timeline rows on Save and for agents, not in the hook | `hook-plugins.js` +95 (16,054) | built, item 1 |
| A4 controllers created after Record | Only prototypes of controllers found at Record are wrapped (`shortcut:` comment). Aurelia 2: `registerFactory(IValidationController, new ValidationControllerFactory())` in the root container's factory map, which every child shares; `newInstanceForScope` reaches `getFactory(key).construct`; the class itself is not reachable, so the factory's `construct` is wrapped. Aurelia 1: `ValidationErrorsCustomAttribute.inject()` returns `Lazy.of(ValidationController)` and the plugin registers it globally, so `aurelia.resources.getAttribute('validation-errors').target.inject()[1].key` is the class. No aurelia-core checkout on this machine; read in the fixtures' `node_modules` (2.0.0-rc.2, aurelia-validation 2.0.0) | `hook-plugins.js` +602 (16,656) | built, item 2 |

Not picked: wrapping `Container.prototype.invoke` on Aurelia 1 (a check on every DI call while recording; the attribute's `Lazy` key reaches the class without it); a hook-side mask of the failed message (no other error text is masked in the hook). `build/hook.js` does not change.

### Build order

| Order | Item | Change | Size |
|---|---|---|---|
| 1 | A5 failed-run rows | `validation-timeline-late-and-failed` | S |
| 2 | A4 controllers created after Record | `validation-timeline-late-and-failed` | S-M |

ASK USER: none new. Defaults the round builds: the failed row's title is "Validation failed: <message>" with `Object` and `Property` detail and no `Rules` or `Errors`; the message is masked like the Errors layer's rows (on Save and for agents by Hide values, raw in the panel).

## Round 77

Planned on 2026-12-21 by the Project Owner with the Architect and the UX expert, on HEAD `40b042fa` (round 76 QA passed; archived in `5922c036`; the 2026-12-21 UX re-review `docs/team/tab-review-2026-12-21.md` and parity research `docs/team/parity-research-2026-12-21.md` recorded in `40b042fa`). OpenSpec changes (validated strict): `sources-pane-paused-this`, `search-by-class-name`.

Bytes at HEAD: `build/hook.js` 249,711 of 260,000, `hook-plugins.js` 16,655 of 20,000, pre-hook 3,714 of 4,096.

### User decisions 2026-12-21

Later rounds build these; each round plans from this list.

- (a) ALL UX findings of `docs/team/tab-review-2026-12-21.md` are authorized: the top 15 (2.1-2.15), the 13 consistency rules (1.1-1.13) and the 86 per-tab findings (3.1-3.86). Planned split: round 78 the 13 rules plus the Q5 renames; round 79 top 2.1-2.8 plus the Profiler, Router and Inspector small findings; round 80 top 2.9-2.15 plus the agent tools (with Q1) and Components (with Q4); round 81 the remaining small findings in Services, Resources, Memory, Messaging, Plugins, Settings; round 82 docs and onboarding small findings and the stale screenshots (`router-history.png`, `messaging-subscribers.png`, `messaging-child-aggregator.png`).
- (b) Q1 YES: an agent tool can start the Timeline like the Profiler, stopping only its own recording. Q2 YES: the Sources pane follows the paused frame's `this` (finding 3.65), built in round 77. Q3 NO: built-in template controller Properties stay where they are; 2.7 becomes only "start that section closed". Q4: fix the Components attribute count (3.3). Q5 YES: Lifetime becomes Registration (3.18), the Timeline Event becomes DOM event (3.28). Q6 OPEN: the manifest name stays AureliaDevTools until the user answers (3.81 waits). Q7: warnings only while recording.
- (c) Upstream aurelia/devtools issues checked 2026-12-21: all addressed except #7 (search by class name), built in round 77. A right-click context menu entry (needs `contextMenus`) is NOT wanted. Competitor gaps G1-G13 of the parity research are not picked.

### Checked against HEAD

| Item | State at HEAD | Bytes | Pick |
|---|---|---|---|
| 1a Sources pane stale value on Aurelia 1 | Value reads (`selectComponentByKey`; `getPropertySnapshot` in `refreshSelectedValues` and the fallback poll) answer through `inspectedWindow.eval`, property pushes arrive as runtime messages from the content script; nothing orders the two. `selectSeq` drops older selection reads only. A read made at the pause whose answer lands after the resumed page's push rolls the row back to the old value; the e2e reads 0 (possibly still from before the pause) and resumes at once, so pause reads can be in flight. No test-side workaround in `sources-pane-devtools.spec.ts` to remove | 0 | built, item 1 (`sources-pane-paused-this` D1; a unit test must fail at HEAD first) |
| 1b Sources pane paused `this` (Q2, 3.65) | The pane reads only the last selection (`sources-app.ts`). Extension evals at a pause run in the selected frame (the shadowing-locals e2e relies on it), so the top-level `this` is the frame's `this`; the hook already maps `$controller` and view-models to ids (`console-refs.ts` `controllerOf`, `viewModelToInstanceId`). UX: a muted toolbar note "Paused in <name>" / "Last selected" before "Read only", no new line in the 200 px sidebar | `hook.js` +64 (prototype on HEAD, reverted: 249,775) | built, item 1 (`sources-pane-paused-this` D2-D4) |
| 2 Show in Services alignment | Already aligned: `inspector-view.ts` `showDependency` starts from the owner the row names (`11267e03`, round 64) and, for an Aurelia 1 Root without an owner id, at the app root (`98c8153d`); unit (`tests/inspector-view.spec.ts`, `tests/services-tab.spec.ts`) and e2e (`services.spec.ts` "…selects its registration in the container that answers it" on v2 `service-scope` → Root container; `aurelia1-devtools.spec.ts` profile-card EventAggregator → Root container) cover both versions; the guide already says "in the container the row names". The round 64 note in "Double registrations" is stale | 0 | dropped, nothing to build |
| 3 Warnings by component | Already built: round 61 `warning-owners` (a Warning row carries `componentId`/`componentName` of the lifecycle running at the warning, else the recorded event handler's owner; spec `timeline-recording`), shown in the Timeline Component column with "Select in Components" in the detail like every other row; round 68 added the Components "N warnings" badge. Measure: each fixture has one warning source, "Warn twice" (`app.ts:134`, `app.js:142`), recorded as one row with count 2 that names `app` on both (1 of 1 rows owned; e2e `timeline.spec.ts:119`, `aurelia1-devtools.spec.ts:581`, `warning-badges-devtools`). Warnings are captured only while recording (Q7) | 0 | dropped, nothing to build |
| 4 Search by class name (#7) | Components search and Find use `textMatcher` (lower-cased substring), the Elements pane's Find component an in-page `name.toLowerCase().includes`, so `UserCard` finds nothing and the two searches differ (the pane ignores the written tag). The tree has no class name | 0 | built, item 2 (`search-by-class-name`: one `nameMatcher` folding case and hyphens; no class name in the tree) |

Not picked: class names in the tree for #7 (hook bytes and transport on every tree read, minified in production builds; the fold covers the `UserCard` ↔ `user-card` convention); a nearest-component guess for a paused `this` that is a DOM node (names code that is not the component's); following `this` into another frame.

### Build order

| Order | Item | Change | Size |
|---|---|---|---|
| 1 | Sources pane: late read never rolls back a push (1a), then the paused frame's `this` with "Paused in" / "Last selected" (1b) | `sources-pane-paused-this` | M |
| 2 | Search by class name (#7) | `search-by-class-name` | S |

ASK USER (new, none blocking): (1) #7: should a component whose class name differs from its element name (`@customElement('x') class Y`) be found by `Y`? It needs the class name in every tree node (hook bytes on each tree read; useless on minified builds). Default: not built. (2) The round 77 item 3 text says "no per-component badge", but the Components "N warnings" badge exists since round 68 (`component-warning-badges`); default: keep it.

## Round 78

Planned on 2026-12-21 by the Project Owner with the Architect and the UX expert, on HEAD `47100ab0` (round 77 QA passed with one open UX defect; round 77 changes archived in `11c8349b`, plain move, their requirements were already in `openspec/specs`). OpenSpec changes (validated strict): `round-77-followups`, `agent-issues`, `agent-route-and-owners`, `agent-timeline-recording`, `agent-guidance`.

Bytes at HEAD (built): `build/hook.js` 250,061 of 260,000, `hook-plugins.js` 16,707 of 20,000, pre-hook 3,714 of 4,096. A prototype of items 1-3 on HEAD (reverted): `hook.js` 251,952 (+1,891). Round 78 budget: `hook.js` at most 253,500 after item 4.

### User decisions 2026-12-21 (round 78 plan)

- RENUMBERING: rounds 78-80 are agentic workflows (78), competitor gaps (79) and clean code and docs (80), run back to back without the user; the run stops once weekly usage reaches 80%. The UX findings split planned in "Round 77" (a) for rounds 78-82 moves to rounds 81-85 in the same order: 81 the 13 rules plus the Q5 renames; 82 top 2.1-2.8 plus the Profiler, Router and Inspector small findings; 83 top 2.9-2.15 plus Components (Q4) (the agent tool findings 2.4, 2.9, 3.71-3.74 and Q1 are built in round 78 instead); 84 the small findings in Services, Resources, Memory, Messaging, Plugins, Settings; 85 docs, onboarding and the stale screenshots.
- Q6 DECIDED: the manifest name stays "AureliaDevTools"; finding 3.81 is not built.
- New UX finding for round 81 (the first UX round), "one name per injected service": when a field holds an instance that several keys give (an alias such as `IHttpClient` -> `HttpClient` plus the class itself), the inspector Dependency injection row shows ONE name, the key that points at the class (`IHttpClient`), not "IHttpClient, HttpClient"; the other names go into the row's tooltip as "a.k.a. HttpClient" (exactly "a.k.a.", tooltip, not on the row); same in the Elements and Sources panes; panel only, no hook bytes; Show in Services uses the shown name. Used by for alias rows was fixed by the lead in `5cca8c38`.
- NOISE (user: "add reducing noise to the plan working with UX"): the UX expert is part of every round's planning and review. In rounds 78-80 any new or changed UI is checked for noise before it is built: no new always-visible text, counts, badges or buttons when a tooltip, a hover-only action or an existing place does the job; show only what answers the developer's question; empty means hidden. Rounds 81-85 start with a noise-reduction pass by the UX expert over every tab and pane they touch (remove, merge, hide until hover, move into a tooltip), recorded here and built in those rounds.
- G5 guidance (user: "put the guidance in the tool descriptions, keep playbook small"): when-to-call guidance goes into the tool descriptions; only a small playbook in `agent-tools.adoc`; no skill package, nothing published.
- Still holding: A1 no (G10 not built); G9 (agent writes beyond one property) only behind an opt-in the user has not given (ASK USER, not built); Q7 warnings only while recording; no context menu.

### Checked against HEAD

| Item | State at HEAD | Bytes | Pick |
|---|---|---|---|
| 0 D1 Sources pane note cut (round 77 QA) | Toolbar: Refresh (icon and word), note, "Read only", "Aurelia 2"; only the note shrinks, so at 280 px it reads "Paused i…" and at 200 px neither part. UX noise check: the version label is not needed in this pane, and "Read only" says what the missing edit controls already show; both leave the toolbar, the read-only sentence goes into the note's title | 0 | built, item 0 (`round-77-followups` D1) |
| 0 Review 1-2 overtaken snapshot read | `getPropertySnapshot` resolves `null` when a push moved its count; `refreshSelectedValues` gives up, rows changed while hidden stay stale, the poll loses its baseline; the unit pins the drop | 0 | built, item 0 (D2: read once more) |
| 0 Review 3 `componentIdOf` walk | On a miss it reads the whole tree on both versions; on Aurelia 2 it can never find an id | about 0-20 | built, item 0 (D4) |
| 0 Review 4 map copy | `selectComponentByKey` copies `new Map(this.pushes)` per read, public positional `retried` | 0 | built, item 0 (D3) |
| G2 problems entry | `AREAS` has no issues area; errors always on (`getErrors`), warnings and unheard publishes only while their recorders run, stuck activations on tree nodes (`pendingSince`, Aurelia 2), slow interactions in the Profiler stop result, the leak result not kept by the hook | about +1,000 | built, item 1 (`agent-issues`, tool `aurelia_issues`) |
| G3 route match | `hooks.testRoute` exists (Router tab Check match, both versions); no agent area | about +30 | built, item 2 (`agent-route-and-owners`, area `route`) |
| G4 owner chain and definition | `definition` has `declaredIn` only; no owner chain, no class name. Bundle location: page JavaScript cannot read where a function is defined (DevTools reads it; the panel is not in the agent's path), so not built | about +250 | built, item 2 (owners, className; no location) |
| Q1, 2.4, 3.73, 3.71 agent recordings | No Timeline start/stop tool ("No tool SHALL change the Timeline state"); rows drop `componentId` and `detail`; `layer` filtered internally but not in the schema; Profiler stop gives trigger, ms, span count only | about +600 | built, item 3 (`agent-timeline-recording`) |
| G5, 3.74, 2.9, 3.72 guidance and setup | Descriptions say what, not when or next; `aurelia_read` does not say which areas need an id; no setup or troubleshooting in `agent-tools.adoc`; it says the tools stay "until the page reloads" | at most +700 | built, item 4 (`agent-guidance`, last) |

Ideas from the parity research applied within these items: Svelte's entry tool and before/after recipe (items 1 and 4), Vue's router match (item 2), React chrome-devtools-mcp's owner stack (item 2), Effect UI's problem list and recorder start/stop (items 1 and 3). Not applied: a compare-sessions tool (M, hook-side, not asked), tools with DevTools closed (A1 no), agent writes beyond one property (G9, ASK USER).

### Build order

| Order | Item | Change | Size |
|---|---|---|---|
| 0 | Round 77 carry-over: Sources toolbar note (D1), overtaken snapshot read, `componentIdOf` on Aurelia 2, `selectComponentByKey` cleanup | `round-77-followups` | S |
| 1 | G2 `aurelia_issues`, ranked, masked, with `off` | `agent-issues` | M |
| 2 | G3 `aurelia_read route`; G4 `owners` and `className` in `definition` | `agent-route-and-owners` | S |
| 3 | Q1 `aurelia_timeline` start/stop/status (own recording only); 2.4 rows with `componentId` and `detail`; 3.73 `layer` in the schema; 3.71 slowest span and slow interactions in the Profiler stop | `agent-timeline-recording` | M |
| 4 | G5 guidance in the tool descriptions (3.74), small playbook, setup and troubleshooting (2.9, 3.72) | `agent-guidance` | S |

Item 1 bytes (developer, 2026-12-21): `aurelia_issues` with all six sources took `hook.js` from 250,095 to 252,157 (+2,062, over the change's +1,100). Already compacted to one add() and one sort; dropping a source would be the next cut. Items 2-4 have 1,343 left in the round's 253,500 budget: trim the item 1 code or the descriptions in item 4 (G5 rewrites them) if that is not enough.

Item 3 bytes (developer, 2026-12-21): item 2 ended at 252,455; `aurelia_timeline`, the richer rows, the layer enum and the Profiler stop details took `hook.js` to 253,440 (+985, over the change's +700; the two recording tools already share one action schema). That leaves 60 bytes of the round's 253,500 budget for item 4, so G5's description rewrite has to come out about even, or the planner raises the budget (7,000+ bytes stay under the 260,000 bar). Known limit: while the Timeline tab is shown, an agent's stop shows on the tab only when the tab is shown again (no row comes to tell it); an agent's start shows with its first row.

Item 4 bytes (developer, 2026-12-21): the guiding descriptions took `hook.js` from 253,440 to 253,792 (+352, within the change's +700, 292 over the round's 253,500 budget; 6,208 stay under the 260,000 bar). `aurelia_read` no longer lists its areas in the description (its enum has them), which paid for most of the new guidance. Setup flags checked against the chrome-devtools-mcp configuration page (main branch), not a 1.17.0 run: `--browserUrl`, `--autoConnect` (Chrome 144+, remote debugging on at chrome://inspect/#remote-debugging), `--categoryExperimentalThirdParty`.

ASK USER (none blocking; the default is built): (1) Sources pane: the "Read only" word and the version label leave the toolbar and "Read only" moves into the note's title (default). Alternative: keep "Read only" and make Refresh icon-only below 240 px. (2) Agent writes beyond one property (G9: dispatch, edit store state, navigate) behind an opt-in Settings toggle? Default: not built. (3) Should an agent's `aurelia_timeline start` also choose layers? Default: no, it uses the layers the panel holds.

## Round 79

Planned on 2026-12-21 by the Project Owner with the Architect and the UX expert, on HEAD `bd8eff84` (round 78 QA passed with one small open defect; round 78 changes archived in this commit, plain move, their requirements were already in `openspec/specs`). User authorization 2026-12-21: "Close remaining gaps to competitors" (G1, G11, G8, G7, G13, G12; not G6, G9, G10). OpenSpec changes (validated strict): `round-78-followups`, `updates-on-performance-track`, `large-tree-spike`, `file-query-word`, `restore-watched-value`, `hydration-per-component`.

Bytes at HEAD (built): `build/hook.js` 253,792 of 260,000, `hook-plugins.js` 16,707 of 20,000, pre-hook 3,714 (project limit 3,840, bar 4,096). Prototype of G1 and G11 on HEAD (one Updates span per changed component per frame plus the outline time, without masking and the cap; reverted): `hook.js` 254,432 (+640). Round 79 budget: `hook.js` at most 254,800 after item 5; `hook-plugins.js` and the pre-hook unchanged.

### Checked against HEAD

| Item | State at HEAD | Bytes | Pick |
|---|---|---|---|
| 0 D1 Sources note title (round 78 QA) | Requirement "Read-only Sources pane" wants every title to end "Read only: edit values in the Aurelia panel or the Elements pane."; `noteTitle` "Last selected" ends "Read only: edit values there.", which the requirement's own Titles scenario expects | 0 | built, item 0 (spec sentence changes, code stays) |
| 0 Review 1 Profiler claim after a DevTools close | The devtools-closed step `() => profiler.drop()` bypasses `own.stop`, so `own.on` stays true; a panel start does not end the claim either | about +30 | built, item 0 (any other start or stop ends the claim) |
| 0 Review 2 Timeline tab after an agent stop | `followRecording()` runs on rows while idle and on tab show only; Record stays pressed while the tab is shown | 0 | built, item 0 (re-read 2 s after the last rows while shown and recording) |
| 0 Review 3 issues copies the Timeline buffer | Agent-only, at most 500 rows | 0 | not built (a layer filter costs hook bytes on every page) |
| 0 Review 4 `hideText` limit | Only `key: value` / `key=value` masked | 0 | built, item 0 (`shortcut:` comment) |
| G1 changed values on Performance track entries | `TrackName` has no Updates; entries carry component, hook, id, cause, parent; the update highlighter holds old and new previews per write (`recent`, 60-character previews) but only while Track updates is on | +640 prototype, about +700 with masking and the cap | built, item 1 (`updates-on-performance-track`, Updates track while the Performance setting and Track updates are on) |
| G11 duration on update outlines | `drawBox` shows name and `×N`; `wrapUpdateTarget` already times each write while the Profiler records (`profiling.begin` / `update`) | in item 1's prototype | built, item 1 (` · n.n ms` while the Profiler records; measures the binding writes only) |
| G7 large trees | `tree.ts` reads the whole tree in one eval; `?many=<n>` exists on both fixtures; HOOK_MEASURE times reads at 1,000 only, no size, no recorded numbers | 0 | built, item 2 (`large-tree-spike`: bench and Chrome measure at 5,000, fixed bounds; progressive loading only if slow, then as its own change next round). Result (happy-dom bench, `TREE_BENCH=1`): 1,000 components read median 6.8 ms, 0.28 MB; 5,000 components read median 47.8 ms, 1.38 MB (about 280 characters per component). Not slow in happy-dom (bounds 100 ms, 2 MB); size is the closest bound at about 70%. QA confirms in Chrome with HOOK_MEASURE (read, size, Components first rows within 1,000 ms) before G7 is closed as "measured, not needed". Round 79 QA in Chrome at 5,000: read median 22.0-23.6 ms (v2) and 15.6-18.1 ms (v1), 1.33 and 1.32 MB, first rows 557-571 ms (v2) and 511-534 ms (v1): not slow, G7 closed as "measured, not needed" |
| G8 file: query word | Components search words: is:starred, is:activating, is:cached, has:errors, is:updated, sort:updates, -word; the panel's `SourceLocator` caches every source map and matches map file names to component names (`byName`) | 0 | built, item 3 (`file-query-word`: by name through the cached maps; exact per-definition location rejected as too slow) |
| G12 component-state time travel | Store time travel only; watched-change rows already hold a typed `payload { oldValue, newValue }` in the capped buffer, only while recording | 0 | built, item 4 (`restore-watched-value`: one row, one property, primitives only; whole-component rewind and per-change memory for every property rejected, reasons in the design) |
| G13 hydration per node | Overview "Hydrated" (round 74); Aurelia 2 keeps `ssrScope` on custom element controllers that adopted server HTML, template controllers clear theirs either way; AUR0822-0824 mismatch errors already in Errors | about +60 (on demand) | built, item 5 (`hydration-per-component`: Definition section row, hydrated apps only) |
| G6 warnings always | User: warnings only while recording (Q7) | – | not built |
| G9 agent writes, G10 tools with DevTools closed | User decisions (ASK USER, A1 no) | – | not built |

Parity matrix, other partial areas: state editing (Angular and Ember are behind us), plugin API (experimental by design; no competitor asks this round), standalone and remote mode (ruled out, deferred long-term 3), store (complete), DI (ahead). None is worth a round 79 item; the update highlighting and search rows close with items 1 and 3.

UX noise check (UX expert, 2026-12-21) for every new or changed UI: item 1 adds no control (the track shows only with both switches on, the outline time only while the Profiler records); item 3 adds a word to the existing box and hints, no column; item 4 is one item in the Event detail's existing more menu, shown only where it works; item 5 is one row in the collapsed Definition section, hydrated apps only; items 0 and 2 change nothing visible except Record releasing on time.

### Build order

| Order | Item | Change | Size |
|---|---|---|---|
| 0 | Round 78 carry-over: D1 spec sentence, Profiler claim, Timeline tab follows a stop, `hideText` comment | `round-78-followups` | S |
| 1 | G1 Updates track with masked old → new; G11 write time on outlines while profiling | `updates-on-performance-track` | M |
| 2 | G7 large-tree spike at 5,000 components, fixed bounds | `large-tree-spike` | S |
| 3 | G8 `file:` search word | `file-query-word` | S-M |
| 4 | G12 Restore old value on watched-change rows | `restore-watched-value` | S |
| 5 | G13 Server HTML row on hydrated apps | `hydration-per-component` | S |

ASK USER (none blocking; the default is built): (1) G1: should the Performance setting alone record Updates entries (patches every binding write while DevTools is open, without Track updates)? Default: no, Track updates must be on. (2) G12: is one property per row enough, or should "rewind this component to here" write back every later watched change? Default: one property (rewind replays side effects in an order the app never had). (3) G8: by-name file match (fast; misses `@customElement('x') class Y` in `y.ts`) or exact file per definition (seconds on large pages)? Default: by name. (4) D1: fix the spec sentence (default) or make both titles repeat "in the Aurelia panel or the Elements pane"?

## Round 80

Planned on 2026-12-21 by the Project Owner with the Architect and the UX expert, on HEAD `2f81fe22` (round 79 QA passed, no open product defect; round 79 changes archived in the planning commit, plain move, their requirements were already in `openspec/specs`). User authorization 2026-12-21: "CleanCode, DRY, performance optimization, Docs overhaul (incl new 5 minute introduction)." OpenSpec changes (validated strict): `round-79-followups`, `clean-code-pass`, `hook-lean`, `docs-overhaul`, `five-minute-intro`.

Bytes at HEAD (built): `build/hook.js` 254,731 of 260,000, `hook-plugins.js` 16,707 of 20,000, pre-hook 3,714 (project limit 3,840, bar 4,096). Round 80 budget: `hook.js` must end below 254,731 (goal at least -400); `hook-plugins.js` and the pre-hook unchanged.

### Audit and measures (read-only, planner)

- Ponytail audit of `src/` (38,684 lines of TypeScript in 161 files), focused on dead code, near-copies and slow paths. Duplicated-window scan over `src/**/*.{ts,html}`: 5 near-copies at 8 lines, 26 at 5 lines, most of them template attribute runs. Unused exports: only the `Overlay` type (tests import it; kept). View-model members named only at their definition: 9, one of them read by e2e (`componentTreeCount`, kept). CSS classes no source names: 57, all but `.preview-val` built at run time or a URL.
- HOOK_MEASURE at HEAD (7 runs, medians, Aurelia 2 / Aurelia 1): install 21.7 / 22.0 ms; heap 4.97 / 4.45 MB; tree read at 1,000 5.3 / 3.2 ms; at 5,000 26.9 / 17.2 ms, 1.33 / 1.32 MB, Components first rows 570 / 501 ms; 500 clicks idle 4.9 / 3.5, Timeline 8.9 / 10.6, Profiler 5.0 / 3.4, Track updates 5.3 / 3.7 ms; Reload and profile to first activity 1,052 / 1,035 ms (the e2e poll interval is in that number).
- CPU profile of the hook install on a blank page (headless Chromium, 7 runs): compile about 5 ms, run about 18 ms; no function over about 4 ms. Panel bundles (built, minified): `panel.js` 474,866, shared `devtools-shell` chunk 506,249, `panel.css` 103,884, `sidebar.js` 14,471, `sources.js` 5,133 bytes; local extension files, not a load-time problem.

### Checked against HEAD

| Item | State at HEAD | Bytes | Pick |
|---|---|---|---|
| 0 Review 1 `file:` and `folder/index.ts` | `sourcesMatching` takes the stem of each script source; `index.ts` gives "index" | 0 | built, item 0 (`round-79-followups` D1) |
| 0 Review 2 outline time counts a child's writes | `spent` sums the Profiler's measure per `updateTarget`; nested writes are inside it | 0 | built, item 0 (D2: spec and docs sentence; subtracting costs hook bytes on every write while profiling) |
| 1 Dead code | 8 members read by unit tests or nothing (`isActiveSearchResult`, `hasEnhancedDependencies`, `snapshotRows`, `isBindingExpanded`, `isControllerExpanded`, `isCopied`, `totalCount`, `selectedKindLabel`), `.preview-val` | 0 | built, item 1 (`clean-code-pass`, with a guard test) |
| 1 Near-copies, panel side | `InspectorView` starts seven loads in two places; Messaging/Store origin triplet (3 one-liners); Components/Router search stepping (already share `nextMatch`) | 0 | the first built (item 1 D2); the other two not merged (a base class or mixin for a few lines) |
| 1 Selection eval copies `getDomPath` | `sidebar-debug-host.ts` sends about 100 lines of page code per selection, including a copy of the hook's `getDomPath` | + if moved | not built (moving it adds `hook.js` bytes on every page; not slow) |
| 2/3 Hook near-copies | `component-info.ts` four row-builder copies and two instructions rows; `di-snapshot.ts` v1/v2 inject loop; `profiler.ts` Aurelia 1 span wrapper; `memory.ts` counter scaffold | goal -400 | built, item 2 (`hook-lean`; the last two only if behaviour-equal and byte-negative), with a hook method-name pin |
| 2 Performance | Every measure under its bound; no hot function in the install profile | 0 | no performance code; QA measures before/after; a fix only where one function takes 20% or more of a step |
| 4 Docs overhaul | Guide puts Messaging after Store (panel: after Timeline); `components.adoc` also holds Sources pane, picker, iframes; `settings.adoc` also holds Open in editor and Opting out; guide Contents and nav kept by hand; numbers unchecked | 0 | built, item 3 (`docs-overhaul`, with `tests/docs-structure.spec.ts`) |
| 5 5-minute introduction | None; the Antora index starts with install and a list of 13 tabs | 0 | built, item 4 (`five-minute-intro`) |
| 6 README | Tab list in an old order without Overview, Resources, i18n, Validation; "Release candidate: 2.0.0-rc.1" while `package.json` is `2.0.0-rc.2` | 0 | built, item 4 (D3) |

UX noise check (UX expert, 2026-12-21): items 0-2 change nothing visible; items 3-4 change docs only. Docs follow the same rule: one question per page, six one-action steps in the introduction, a shorter README.

### Build order

| Order | Item | Change | Size |
|---|---|---|---|
| 0 | Round 79 carry-over: `file:` with `index.ts`, outline time sentence | `round-79-followups` | S |
| 1 | Dead members and CSS, `InspectorView` load starter, dead-member guard | `clean-code-pass` | S |
| 2 | Hook near-copies merged, method-name pin, measured before/after | `hook-lean` | S-M |
| 3 | Docs: one topic per page, nav and guide in panel order, duplicates and stale numbers, structure test | `docs-overhaul` | M |
| 4 | 5-minute introduction first in nav and guide; README points to it | `five-minute-intro` | S |

Item 2 result (`hook-lean`, developer, 2026-12-21): `build/hook.js` 254,731 -> 254,206 bytes (-525; goal -400 met); `hook-plugins.js` 16,707 and the pre-hook 3,714 unchanged. Merged: `component-info.ts` value row and instructions row (-324), `di-snapshot.ts` inject read (-133), `profiler.ts` Aurelia 1 attached/unbind end through `runSpan` (-68). Not merged: the Aurelia 1 bind/detached start (`v1Start`) ends with `pop` and keeps the span open, so `runSpan` would close it early; the `memory.ts` counter scaffold grew the build by 20 bytes, so it stays. Method names pinned in `tests/hook-api-names.spec.ts` (132 names). Panel check: opt-in `TREE_BENCH=1 bun test tests/tree-view-bench.spec.ts` applies a 5,000-row tree to `TreeView` in a median of 19.0 ms (20 rows rendered), under the 100 ms bound, so no panel fix is planned. HOOK_MEASURE before/after is for QA.

ASK USER (none blocking; the default is built): (1) README: shrink the Features list to one line per surface plus the tab names, linking the guide (default), or keep the per-tab descriptions in README too? (2) Docs: Opting out moves from Settings to Install and open (default; it is not a setting), or stays in Settings? (3) Still open from earlier rounds: G9 agent writes beyond one property behind an opt-in (default: not built).

## Round 81

Planned on 2026-12-21 by the Project Owner with the Architect and the UX expert, on HEAD `e90e8071` (round 80 QA passed, no open product defect; the five round 80 changes archived in the planning commit, plain move, their requirements were already in `openspec/specs`, no task open). User decisions 2026-12-21: rounds 81-85 are the UX rounds, run back to back without the user, stopping once weekly usage reaches 80%; round 81 is the 13 consistency rules 1.1-1.13 of `docs/team/tab-review-2026-12-21.md`, the Q5 renames and "one name per injected service"; every UX round starts with a noise pass; the Services "in N containers" text stays muted grey (the warn-colour CSS was reverted; the working tree is clean at HEAD and `services-tab` "in <n> containers" already says muted, so nothing to build). OpenSpec changes (validated strict): `round-80-followups`, `di-one-name`, `ux-empty-and-counts`, `ux-status-and-actions`, `ux-keyboard-and-roles`, `ux-framework-words`.

Bytes at HEAD (built, `dist/` current, no `src/` change since the round 80 QA): `build/hook.js` 254,206 of 260,000, `hook-plugins.js` 16,707 of 20,000, pre-hook 3,714 (project limit 3,840, bar 4,096). Round 81 budget: all three unchanged; only `ux-framework-words` may add at most +40 to `hook.js`, and only if its Verify first 3 finds no panel-side way to relabel Aurelia 1 spans.

### Noise pass (UX expert, 2026-12-21)

Surfaces the round touches: Inspector (panel, Elements pane, Sources pane), Services, Resources, Overview, Store, Profiler, Memory and leak check, Components status, Messaging, Router, Timeline, Validation. Rule per surface: show what answers the developer's question, empty means hidden, nothing new always visible.

| # | Surface | Noise | Result | Built in |
|---|---|---|---|---|
| N1 | Inspector DI rows below 320 px | "×2" replaces "in 2 containers" at narrow width; a symbol to decode | hide the shadow count below 320 px; the row title already says "also registered in ..." | `ux-empty-and-counts` |
| N2 | Memory summary, leak lines | "app ×1" on single instances | a count of 1 shows the name only | `ux-empty-and-counts` |
| N3 | Profiler detail | "started N requests" repeats the request a "waits for" line already names; "Selected row" heading says nothing | drop both (the region keeps its accessible name) | `ux-keyboard-and-roles` |
| N4 | Status bar | secondary items that read 0 ("0 attributes", "0 hidden") | hide a secondary item at 0 | `ux-status-and-actions` |
| N5 | Resources detail | "Class (unknown)" row and an enabled Sources that cannot open anything | hide the row; Sources and Editor disabled with the reason in the title | `ux-status-and-actions` |
| N6 | Inspector DI alias rows | "IHttpClient, HttpClient" | one name, others in the tooltip as "a.k.a." (user decision) | `di-one-name` |
| – | Rules that are noise cuts themselves | Services Used by and Resources Used in bodies for nothing, Inspector Updates/Goes to, Overview "No router, no store" and idle "This page", Store payload of only `type`, always-visible open-action glyphs, Router "History 3", Timeline disabled Save, "Select <name> in Components" | built as rules 1.1, 1.4, 1.5, 1.11, 1.12 | the rule changes |

Not cut (checked): the Sources pane shows only the shared inspector, so it gets N1 and N6 and nothing else; the Profiler Waterfall/Ranked group stays (it is the single-choice standard); Load stays in the Timeline toolbar while empty (it is the way in). Timeline detail trimming (3.29, 3.30) and stack-frame folding (3.31 second half) are noise too, but belong to the Timeline small findings of a later round.

### Checked against HEAD

| Item | State at HEAD | Bytes | Pick |
|---|---|---|---|
| 0 Review 1 dead-member guard limit | `deadMembers` counts words over `src/` and `e2e/`; no `shortcut:` comment | 0 | built, item 0 (`round-80-followups` D1) |
| 0 Review 2 maintainer list in the guide | `docs/user-guide.md` line 1038 "Manual checks, once per release ... (for maintainers)" | 0 | built, item 0 (D2, to `docs/team/release-checks.md`) |
| 0 Archive round 80 | five changes, all tasks ticked, deltas already in `openspec/specs` | 0 | done in the planning commit |
| One name per injected service | `inspector-view.ts:259` `name: held.keys.join(', ')`; the hook sends no per-key alias flag (`di-snapshot.ts` `heldFields`); fixture `di-modes` `settings = resolve(ISettings)` with `aliasTo(IAppConfig, ISettings)` | 0 | built, item 1 (`di-one-name`; key chosen by field name, then interface style, then first) |
| 1.1 Empty sections | Services Used by body "No component uses it." (`services-tab.html:117`); Resources Used in an `h3`; Inspector Updates without "off"; "Goes to" always; Overview "No router, no store" and "This page" always; Store payload whenever present | 0 | built, item 2 |
| 1.2 Counts in words | `profile.ts:72` "updates (n)"; `profiler-tab.ts:114` "n×", `:834` "×n"; `memory-tab.ts:83`, `leak-check.*` "×n"; DI "×2" narrow; Store pin chip text includes the "×" glyph | 0 | built, item 2 (outlines on the page keep "×N": canvas labels, not rows) |
| 1.3 Counts match | Repeat context count from all entries; Components "27 attributes" counts template controllers (Q4); Messaging footer counts channels only; Store footer counts preserved rows | 0 | built, item 2 (rows) and item 3 (status bar) |
| 1.4 Status bar | Components one item joined with " · "; Messaging one item; Resources no "N hidden"; Store no "N before reload"; Router label `History ${n}` | 0 | built, item 3 |
| 1.5 Hover glyphs | `.open-actions` (`base.css:380`) and stack frames always visible | 0 | built, item 3 |
| 1.6 Sources and Editor | Resources detail and leak row: Sources only | 0 | built, item 3 |
| 1.7 Resources keyboard | no Enter/Esc between list and detail | 0 | built, item 4 |
| 1.8 Roles | Router History `role="list"`; inspector binding/controller rows clickable `div`s | 0 | built, item 4 |
| 1.9 Single choice | creation kind chips `aria-pressed`; Profiler Group by component checkbox row | 0 | built, item 4 |
| 1.10 Detail header | Profiler "Selected row" `h3` | 0 | built, item 4 |
| 1.11 Action label | Validation and Messaging "Select <name> in Components" | 0 | built, item 3 |
| 1.12 Save hidden | Timeline Save `disabled` while empty | 0 | built, item 3 |
| 1.13 Words + Q5 | `kindLabel` custom element for template controllers; "Lifetime"; "declared"; Timeline "Event" four ways; Aurelia 1 "activate" spans; "prop/attr/${}/fn"; "BUTTON.onclick" | 0 (+40 at most, see budget) | built, item 5, except "BUTTON.onclick" (3.38: needs the trigger joined to the long-frame script, not a word swap; round 82 with the Profiler small findings) |

Skipped as already built: 2.4, 2.9, 3.71-3.74 and Q1 (round 78). No round 81 rule was found already true at HEAD.

Findings of later rounds that round 81 builds because a rule covers them (rounds 82-85 skip them): 2.2, 2.8 (text and title; the grouping 3.16 stays for round 84), 2.13, Q4 with 3.3 and 3.6, 3.1, 3.8 (first half), 3.10, 3.11, 3.12, 3.13, 3.17, 3.18, 3.19, 3.21, 3.22, 3.23, 3.25, 3.28, 3.31 (first half), 3.33, 3.34, 3.35, 3.37, 3.40, 3.43, 3.44, 3.47, 3.48, 3.50, 3.51.

### Build order

| Order | Item | Change | Size |
|---|---|---|---|
| 0 | Round 80 carry-over: `shortcut:` comment on the dead-member guard; maintainer checklist to `docs/team/release-checks.md` | `round-80-followups` | S |
| 1 | One name per injected service, others as "a.k.a." in the tooltip; Show in Services uses it | `di-one-name` | S |
| 2 | 1.1 empty sections, 1.2 counts in words, 1.3 row counts; N1, N2 | `ux-empty-and-counts` | M |
| 3 | 1.4 status bar with 1.3 footers and Q4, 1.5 hover glyphs, 1.6 Sources+Editor, 1.11 label, 1.12 Save hidden; N4, N5 | `ux-status-and-actions` | M |
| 4 | 1.7 Resources keyboard, 1.8 listbox and button rows, 1.9 single choice, 1.10 Profiler detail header; N3 | `ux-keyboard-and-roles` | M |
| 5 | 1.13 framework words with Q5 (Registration, DOM event, Details) | `ux-framework-words` | S-M |

ASK USER (none blocking; the default is built): (1) One name per injected service: which key when both are interface-style (`IAppConfig` and its alias `ISettings`)? Default: the key whose name matches the field (`settings` -> `ISettings`), else the first `I`-key, else the first key; a per-key alias flag from the hook would be exact but costs hook bytes, which the user ruled out. (2) Timeline title column header, today "Event" over every row kind: default "Name" (Q5 renames the DOM event type; the column holds messages, navigations and errors too). (3) Rule 1.2 word form for repeated names: default "user-card (3 instances)" in Memory and the leak check, "(2 times)" in the Profiler; a count of 1 shows the name only. (4) Still open from earlier rounds: G9 agent writes beyond one property behind an opt-in (default: not built).

## Round 82

Planned on 2026-12-21 by the Project Owner with the Architect and the UX expert, on HEAD `bb7b71d3` (round 81 QA not passed: two open product defects, both small). Round 81 archive: `round-80-followups`, `di-one-name`, `ux-empty-and-counts` and `ux-status-and-actions` moved in the planning commit (plain move, QA tasks ticked, requirements already in `openspec/specs`, only the user's manual check open); `ux-keyboard-and-roles` and `ux-framework-words` stay open with 4.1 until QA reruns their suites after item 0. User decisions 2026-12-21: round 82 is top findings 2.1-2.8 (2.4 done in round 78; 2.7 only "start closed", Q3) plus the Profiler, Router and Inspector small findings; noise pass first; the Services "in N containers" text stays muted grey (true at HEAD, nothing to build). OpenSpec changes (validated strict): `round-81-followups`, `profiler-small-findings`, `router-history-and-header`, `inspector-small-findings`, `plugin-async-result`, `controller-condition`.

Bytes at HEAD (built, `dist/` current, no `src/` change since the round 81 QA): `build/hook.js` 254,206 of 260,000, `hook-plugins.js` 16,707 of 20,000, pre-hook 3,714 (project limit 3,840, bar 4,096). Round 82 budget: `hook.js` at most +320 (`plugin-async-result` +120, `controller-condition` +200), the rest unchanged.

### Noise pass (UX expert, 2026-12-21)

Surfaces the round touches: Profiler (activity list, Waterfall toolbar, detail, Compare), Router (header, Navigate row, History), Inspector (panel, Elements pane, Sources pane: header, Properties, Template bindings and controllers, DI hierarchy), Plugins (error text only). Rule: show what answers the developer's question, empty means hidden, nothing new always visible.

| # | Surface | Noise | Result | Built in |
|---|---|---|---|---|
| NP1 | Profiler activity row | 2.6 asks for the longest frame on every row | only when the frame is longer than the activity (otherwise the activity time already says it); warn colour, aria-label | `profiler-small-findings` |
| NP2 | Profiler Long frames | "frame 302 ms (blocking 252 ms) · longest script BUTTON.onclick 300 ms" | "302 ms frame · Longest script: click → slowClick() (300 ms)"; blocking and file in the title | `profiler-small-findings` |
| NP3 | Waterfall zoom, narrow | two disabled buttons at 1× | hidden at narrow width until zoomed | `profiler-small-findings` |
| NR1 | Router header | a whole row for Path, URL, quoted Title | path button leads the Navigate row; URL and title in its title, no quotes | `router-history-and-header` |
| NI1 | Inspector listener rows | "event … event" | no mode label on listeners | `inspector-small-findings` |
| NI2 | Binding detail | Type and Mode repeat the row head; "Bound yes" on every binding | Value only; "Bound no" when it is not bound | `inspector-small-findings` |
| NI3 | Built-in template controller Properties | a wall of framework internals, open | starts closed (Q3) | `inspector-small-findings` |
| NI4 | 3.9 tree badge | the condition on every tree row, and in every tree read | not built; the inspector row carries it | `controller-condition` (row only) |

Not cut (checked): the hook name prefix (2.1) makes Waterfall rows longer, but the name answers "whose hook"; the Compare number columns keep "–" (`devtools-panel` "Panel words"); the "navigating" dot stays (only while navigating); the Star stays (its title only changes).

### Checked against HEAD

| Item | State at HEAD | Bytes | Pick |
|---|---|---|---|
| 0 Defect 1 kind label | `inspector-view.ts:683` returns "custom element" before the force and built-in checks; by-key selection reports custom-element | 0 | built, item 0 |
| 0 Defect 2 creation kinds | `creation-flame.html:5-12` `text-btn` without `data-icon`; `nav-action-usage` red | 0 | built, item 0 (`segment-btn` exception) |
| 0 Review 3 stale e2e words | process | 0 | in every round 82 change's tasks |
| 0 Review 4 Log label | `messaging-tab.ts:1019` "Log counter to console"; Dispatch and Publish already contain their words | 0 | built, item 0 |
| 2.1 hook rows | `profile.ts:69-71` `${label}()`; span `name` is there | 0 | built, item 1 |
| 2.2 template controller | built in round 81 for Elements picks; tree and Sources picks are defect 1 | 0 | item 0 |
| 2.3 History selection | `router-tab.ts:872` matches active nodes only; `routeForPath` exists | 0 | built, item 2 |
| 2.4 agent rows | built in round 78 | – | skipped |
| 2.5 async plugins | `plugins.ts:105` `call()` normalizes a Promise to empty; `runAction`/`editValue` return ok | about +100 | built, item 4 |
| 2.6 longest frame | `activityItems` text and ms only; `Activity.frames` present | 0 | built, item 1 (NP1) |
| 2.7 built-in Properties | Properties opens from the stored state for every component | 0 | built, item 3 (start closed only, Q3) |
| 2.8 Used by | round 81 ("none", "No component injects it." with the title); grouping 3.16 is round 84 | – | skipped |
| 3.7 listener mode | `bindingModeLabel` "event" for listeners | 0 | built, item 3 |
| 3.8 binding detail | Type, Mode, Value, Bound (first half, buttons, built in round 81) | 0 | built, item 3 |
| 3.9 condition | `template-snapshot.ts` sets `expression` for `repeat` only | up to +200 | built, item 5 (row only, NI4) |
| 3.10-3.13 | round 81 | – | skipped |
| 3.14 container label | `currentContainerLabel` falls back to "current" | 0 | built, item 3 |
| 3.15 Star title | "Star <key>" | 0 | built, item 3 (title only; accessible name stays) |
| 3.34, 3.35, 3.37, 3.40 | round 81 | – | skipped |
| 3.36 narrow zoom | Zoom out and Fit always shown, disabled at 1× | 0 | built, item 1 (NP3) |
| 3.38 longest script | two formats (`profiler-tab.ts:270`, `:846`), Chrome's `BUTTON.onclick` | 0 | built, item 1 (NP2) |
| 3.39 Compare dash | `profile-compare.ts:25` `span.name ?? '–'` | 0 | built, item 1 |
| 3.48, 3.50 | round 81 | – | skipped |
| 3.49 Router header | `.router-header` row with "Path", "URL", quoted "Title" | 0 | built, item 2 (NR1) |

Aurelia 1 parity: items 0-4 work on both versions (Aurelia 1 has no long frames difference and has `testRoute`); item 5 is Aurelia 2 unless its Verify first finds the Aurelia 1 `If` binding reachable in the same walk.

### Build order

| Order | Item | Change | Size |
|---|---|---|---|
| 0 | Round 81 carry-over: kind label from any selection, creation kinds button look, Messaging Log label, e2e word grep | `round-81-followups` | S |
| 1 | 2.1, 2.6, 3.36, 3.38, 3.39; NP1-NP3 | `profiler-small-findings` | M |
| 2 | 2.3, 3.49; NR1 | `router-history-and-header` | S |
| 3 | 2.7, 3.7, 3.8, 3.14, 3.15; NI1-NI3 | `inspector-small-findings` | S-M |
| 4 | 2.5 async plugin results | `plugin-async-result` | S |
| 5 | 3.9 condition expressions on controller rows; NI4 | `controller-condition` | S-M |

ASK USER (none blocking; the default is built): (1) 3.9: a muted condition badge in the Components tree costs hook bytes on every tree read and adds text to every controller row; default: inspector rows only. (2) 2.5: an `onAction()` that returns a Promise has already run when DevTools sees it; default: report an error that says it ran but cannot be waited for (instead of "ok" or silently awaiting). (3) 3.36: hide Zoom out and Fit until zoomed at every width, not only narrow? Default: narrow only (no layout jump at full width). (4) Still open: G9 agent writes beyond one property behind an opt-in (default: not built).

## Round 83

Planned on 2026-12-21 by the Project Owner with the Architect and the UX expert, on HEAD `a4a9c47e` (round 82 QA not passed: two open Router defects, both small). Round 82 archive: `round-81-followups`, `profiler-small-findings`, `inspector-small-findings`, `plugin-async-result`, `controller-condition`, `ux-framework-words` and `ux-keyboard-and-roles` moved in the planning commit (plain move, QA tasks ticked, every requirement already in `openspec/specs`, only the user's manual check open); `router-history-and-header` stays open with 4.1 until QA reruns the Router suite after item 0. User decisions 2026-12-21: round 83 is top findings 2.10-2.15 plus the Components small findings, with Q4 (fix the attribute count) and Q7 (warnings only while recording); noise pass first; the Services "in N containers" text stays muted grey (true at HEAD, nothing to build). OpenSpec changes (validated strict): `round-82-followups`, `profiler-ms-and-compare`, `components-search-and-toolbar`, `router-config-defaults`, `memory-notes`, `overview-errors-once`.

Bytes at HEAD (built, `dist/` current, no `src/` change since the round 82 QA): `build/hook.js` 254,451 of 260,000, `hook-plugins.js` 16,707 of 20,000, pre-hook 3,714 (project limit 3,840, bar 4,096). Round 83 budget: all three unchanged; every item is panel-side (item 0 fixes the home route without the hook change QA suggested, since `testRoute` already strips the leading "/").

### Noise pass (UX expert, 2026-12-21)

Surfaces the round touches: Router (Navigate row, History, Config), Profiler (times, Compare, interaction detail), Components (search, toolbar, breadcrumb, tree badges, inspector header), Memory (table notes, creations empty state), Overview ("This page"). Rule: show what answers the developer's question, empty means hidden, nothing new always visible.

| # | Surface | Noise | Result | Built in |
|---|---|---|---|---|
| NO1 | Overview "This page" | the error count a second time, linking where the card's "N errors" links | gone; the card is the one place | `overview-errors-once` |
| NP4 | Profiler times and Compare | "0.0 ms" on tiny rows reads as "nothing"; +0.1 ms jitter coloured as a regression | "<0.1 ms"; colour only at 1 ms and 10% or more | `profiler-ms-and-compare` |
| NP5 | Profiler interaction detail | the script file only reachable through Sources | file in the Sources button title, no new line | `round-82-followups` |
| NC1 | Components search hints | three strings that disagree | one list; the Q7 sentence only in the `has:warnings` no-match line | `components-search-and-toolbar` |
| NC2 | Components toolbar with `sort:updates` | Expand/Collapse on a flat list, pushing Clear counts to a second row | not rendered | `components-search-and-toolbar` |
| NC3 | Breadcrumb | the last crumb repeats the inspector header right below | ancestors only; no breadcrumb for an app root | `components-search-and-toolbar` |
| NC4 | Registered-name badge | "(user-card)" reads like a note | "as user-card" | `components-search-and-toolbar` |
| NM1 | Memory table | a paragraph about a Page memory row that is not shown | gone | `memory-notes` |
| NM2 | Memory creations empty state | five lines; the review asks for a second Record button | two sentences that name the toolbar's Record creations; no second button | `memory-notes` |
| NR2 | Router Config | four defaults on every route, quoted like live values | only non-defaults, plain `dl`, section hidden when empty | `router-config-defaults` |

Not cut (checked): the Router path button stays in the Navigate row (it is the tab's main fact, defect 1 makes it readable); the app card's "N errors" stays (it answers "which app"); the Compare change text stays on uncoloured rows (the number is still the answer); the breadcrumb stays for nested picks (it is the only ancestor path in the panel).

### Checked against HEAD

| Item | State at HEAD | Bytes | Pick |
|---|---|---|---|
| 0 Defect 1 path button | `router-tab.css:46` `flex: 0 1 auto` next to a growing input | 0 | built, item 0 |
| 0 Defect 2 home route | `router-tab.ts:688` strips "/" to ""; `testRoute` (`src/hook/router.ts:468`) rejects "" but strips leading slashes itself, so sending "/" works without a hook change; the Timeline fallback at `:671` shares `routeForPath` | 0 | built, item 0 |
| 0 Review 3 e2e word shape | process | 0 | in every round 83 change's tasks and the roadmap testing rule |
| 0 Review 4 script file | `scriptTitle` "Open <name> in Sources"; `fileOf` exists | 0 | built, item 0 (in the existing title) |
| 2.9 agent docs | round 78 | – | skipped |
| 2.10 errors twice | `overview-tab.ts:115` page item next to the card button (`overview-tab.html:39`) | 0 | built, item 5 |
| 2.11 "0.0 ms", red jitter | `profile.ts:51` `toFixed(1)`; `profiler-tab.ts:826` colours any change | 0 | built, item 1 |
| 2.12 `has:warnings`, hints | no qualifier; `components-tab.html:9`, `.ts:1108`, `:1113` disagree on `sort:updates` | 0 | built, item 2 (with Q7) |
| 2.13 Internals glyphs | round 81 (rule 1.5) | – | skipped |
| 2.14 Memory notes | `memory-tab.html:46` paragraph, `CREATIONS_NOTE` two long sentences | 0 | built, item 4 (no second button, NM2) |
| 2.15 Router Config defaults | `router-tab.ts:392` lists all four; the hook always sends them | 0 | built, item 3 (panel filter per version) |
| 3.2 Expand toggle | `components-tab.html:25` always rendered | 0 | built, item 2 |
| 3.3 attribute count (Q4) | round 81: custom attributes only (`components-tab.ts:306`, `:1095`) | – | skipped, true at HEAD |
| 3.4 last crumb | `components-tab.html:80` `aria-current` crumb | 0 | built, item 2 |
| 3.5 alias badge | `components-tab.ts:139`, `inspector-view.html:9` "(name)"; star keys (`preferences.ts:129`) use the same format and stay | 0 | built, item 2 |
| 3.6 footer items | round 81: two items | – | skipped, true at HEAD |
| Q7 warnings only while recording | the "N warnings" badge counts Timeline-recorded warnings; no capture outside recording | 0 | item 2 says so in the `has:warnings` no-match line only |

Aurelia 1 parity: every item works on both versions. Router Config defaults differ per version (`nav` false and `transitionPlan` no-change on Aurelia 1) and item 3 keys them by version; the home route check covers Aurelia 1's `['', 'home']` in item 0's Verify first.

### Build order

| Order | Item | Change | Size |
|---|---|---|---|
| 0 | Round 82 carry-over: path button width, home route from History and the Timeline, script file in the Sources title, e2e word-shape grep | `round-82-followups` | S |
| 1 | 2.11 "<0.1 ms", Compare colour threshold; NP4 | `profiler-ms-and-compare` | S |
| 2 | 2.12 with Q7, 3.2, 3.4, 3.5; NC1-NC4 | `components-search-and-toolbar` | S-M |
| 3 | 2.15 Router Config without defaults; NR2 | `router-config-defaults` | S |
| 4 | 2.14 Memory notes; NM1, NM2 | `memory-notes` | S |
| 5 | 2.10 errors once on the Overview; NO1 | `overview-errors-once` | S |

ASK USER (none blocking; the default is built): (1) 2.14: the review asks for a "Record creations" button inside the creations note, but the toolbar already has one and the noise rule says no new button when an existing place does the job. Default: no second button; the note names the toolbar button. (2) 2.15: a router-level `transitionPlan` (Aurelia 2) or `activationStrategy` other than the framework default shows on every route's Config, because it is the plan that runs. Default: show it. (3) 3.4: an app root selection shows no breadcrumb at all. Default: none (the header names it). (4) Still open: G9 agent writes beyond one property behind an opt-in (default: not built).

## Round 84

Planned on 2026-12-21 by the Project Owner with the Architect and the UX expert, on HEAD `d3d6bc93` (round 83 QA passed, no open product defect). Round 83 archive: `round-82-followups`, `profiler-ms-and-compare`, `components-search-and-toolbar`, `router-config-defaults`, `memory-notes`, `overview-errors-once` and `router-history-and-header` moved in the planning commit (plain move, every task ticked, every requirement already in `openspec/specs`; only the user's manual check is open, named in the round 84 checklist). User decisions 2026-12-21: round 84 is the remaining small findings in Services, Resources, Memory, Messaging, Plugins and Settings, MERGED with round 85 (docs and onboarding small findings, the stale screenshots, a final noise sweep over every tab and pane, and a closing report of the 114 UX findings), so QA runs once; this is the last UX round; the run stops at 80% weekly usage; the Services "in N containers" text stays muted grey (true at HEAD: `services-tab` renders it muted, nothing to build). OpenSpec changes (validated strict): `round-83-followups`, `services-used-by-groups`, `resources-small-findings`, `memory-small-findings`, `messaging-and-plugins-rows`, `settings-and-palette-words`, `timeline-store-i18n-noise`, `onboarding-and-elements-pane`, `docs-start-and-plugin-api`.

Bytes at HEAD (built, `dist/` current, no `src/` change since the round 83 QA): `build/hook.js` 254,451 of 260,000, `hook-plugins.js` 16,707 of 20,000, pre-hook 3,714 (project limit 3,840, bar 4,096). Round 84 budget: `hook.js` at most +150, only in `messaging-and-plugins-rows` (Dialogs panel about even, the ignored-registration warning about +100); `hook-plugins.js` and the pre-hook unchanged; every other item is panel-side or docs.

### Noise pass and final noise sweep (UX expert, 2026-12-21)

Round 84 surfaces first (Services, Resources, Memory and the leak check, Messaging, Plugins, Settings, palette), then the final sweep over every other tab and pane (Overview, Components, Inspector with the Elements and Sources panes, Timeline, Profiler, Router, Store, i18n, Validation, popups, docs start page). Rule: show what answers the developer's question, empty means hidden, nothing new always visible.

| # | Surface | Noise | Result | Built in |
|---|---|---|---|---|
| NS1 | Services Used by | twelve identical `counter` rows | one row per name and way of injecting, "12 instances" only on groups | `services-used-by-groups` |
| NR3 | Resources On page | "rendered" / "not rendered" on every row | number only, blank for 0, unit in the column title | `resources-small-findings` |
| NM3 | Memory table | unchanged rows as loud as changed ones | muted (the spec already said so) | `memory-small-findings` |
| NM4 | Leak check | growth lines that repeat a leak reason above | left out when a shown reason explains the measure | `memory-small-findings` |
| NM5 | Memory Check for leaks | disabled without a reason | the reason in its title, no new text | `memory-small-findings` |
| NG1 | Messaging Received by | the site as text and a "Select in Components" word on every row | owner link as in Subscribers, site in the Sources title | `messaging-and-plugins-rows` |
| NG2 | Plugins Dialogs | Order column, `true`/`false`, a one-item picker, an empty-string row | State words, list only for 2+, one summary sentence | `messaging-and-plugins-rows` |
| NG3 | Plugins list | "built-in" on link rows, counted as panels | "own tab", not counted | `messaging-and-plugins-rows` |
| NT1 | Settings buffer | a hint would add a line | the memory hint is a title | `settings-and-palette-words` |
| NT2 | Palette duplicates | identical `user-card` rows | "in repeat · 2 of 2" only on duplicates | `settings-and-palette-words` |
| NL1 | Timeline warning detail | Message equal to the title, Code in the title, "Printed 2 times" next to "(2 times)" | all three gone | `timeline-store-i18n-noise` |
| NL2 | Timeline error detail | "Source lifecycle" | "Raised in lifecycle hook" (a word swap, no new line) | `timeline-store-i18n-noise` |
| NS2 | Store log | a pink chip on every row, no header | plain muted text under a column named after the path | `timeline-store-i18n-noise` |
| NI5 | i18n key detail | "de has its own text" on every key; a header Reveal next to per-row Reveals | line only on fallback; no header Reveal | `timeline-store-i18n-noise` |
| NE1 | Panel not-found notice | "Open the Aurelia panel to pick its frame" inside the Aurelia panel | iframe item only in the Elements pane, with "Select an element inside it in Elements." | `onboarding-and-elements-pane` |
| NE2 | Elements pane Find component | silence on no match | one status line only while a search fails | `onboarding-and-elements-pane` |
| ND1 | Docs start page | 45 lines of panel reference before the first step | "First minute" list; reference on "Panel basics" | `docs-start-and-plugin-api` |

Checked, nothing further to cut: Overview, Components, Inspector and the Sources pane, Profiler, Router and Validation (their noise passes ran in rounds 81-83 and their changes are archived; the sweep found no new always-visible text); the Services "in N containers" text (user decision: muted, as it is). Not cut: the Settings hints under Track updates and Record origins (they are the checkboxes' `aria-describedby` text); the Plugins detail sentence "i18n has its own tab." (it explains the button); the Store toolbar "Pinned <path>" chip (it holds Unpin).

### Checked against HEAD

| Item | State at HEAD | Bytes | Pick |
|---|---|---|---|
| 0 Review 1 "0 ms" rows | `profile.ts:52` `tinyOr` gives "0" for an exact 0; Chrome rounds to 100 µs off cross-origin isolation, so tiny hooks read "0 ms" (profiler.png) | 0 | built, item 0 (`round-83-followups`) |
| 0 Review 2 app-wide `transitionPlan` | `router-tab.ts` compares with the default; the hook fills it from the route or `router.options` | +some | not built (needs hook bytes; round 83 ASK USER 2 default "show it") |
| 0 Archive round 83 | seven changes, all tasks ticked, deltas in `openspec/specs` (checked block by block) | 0 | done in the planning commit |
| 3.16 Used by grouping | `services-tab.ts:711` one row per consumer | 0 | built, item 1 |
| 3.17, 3.18 | round 81 | – | skipped, built |
| 3.19, 3.21, 3.22, 3.23, 3.25 | round 81 | – | skipped, built |
| 3.20 On page column | `resources-tab.ts:41-56` "3 rendered" / "not rendered" badge | 0 | built, item 2 |
| 3.24 converter summary | `resources-tab.ts:247` count only for elements and attributes | 0 | built, item 2 |
| 3.26 filter `aria-controls` | `resources-tab.html:7-16` `aria-describedby` only | 0 | built, item 2 |
| 3.27 badges by the name | `tc`/`local` precede the count, which `margin-left: auto` pushes right (`resources-tab.css:65-71`) | – | skipped, true at HEAD |
| 3.41 summary links | `memory-tab.ts:74-94` one string | 0 | built, item 3 |
| 3.42 muted rows | no class, no CSS; `memory-tab` "Counts table" already requires it | 0 | built, item 3 |
| 3.43, 3.44, 3.47 | round 81 | – | skipped, built |
| 3.45 disabled reason | `memory-tab.html:16` no title | 0 | built, item 3 |
| 3.46 growth lines | `leak-check.ts:46-51` every grown measure | 0 | built, item 3 |
| 3.54 Received by | `messaging-tab.html:197-206` site text, "Select in Components" button | 0 | built, item 4 |
| 3.55 Subscribers footer | `messaging-tab.ts:560-565` one item per group (round 81) | – | skipped, true at HEAD |
| 3.56, 3.57 Dialogs | `src/hook/plugins/dialog.ts` Order column, raw booleans, choices always, `value: ''` row | about 0 | built, item 4 |
| 3.58 own-tab rows | `plugins-tab.html:18` "built-in"; `statusItems` counts links | 0 | built, item 4 |
| 3.75 ignored registration | `src/hook/plugins.ts:164` silent return | about +100 | built, item 4 |
| 3.63, 3.64 Settings | Track updates in Recording (`settings-page.html:66`); "From your dev server."; no buffer hint | 0 | built, item 5 |
| 3.61, 3.62 palette | `paletteRows` detail is the frame only; "Settings", "Keyboard shortcuts" (`panel-app.ts:168-169`) | 0 | built, item 5 (final sweep) |
| 3.29, 3.30 Timeline detail | `ownFields` "Source"; Message with "[DEV:aurelia] "; `printedText` | 0 | built, item 6 (final sweep) |
| 3.31 second half | fold runtime frames by function name | – | not built: optional in the finding; names are minified in production bundles |
| 3.32 "Page loaded at /" | title built in the hook (`timeline.ts:579`) from the trigger Router History shares; 5 requirements and about 40 e2e lines quote "page load" | – | not built: one word for a wide ripple; listed in the closing report |
| 3.52 Store pinned column | `.store-pinned` chip, no header | 0 | built, item 6 (final sweep) |
| 3.53 Store footer | round 81 ("N before reload") | – | skipped, built |
| 3.59 i18n | `answeredBy` always shown; header `nav-action` | 0 | built, item 6 (final sweep) |
| 3.60 Validation label | round 81 (rule 1.11) | – | skipped, built |
| 3.65 Sources pane `this` | round 77 | – | skipped, built |
| 3.66 Sources pane in the docs | nav groups the panes (true); `index.adoc` intro names two surfaces | 0 | built, item 8 (intro only) |
| 3.67 alt text | `sources-pane.adoc:9` names Elements and Editor, which the image does not show | 0 | built, item 8 |
| 3.68, 3.69 Elements pane | no no-match line; iframe hint points at the panel | 0 | built, item 7 (final sweep) |
| 3.70 narrow dark pane image | none | 0 | built, item 8 (QA shoots it) |
| 3.76-3.79 Plugin API docs | no TS shapes, no replace or ship sentence, stale badge sentence (the `plugin-ui` spec names it too), fixture text in user docs | 0 | built, item 8 |
| 3.80, 3.84 popups | heading only; no `lang`, `color-scheme`, macOS key | 0 | built, item 7 |
| 3.81 product name | Q6 | – | not built (user decision) |
| 3.82 First minute | `index.adoc:84-128` reference | 0 | built, item 8 |
| 3.83 720 vs 900 px | `split-pane.ts:6` 720 is right; 900 is the app switcher | – | skipped, true at HEAD |
| 3.85 pane picker and the hint | only the panel's picker writes the preference | 0 | built, item 7 |
| 3.86 stale images | three images predate rounds 70 and 73 | 0 | QA, item 8 task 3.1 |

Aurelia 1 parity: every item works on both versions; the leak check (item 3, growth lines) is Aurelia 2 only as today; the Aurelia 1 Dialogs panel has Lock only, so its State reads "locked" or nothing.

### Build order

| Order | Item | Change | Size |
|---|---|---|---|
| 0 | Round 83 carry-over: a 0 duration reads "<0.1 ms", the ruler start stays "0 ms" | `round-83-followups` | S |
| 1 | 3.16 Used by groups; NS1 | `services-used-by-groups` | S |
| 2 | 3.20, 3.24, 3.26; NR3 | `resources-small-findings` | S |
| 3 | 3.41, 3.42, 3.45, 3.46; NM3-NM5 | `memory-small-findings` | S-M |
| 4 | 3.54, 3.56, 3.57, 3.58, 3.75; NG1-NG3 | `messaging-and-plugins-rows` | M |
| 5 | 3.63, 3.64, 3.61, 3.62; NT1, NT2 | `settings-and-palette-words` | S |
| 6 | 3.29, 3.30, 3.52, 3.59; NL1, NL2, NS2, NI5 | `timeline-store-i18n-noise` | S-M |
| 7 | 3.68, 3.69, 3.80, 3.84, 3.85; NE1, NE2 | `onboarding-and-elements-pane` | S |
| 8 | 3.66, 3.67, 3.70, 3.76-3.79, 3.82 (3.86 by QA); ND1 | `docs-start-and-plugin-api` | M |
| 9 | Closing report of the 114 findings in `docs/team/ux-closing-report-2026-12-21.md` | none (docs/team only) | S |

ASK USER (none blocking; the default is built): (1) 3.16: the grouped Used by link selects the first instance of that name; default yes (no per-instance list). (2) 3.32 "page load /" stays (default; a hook word and about 40 e2e lines for one word). (3) 3.31 second half, folding Aurelia runtime frames by function name in bundled builds: default not built. (4) 3.82: the panel reference moves to a new "Panel basics" page; default yes. (5) Round 83 review 2, an app-wide `transitionPlan` on every route's Config: default show it (no hook change). (6) Still open: G9 agent writes beyond one property behind an opt-in (default: not built).

## Round 85

Planned on 2026-12-21 by the Project Owner with the Architect and the UX expert, on HEAD `388bff47` (round 84 QA passed, no open product defect; all nine round 84 changes already archived in `167aa065` and `cd7c87b2`, nothing to move). Input: `docs/team/market-research-2026-12-21.md` (R = request, sections 3-5) and the user's authorization of 2026-12-21 (candidates G1-G6 and the CI check; Firefox, a standalone or Vite-hosted mode, any context menu, stepping into binding expressions, apps in other extensions' pages and store publishing are out).

Bytes at HEAD (built, `dist/` current): `build/hook.js` 254,360 of 260,000, `hook-plugins.js` 16,707 of 20,000, pre-hook 3,714 of 4,096. Round 85 budget: `hook.js` about +2,950 in total (item 1 +750, item 2 +450, item 3 +1,300, stop at +1,800; item 4 +300; item 5 +150), every addition on demand or only while recording; `hook-plugins.js` and the pre-hook unchanged.

CI (read-only, `gh run view 50898326674 -R rar91279/devtools --log-failed`, commit `e60ef0f6`, which holds the local CI fixes of round 84): 947 passed, 3 failed, 3 flaky, 39 skipped. Failed: `aurelia1-devtools.spec.ts:482` (stale "page load" filter after cb8a4c28), `table-columns-devtools.spec.ts:152` on both fixtures (Router history Time header 87px against 84px rows; d35c4d6f fixed Store and Messaging only). Flaky: `child-event-aggregators-devtools.spec.ts:50` (both), `services-edit-devtools.spec.ts:84`; earlier runs also `failed-activation-row-devtools:16`, `inspector-devtools:272`, `messaging-devtools:144`, `two-apps-devtools:81`. Run 50897940834 was still running.

### Noise pass (UX expert, 2026-12-21)

Surfaces this round touches: Inspector (Bindables, Properties, Computed, Reactivity, Template) in the panel and the Elements and Sources panes, the Elements pane note, Resources value converter detail, the Sources pane note, Timeline and Overview error details, Router history header. Rule: empty means hidden; no new always-visible text, count, badge or button when a title, a hover action or an existing place does the job.

| # | Surface | Noise risk | Result | Built in |
|---|---|---|---|---|
| NI6 | Inspector property rows | a "not observed" word on every field | a dotted underline on the name, the reason and the fix in its title; observed rows unchanged | `not-observed-marks` |
| NI7 | Reactivity | a second graph view of the same edges | no graph; getter rows say "getter", "reads <name>" hops and "get <name>" go to rows already there | `reactivity-getter-rows` |
| NE3 | Elements pane note | a new "Bindings" section or count | one sentence in the existing note, only when the element has bindings, at most three then "and N more" | `element-own-bindings` |
| NI8 | Template section | a new column for "on selection" | an accent mark and order, title only | `element-own-bindings` |
| NR4 | Resources converter detail | an always-shown empty "Calls" section, a Timeline row per call | section only after recorded calls; no Timeline rows | `converter-callers` |
| NO2 | Sources pane note | a second line for the caller | the existing note reads "Called by <component>" | `converter-callers` |
| NL3 | Timeline and Overview errors | a Route field | "Raised in navigation to <route>" in the existing line | `reliability-measure-and-errors` |

Checked, nothing to cut: Router history header (item 0 changes widths only), Profiler (agent report only, no UI change).

### Checked against HEAD

| Item | State at HEAD | Bytes | Pick |
|---|---|---|---|
| 0 CI stale "page load" filter | `aurelia1-devtools.spec.ts:482` `^page load \/`; cb8a4c28 titles "Page loaded at /" | 0 | built, item 0 (`round-84-followups`) |
| 0 CI Router history header width | `router-tab.css:224` `overflow: visible` header cells against `--col-time` 84px rows; Linux 87 vs 84 | 0 | built, item 0 |
| 0 CI flaky tests | six tests pass only on retry, causes partly visible in the logs | 0 | built where the cause shows, item 0 |
| 0 Dialog `modal` default (ponytail doubt) | rc.2 Standard `options.modal: true`, Classic `lock: true`: every default dialog reads "modal" or "locked" | 0 | true, not a defect; ASK USER 1 |
| 0 `router-inspection` strict validation | 6c566992 made "Route config in the snapshot" over 500 characters; `--all --strict` failed | 0 | split in the planning commit; unit test check in item 0 |
| 0 Archive round 84 | all nine archived in round 84 | 0 | nothing to do |
| G1 not observed and dirty-checked (R5) | `property-watch.ts` computes `watchable` and `watchReason` per row, no UI shows `watchReason`; no dirty checker read | +400 | built, item 1 (`not-observed-marks`) |
| G4 dependency graph | edges exist: property → getter (Reacts here), property → bindings (Goes to); v2 getters have a row labelled "property" (accessor with get and set), v1 getters none, getter rows have no sources | +350 | built as getter rows, item 1 (`reactivity-getter-rows`); a drawn graph dropped (same edges, noise rule) |
| G2 element's own bindings (#18) | pane shows the containing component and its note; Template lists all bindings unmarked | +450 | built, item 2 (`element-own-bindings`) |
| G3 converter caller (R4) | Resources › Used in is static; rc.2 has #2157 `withContext` (opt-in only); every v2 binding has `useConverter`; v1 `ValueConverter.evaluate(scope)` | +1,300 | built, item 3 (`converter-callers`); Resources and the Sources pane, no Timeline rows (ASK USER 3) |
| G5 owner chain | built under `aurelia_read` `definition` (`owners`, `declaredIn`), not in `aurelia_component_state` | +100 | built, item 4 (`agent-tools-owners-and-reports`) |
| G5 source location | page script cannot find a function's file (Sources uses DevTools `inspect`, the editor uses the dev server) | – | not built, reason in the change |
| G5 per-interaction report | stop gives trigger, ms, spans, slowest; `cause`, component times and update bindings exist in the profile | +200 | built, item 4 |
| G6 detection time, idle CPU and memory | late starts detected (spec), never timed; idle panel cost never measured | 0 | measurement spec built, QA runs it, item 5; fixes are round 86 item 0 if over a bar |
| G6 error context | navigation errors recorded with source only (`install.ts:443`), no route | +150 | built, item 5 |
| G6 Chrome bug note | no troubleshooting entry | 0 | built, item 5 |

Out of this round (user, 2026-12-21): Firefox (R2), a standalone or Vite-hosted mode, any context menu (R7), stepping into binding expressions (R6, needs the framework), apps inside other extensions' pages (R8, blocked by Chrome). Store publishing is not a gap.

## Round 86

Planned on 2026-12-22 by the Project Owner with the Architect and the UX expert, on HEAD `db804916` (product code as at `9cb18d86`).

Context:
- Round 85 QA did not pass: D1, and the Aurelia 2 detection time over its bar.
- The user's request: "rerun e2e in real chrome browser (no headless) as well as ux/devex review, accumulate findings and plan / run next round, flaky tests first".
- The findings, deduplicated with a pick for each: `docs/team/review-round-86-2026-12-22.md`.
- Out of this round, by the user: Firefox, a standalone or Vite-hosted mode, any context menu, stepping into binding expressions, and apps inside other extensions' pages. Store publishing is not a gap.

Bytes at HEAD, built with `dist/` current:

| File | Size | Bar |
|---|---|---|
| `build/hook.js` | 259,145 | 260,000 (855 left) |
| `hook-plugins.js` | 16,707 | 20,000 |
| pre-hook | 3,714 | 4,096 |

Round 86 budget for `hook.js`: at most +400 in total, so the build stays at or under 259,550. The parts: item 0 at most +150, item 1 at most +150, item 3 at most +40 (only if the hop lacks its mode), item 5 at most +60. Past 259,900: first delete dead hook code (`HOOK_SIZES=1`), else defer the part (ASK USER, default defer). `hook-plugins.js` and the pre-hook stay unchanged.

Archived in the planning commit: six round 85 changes. Each had every task ticked, and its deltas are already in the main specs:
- agent-tools-owners-and-reports
- element-own-bindings
- not-observed-marks
- reactivity-getter-rows
- reliability-measure-and-errors
- round-84-followups

`converter-callers` stays open until QA passes D1.

### Noise pass (UX expert, 2026-12-22)

| # | Surface | Noise risk | Result | Built in |
|---|---|---|---|---|
| NI9 | Inspector marks | the dotted mark on most rows | fewer marks: getters and code fields lose `none` | `not-observed-noise` |
| NI10 | Reactivity | a new "written by" group | fromView hops move to the existing Comes from | `binding-direction-and-marks` |
| NI11 | Template | a fill that reads as a multi-selection | a 4 px accent edge, title and description only | `binding-direction-and-marks` |
| NR5 | Resources converter detail | a hint line "Record to see callers" | the existing "Used in" title only | `converter-callers-words` |
| NB1 | Build output | none (a terminal line) | one line per bar | `devex-docs-and-scripts` |

Checked, nothing to cut: Timeline (a state change only), Services (no visible change), Sources pane (same note), split pane (step size only).

### Checked against HEAD

| Item | State at HEAD | Bytes | Pick |
|---|---|---|---|
| Install race (H2, H11, D-1) | `devtools.ts:458` installs on show; `sidebar-debug-host.ts:156` answers "hook not available"; 43 specs check only `$au` | test 0, product 0 | 86/0 (`e2e-flaky-causes` E1, `flaky-product-causes` F1) |
| Services poll sticks (H3) | `services-tab.ts:665`: `pollPending` stays set when a read never answers; no `withinTimeout` | 0 | 86/0 F2 |
| Lost key presses (H4) | `realKey` sends no focus check | 0 | 86/0 E3 |
| Child aggregator miss (H5) | `message-log.ts:150-161`: `own` is cached and `misses` sticks until the next tree change | +70 | 86/0 F3 |
| Sources pane after the pause (H6) | `sources-app.ts:11-24` re-reads only after a pause that happened while the pane was hidden | 0 | 86/0 F4, verify first |
| Agent stop (H7) | `timeline-tab.ts:902` follows only after the quiet window; no recording event | +80 | 86/0 F5 |
| Split pane first step (H8) | `split-pane.ts:78-80` steps from `startSize`, not from the rendered size | 0 | 86/0 F6 |
| One-off CI waits (H9) | fixed reads, and no wait for the row, the flag or the toolbar | 0 | 86/0 E1, E2; open-in-editor and site-access only at a cause |
| CI load and reports (H10, D-3, D-4, D-5) | no `paths-ignore`, no `concurrency`, no timeout; `reporter: 'github'`; uploads only on failure; panel never captured | 0 | 86/0 E4, E5; sharding deferred |
| Slow runner switch (D-2) | none | 0 | 86/0 E2 |
| D1 converter owner under au-viewport | `timeline.ts:247` indexes only `bindingControllers()`; `binding-owners.ts:34` has the constructor fallback | +150 | 86/1 R1 |
| Detection 1,572 ms | `devtools-shell.ts:54` polls every 2,000 ms; `app-started` only refreshes plugins (`:685`) | 0 | 86/1 R2 |
| Ponytail 3, Aurelia 1 index | rebuilt on every tree change while recording | about 0 | 86/1 R3 |
| U1-U5 Not observed noise | `format.ts:209`, `inspector-view.ts:234`, `inspector-view.html:377`, `property-list.ts:219` | 0 | 86/2; ASK USER 1 for U3 |
| U6 fromView under Goes to | spec reactivity-section:76; fixture `counter.html:6` | 0 to +40 | 86/3 |
| U11 own-binding mark | `inspector-internals.css:300` fill; title only | 0 | 86/3 |
| U7-U10 caller words | `resources-tab.ts:183` "×count", "from view", leading "· "; `.html:86` | 0 | 86/4 |
| U12 Router "page load" | `router-tab.ts:806` | 0 | 86/4; `timeline.adoc` left to the user |
| D-6, D-7, D-11, D-12, D-19 scripts | `package.json:35, 46-49`; `unit-tests.yml:38`; bench specs | 0 | 86/5 |
| D-9 byte headroom | `vite.config.mjs:46-55` silent under the bar and in watch mode | 0 | 86/5 |
| D-8, D-10, D-14, U14 docs for developers | no `e2e/README.md`; AGENTS.md stale; design-constraints.md:146 theme override | 0 | 86/5 |
| D-15, D-17 user guide | `user-guide.md:3343-3349`; production build hint | 0 | 86/5 |
| D-16 agent tool actions | `agent-tools.ts:200, 221` (any action returns status), `:188` | +60 | 86/5 |
| D-13 `.gitattributes` | none; 266 files CRLF in this checkout | 0 | same point as under round 90 |
| D-18 orchestrator context, CLAUDE.md | belong to the user | 0 | drop for agents; named in the report |
| U13 reason on keyboard focus | needs a context menu | 0 | drop (user: no context menu) |
| H12 "@attached" store row | acceptable behaviour | 0 | drop |
| `waitForTimeout` outside the flaky specs | about 96 calls | 0 | done in 87/2 and 88/2 (`fixed-waits-rest`): every wait left under `e2e/tests` has a comment |
| CI sharding | 3 shards would take about 12 to 15 min | 0 | built in 91/2 `e2e-ci-shards` (a1809a05): four shards |

## Round 87

Planned on 2026-12-22 by the Project Owner with the Architect and the UX expert, on HEAD `55451711`.

Context:
- The user's request: "start round 87". Round 87 finishes round 86.
- Round 86 QA did not pass: D2 (split pane first step, headed), D3 (live page load title, `SLOW=4`), three flaky tests under `SLOW=4` or on Aurelia 1, and ponytail points 3 to 5.
- `devex-docs-and-scripts` was planned in round 86 and not built (round cap 6).
- QA extra (user): every round 87 touched spec and every previously flaky spec runs once with `HEADED=1` and once with `SLOW=4`, besides the full headless suite.
- Out of this round, by the user: Firefox, a standalone or Vite-hosted mode, any context menu, stepping into binding expressions, and apps inside other extensions' pages. Store publishing is not a gap.

Bytes at HEAD, built with `dist/` current:

| File | Size | Bar |
|---|---|---|
| `build/hook.js` | 259,291 | 260,000 (709 left) |
| `hook-plugins.js` | 16,707 | 20,000 |
| pre-hook | 3,714 | 4,096 |

Round 87 budget for `hook.js`: at most +140 in total (D3 at most +80, the agent tools at most +60, the message-log rewrite at most 0), so the build stays at or under 259,431. Past 259,900: first delete dead hook code (`HOOK_SIZES=1`), else defer the part (ASK USER, default defer). `hook-plugins.js` and the pre-hook stay unchanged.

Archived in the planning commit, with `--skip-specs` because their deltas are already in the main specs (checked requirement by requirement):
- binding-direction-and-marks
- converter-callers (QA ticked 3.1)
- converter-callers-words
- not-observed-noise
- round-85-followups

Kept open, only their QA task is left: `e2e-flaky-causes` (router under SLOW; the CI part waits until the user pushes) and `flaky-product-causes` (D2). They are ticked by round 87 QA through `slow-runner-flakes` and `round-86-followups`, and archived by the round 88 planner.

### Checked against HEAD

| Item | State at HEAD | Bytes | Pick |
|---|---|---|---|
| D2 split pane first step | `split-pane.ts`: `onKeydown` and `setStart` use `width`/`height` from the last ResizeObserver `contentRect`; QA saw 559 against a 603 px box | 0 | 87/0 `round-86-followups` F1 |
| D3 live page load title | `timeline.ts:369` live router event sets `pageLoadPushed` and pushes "Navigated to"; `pushPageLoad` needs `pre.pageLoad`, which the pre-hook sets on `detected`, after the first navigation | at most +80 | 87/0 F2; ASK USER 1 for Reload and record |
| Ponytail 3 late Services answer | `services-tab.ts:667`: `withinTimeout` frees the poll, the old read still writes when it answers | 0 | 87/0 F3 |
| Ponytail 4 message-log loop | `message-log.ts:157` `fresh = !(own = null)` in the loop header | at most 0 | 87/0 F4 |
| Ponytail 5 `kindTagged` | `inspector-view.ts:234` deletes `observe` and assigns into `row` of its input | 0 | 87/0 F5 |
| router:174 (1 of 3, SLOW) | `realKey` focus fix already in 6c9a96f9; cause not known | 0 | 87/0 `slow-runner-flakes` |
| router:159 (1 of 3, SLOW) | 10 s poll reads "no field": the Router tab on the second app has no Navigate field | 0 or product | 87/0 `slow-runner-flakes` |
| router:185 (3 of 3, SLOW) | D3 | see D3 | 87/0 F2, re-checked in `slow-runner-flakes` QA |
| services-first-visit Aurelia 1 c (1 of 3) | ends on `root:0`; maybe a late answer (ponytail 3) | 0 | 87/0 `slow-runner-flakes`, after F3 |
| DevEx D-6, D-7 scripts | `package.json:46-49` no `HEADED`; `e2e:soak` passes a file path | 0 | 87/1 |
| DevEx D-8 switches, D-10 AGENTS.md, D-14 README | no `e2e/README.md` | 0 | 87/1 |
| DevEx D-9 byte headroom | `vite.config.mjs:46` `sizeBar` prints nothing and skips in watch mode | 0 | 87/1 |
| DevEx D-11 coverage upload | `.github/workflows/unit-tests.yml:33` uploads `coverage/` | 0 | 87/1 |
| DevEx D-12 `reload` | `open http://reload.extensions/`, macOS only | 0 | 87/1 (documented) |
| DevEx D-15, D-17 guide | not changed since round 86 | 0 | 87/1 |
| DevEx D-16 agent tools | `agent-tools.ts:186` iframe wording | at most +60 | 87/1 |
| DevEx D-19 bench specs | already `describe.skipIf(!process.env.TREE_BENCH)` (4bd39b73) | 0 | drop, done |
| UX U14 theme override | `design-constraints.md:146` still lists "theme override (auto/light/dark)" | 0 | 87/1 |
| `waitForTimeout` outside the flaky specs (D-2 rest) | 154 calls; top files sidebar 16, plugins-devtools 6, aurelia1-devtools 6, console-references 5 | 0 | 87/2 `fixed-waits-sweep` (top four files) |
| QA unchecked: 3 s install wait on a frame without hook.js | prehook in all frames, hook.js only in `activeFrames()`; highlight uses the key's frame | 0 | 87/2, verify first, fix only at a cause |
| QA unchecked: Map, Set, Date previews and the class pattern | `CLASS_PREVIEW` needs `Name {`; previews read `Map(2) {` and `Set(1) {` | 0 | done, no work |
| `.gitattributes` (D-13) | not added | 0 | same point as under round 90 |
| CI sharding | no CI run since round 86 (not pushed) | 0 | built in 91/2 `e2e-ci-shards` (a1809a05): four shards |
| Other window shortcut listeners in the bubble phase (found by `slow-runner-flakes`) | Timeline, Profiler and Memory `onWindowKeydown`, inspector-view and property-list listen on `window` without capture, so the DevTools key forwarder on `document` sees Ctrl+F and friends first, as the Router tab and Messaging did | 0 | built in 88/3 `window-shortcuts-capture`, all five |

### Noise pass (UX expert, 2026-12-22)

| # | Surface | Noise risk | Result | Built in |
|---|---|---|---|---|
| NT1 | Timeline page load row | none; a title only, and one row fewer (no "Navigated to" twin) | same words as Router History | `round-86-followups` F2 |
| NS1 | Split pane | none; step size only | | `round-86-followups` F1 |
| NB1 | Build output | none (a terminal line) | one line per bar | `devex-docs-and-scripts` |

Checked, nothing to cut: Services (no visible change), Inspector (no visible change), Router tab (only if `slow-runner-flakes` finds a product cause; the UX expert reviews it then).

## Round 88

Planned on 2026-12-22 by the Project Owner with the Architect and the UX expert, on HEAD `c494507b`.

Context:
- The user's request: "start round 88". No new user scope: round 88 finishes the round 87 leftovers, makes room in the hook and picks the most valuable open backlog items.
- Round 87 QA passed with no product defect. After QA the orchestrator fixed ponytail 1 (`1d9d9903`) and ponytail 2 (`c494507b`, page-load window capped at 60 s); ponytail 3 and 4 are open.
- QA extra (user): every round 88 touched spec and every previously flaky spec runs once with `HEADED=1` and once with `SLOW=4`, besides the full headless suite.
- Out of this round, by the user: Firefox, a standalone or Vite-hosted mode, any context menu, stepping into binding expressions, and apps inside other extensions' pages. Store publishing is not a gap.

Bytes at HEAD, built with `dist/` current:

| File | Size | Bar |
|---|---|---|
| `build/hook.js` | 259,648 | 260,000 (352 left) |
| `hook-plugins.js` | 16,707 | 20,000 (3,293 left) |
| pre-hook | 3,714 | 4,096 (382 left) |

Round 88 budget for `hook.js`: item 0 at most 0, item 1 at least -3,000, items 2 and 3 0. `hook-plugins.js` and the pre-hook stay unchanged. No bar is raised.

Archived in the planning commit, with `--skip-specs` because their deltas are already in the main specs (checked requirement by requirement, every ADDED and MODIFIED requirement found in `openspec/specs`):
- devex-docs-and-scripts
- e2e-flaky-causes (its CI read is task 3.2, left open on purpose until the user pushes; named in the round 88 checklist)
- fixed-waits-sweep
- flaky-product-causes
- round-86-followups
- slow-runner-flakes

### Checked against HEAD

| Item | State at HEAD | Bytes | Pick |
|---|---|---|---|
| Ponytail 3 "Routes reloaded" too early | `router-tab.ts:621-623` announces after any `refresh()`, also an overtaken (`read !== snapshotRead`) or hidden one | 0 | 88/0 `round-87-followups` P3 |
| Ponytail 4 `placeOf` walks twice | `message-log.ts:161-162` fills again after a hit | at most 0 | 88/0 P4 |
| `bunx` scripts | `package.json:45-48` and `e2e-tests.yml:38, 47`; `e2e:soak` already `bun x` | 0 | 88/0 |
| 10 s page-load window in the words | `timeline-recording` "Page load caught live" says "less than 10 s old", no cap; guide and Antora pages name no window (Messaging's "up to 10 seconds" is unrelated); `timeline.adoc` is the user's | 0 | 88/0, new requirement for the 60 s cap |
| Archive rounds 86 and 87 | six changes complete, deltas in the main specs | 0 | done in the planning commit |
| Hook headroom | 352 bytes left; `framework-names.ts` 9,492 rendered (463 names, word coding saves about 3,270 characters); `getNodeBindingInfo` read only for `overrideContext`; duplicate `deepStack`, `isFramework`, `isObject` | -3,000 or more | 88/1 `hook-headroom-round-88` |
| Hook modules to `hook-plugins.js` | 3,293 free there; on-demand modules large enough to matter are 5.5 to 8.9 KB; agent tools must answer without the panel | 0 | not chosen (no fit); a new on-demand file would bypass the bars |
| Prose strings panel-side | about 5.2 KB of prose in `hook.js`, mostly agent tool descriptions and error texts their readers need | small | only as H4 if H1-H3 fall short |
| Fixed waits | 129 left: 69 in 36 files under `e2e/tests` (7 with a comment), 60 in `e2e/docs/screenshots.spec.ts` | 0 | 88/2 `fixed-waits-rest` (`e2e/tests`); screenshots deferred |
| Window shortcut listeners in the bubble phase | `timeline-tab.ts:317`, `profiler-tab.ts:203`, `memory-tab.ts:192`, `inspector-view.ts:632`, `property-list.ts:188`; Router and Messaging moved to capture in round 87 for the same cause | 0 | 88/3 `window-shortcuts-capture`: built (capture plus `stopPropagation` in all five) |
| Tab-root Find handlers without `stopPropagation` (found by `window-shortcuts-capture`) | Components, Services and Resources (`onKeydown` in each tab) focus their find field from a `keydown.trigger` on an element and call only `preventDefault`; the DevTools forwarder on `document` does not check `defaultPrevented`, so it may still forward Ctrl+F there (the inspector's own handler already stops it) | 0 | built in round 89 (`find-in-tab-roots`): each tab root stops Ctrl/Cmd+F only; unit tests with a `document` listener, real-DevTools tests in `inspector-devtools`, `services-used-by-devtools` and `resources-devtools` |
| Market research 2026-12-21 R3, R4, R5, G4-G6 | built in rounds 85 and 86 | 0 | done |
| Market research: component source location for agents | a page script cannot find a function's file (round 85 G5) | – | not built, reason unchanged |
| Market research: drawn dependency graph | the user closed #84; round 85 built getter rows instead (noise rule) | – | not offered |
| Post-RC1 gap 9 Performance track entry to the panel | Chrome offers extensions no reveal hook for a track entry (round 57 note, not re-proven) | – | not picked: needs a Chrome API |
| Post-RC1 gap 11 SSR | the research table already lists SSR and hydration as built | 0 | stale row, no work |
| Update causes, per-binding carry | needs `AsyncContext` (Waiting 10) | – | same point as Waiting 10 |
| `.gitattributes` (D-13) | not added | 0 | same point as under round 90 (the user: stays deferred) |
| CI sharding | no CI run since round 86 (not pushed) | 0 | built in 91/2 `e2e-ci-shards` (a1809a05): four shards |
| Screenshot spec fixed waits | 60 settle waits, only QA runs the docs run, no flakiness reported | 0 | same point as under round 90 |

### Noise pass (UX expert, 2026-12-22)

| # | Surface | Noise risk | Result | Built in |
|---|---|---|---|---|
| NR6 | Router status announcement | one announcement fewer for an overtaken read | screen reader only, no visible change | `round-87-followups` P3 |
| NK1 | Timeline, Profiler, Memory, inspector, property list shortcuts | none; the same keys, now kept from DevTools | no visible change | `window-shortcuts-capture` |

Checked, nothing to cut: the hook cuts (no visible change, error texts word for word), the fixed waits (tests only), the scripts (terminal only).

## Round 89

Planned on 2026-12-22 by the Project Owner with the Architect and the UX expert, on HEAD `776f2ae2`.

Context:
- The user's request (2026-12-22): "A and prepare to the next release Candidate". A small round: option A (the round 88 carry-over, Ctrl+F in the remaining tabs, the narrow Profiler list) and release candidate 2.0.0-rc.3, built last.
- Round 88 QA passed with no product defect; one unnamed unit failure in one of four full `bun test` runs. After QA the orchestrator fixed the ponytail finding (`9202a050`) and, on the user's request, added the relationship and rights note to the README (`f900d7f5`) and the Antora footer (`776f2ae2`). `docs/antora/modules/ROOT/pages/timeline.adoc` and `docs/antora/supplemental-ui/*` stay the user's.
- QA extra (user): the full suite once headless; every round 89 touched spec and every previously flaky spec once with `HEADED=1` and once with `SLOW=4`.
- Out of this round, by the user: Firefox, a standalone or Vite-hosted mode, any context menu, stepping into binding expressions, apps inside other extensions' pages, CI sharding (waits for a push), the 60 screenshot-spec waits. Store publishing is not a gap. `.gitattributes` stays deferred.

Bytes at HEAD (`dist/` built after `9202a050`; later commits are docs only):

| File | Size | Bar |
|---|---|---|
| `build/hook.js` | 254,598 | 260,000 (5,402 left) |
| `hook-plugins.js` | 16,707 | 20,000 (3,293 left) |
| pre-hook | 3,714 | 4,096 (382 left) |

Round 89 budget: 0 bytes for every item (tests, panel code, docs and version files only). No bar is raised.

Archived in the planning commit, with `--skip-specs` because their deltas are already in the main specs (checked requirement by requirement: "Headed scripts show the browser", "Refresh routes", "Page load window ends after a minute", "Round 88 hook headroom", "Condition waits in every spec", "Shortcuts act before the DevTools forwarder", each found with its round 88 text in `openspec/specs`):
- round-87-followups
- hook-headroom-round-88
- fixed-waits-rest
- window-shortcuts-capture

### Checked against HEAD

| Item | State at HEAD | Bytes | Pick |
|---|---|---|---|
| Archive round 88 | four changes, every task ticked, deltas in the main specs | 0 | done in the planning commit |
| Unit flake of round 88 QA | 1 unnamed failure in 1 of 4 full runs, not seen in 3 reruns; earlier unit flakes came from GC (`9574dd6d`, `9cb18d86`) and fixtures left running (`tests/memory-tab.spec.ts`, round 88) | 0 | 89/0 `round-88-followups`: at least 5 full runs with per-test output, name it and fix the cause, or record and stop |
| Tab-root Find handlers without `stopPropagation` | still true: `components-tab.ts:1272`, `services-tab.ts:871`, `resources-tab.ts:378` call only `preventDefault` on Ctrl/Cmd+F from a `keydown.trigger` on the tab root; the forwarder on `document` (bubble) ignores `defaultPrevented` | 0 | 89/1 `find-in-tab-roots`: `stopPropagation` on the tab root for Find only (the element runs before `document`, so no capture listener is needed) |
| Narrow Profiler list (round 69 note) | already fixed by `a0e313de` (2026-12-19): the CSS cap `min(var(--split-start), 3 rows)` is gone from `profiler-tab.css`; `split-pane` takes `stacked-start="60"` and clamps to `minNow`/`maxStart` itself, so `--split-start` and `aria-valuenow`/`aria-valuemax` come from the same `startSize`; `tests/split-pane.spec.ts` covers it | 0 | dropped: done; no UX review needed (nothing changes) |
| Release candidate 2.0.0-rc.3 | `package.json` and `manifest.json` `version_name` are `2.0.0-rc.2`; 870 commits since `82b13585` (313 `feat`/`fix`); rc.2 named as current in `README.md:13`, `docs/store/listing.md:1`, `docs/user-guide.md:3058`, `settings.adoc:81`; the user guide lacks the relationship and rights note | 0 | 89/2 `release-candidate-3`, built last |
| `.gitattributes` | not added | 0 | same point as under round 90 (the user: stays deferred) |
| CI read of `e2e-flaky-causes` 3.2, CI sharding | no push | 0 | done in 91/1 `e2e-ci-flakes` (the CI read) and 91/2 `e2e-ci-shards` (a1809a05) |
| Screenshot spec fixed waits | 60 settle waits | 0 | same point as under round 90 (out of the round, by the user) |

### Noise pass (UX expert, 2026-12-22)

| # | Surface | Noise risk | Result | Built in |
|---|---|---|---|---|
| NK2 | Components, Services and Resources Ctrl+F | none; the same key, now kept from DevTools | no visible change | `find-in-tab-roots` |
| NV1 | Settings footer version | none; the existing line reads 2.0.0-rc.3 | no new text | `release-candidate-3` |

Checked, nothing to cut: the flake hunt (tests only), the changelog and release text (files, not UI), the guide note (two sentences the README and the Antora start page already carry).

## Round 90

Planned on 2026-12-22 by the Project Owner with the Architect and the UX expert, on HEAD `a56caa41`.

Context:
- The user's request (2026-12-22): "plan round 90 with unofficial in settings footer, also add links to aurelia home page and docs, consider publishing exactly version of aurelia used by application (deriving from build version of aurelia core libs) and plugin versions into plugins tab".
- Round 89 QA passed with no product defect. Observation: Profiler Record clicked twice before the hook answers starts a second recording. Ponytail nit: one focus check copied into three Ctrl+F e2e tests. After QA the orchestrator committed the unofficial wording (cf184259, 79c86eb4, a56caa41) everywhere but the Settings footer.
- QA extra (user): the full suite once headless; every round 90 touched spec and every previously flaky spec once with `HEADED=1` and once with `SLOW=4`; the docs header badge, header links and footer in light and dark mode and at a narrow width (Antora preview).
- Rules kept: `docs/antora/modules/ROOT/pages/timeline.adoc` is the user's; `docs/antora/supplemental-ui/*` is the user's except the one header link of item 1.
- Out of this round, by the user: Firefox, a standalone or Vite-hosted mode, any context menu, stepping into binding expressions, apps inside other extensions' pages, CI sharding, the 60 screenshot-spec waits. Store publishing is not a gap. `.gitattributes` stays deferred. The extension name stays AureliaDevTools.

Bytes at HEAD (`dist/` built 2026-12-22 19:40, after the last `src/` commit `669519b8`):

| File | Size | Bar |
|---|---|---|
| `build/hook.js` | 254,598 | 260,000 (5,402 left) |
| `hook-plugins.js` | 16,707 | 20,000 (3,293 left) |
| pre-hook | 3,714 | 4,096 (382 left) |

Round 90 budget: 0 bytes for items 0 and 1; at most +100 bytes in `hook.js` for item 2 (a plugin's own `version` passed through). No bar is raised.

Archived in the planning commit, with `--skip-specs` because their deltas are in the main specs with the same text (compared requirement block by requirement block: "Repeatable unit suite", "Find on a tab root stays in the panel", "Release candidate 2.0.0-rc.3", "Release candidates are prepared locally", "Relationship and rights note"):
- round-88-followups
- find-in-tab-roots
- release-candidate-3

### Checked against HEAD

| Item | State at HEAD | Bytes | Pick |
|---|---|---|---|
| Archive round 89 | three changes, every task ticked, deltas in the main specs | 0 | done in the planning commit |
| Profiler Record twice before the hook answers | still true: `profiler-tab.ts:494` `toggleRecording()` reads `recording`, which `start()` sets only after `await startProfiling()`; Ctrl+E (`:986`) and Reload and profile take the same path | 0 | built in round 90 (`round-89-followups`): a private `starting` flag in `start()` and `reloadAndProfile()`, cleared in `finally`; a second Record, Ctrl+E, Ctrl+Shift+E or Reload and profile while it is set does nothing; unit tests in `profiler-tab.spec.ts` |
| Ctrl+F focus check copied three times | still true: `inspector-devtools.spec.ts:301`, `resources-devtools.spec.ts:115`, `services-used-by-devtools.spec.ts:66` | 0 | built in round 90 (`round-89-followups`): `expectFindFocus(panel, tab, label)` in `e2e/helpers/devtools-cdp.ts`, used by the three tests |
| Settings footer unofficial and Aurelia links | footer is "Aurelia DevTools 2.0.0-rc.3", "Aurelia 2 on this page", "User guide" (`settings-page.html:156-160`), shared by the panel and the Elements pane; the Sources pane has no Settings | 0 | 90/1 `settings-footer-links` |
| Docs header "Aurelia" link | `header-content.hbs` links "Aurelia docs" and "GitHub" only | 0 | 90/1 `settings-footer-links` (user-authorized line) |
| Exact Aurelia and plugin versions | hook knows the major only (`apps.ts:7`). Research: no built Aurelia 1 or 2 package (core or plugin) nor i18next holds a version literal, banner or versioned source map; proof exists only in script or source-mapped URLs that name `<package>@<version>` (CDN, jspm, pnpm or bun isolated installs). Bundled apps, both fixtures included, stay unknown | +100 | built in round 90 (`aurelia-package-versions`): `src/shared/package-versions.ts` parses the `script` and `sm-script` URLs `SidebarDebugHost.getPackageVersions()` lists (no content, no fetch; kept per document once found), read when Overview, Plugins or Settings is shown; Settings footer and Overview header show the proven version, the Plugins detail header the Dialogs, i18n and Validation package version or a plugin's reported `version` (hook `plugins.ts`, hook.js +100 bytes); e2e `package-versions-devtools.spec.ts` serves each fixture's entry at a versioned path |
| Exact version in agent tools (`aurelia_read apps`) | the tool runs in the page, which cannot read the DevTools resource list; `performance` entries would cost hook bytes, hold 250 entries and miss source-mapped originals | 0 | built another way in 96/2 (63f63c71): the devtools page hands the version over, and `aurelia_issues` answers it |
| Exact version for bundled apps (most production apps, Aurelia 1 and 2) | the built code never states its version | 0 | not buildable: nothing to read without guessing; written in the guide |
| `.gitattributes` | not added | 0 | deferred (user) |
| CI sharding, CI read of `e2e-flaky-causes` 3.2 | no push | 0 | done in 91/1 `e2e-ci-flakes` (the CI read) and 91/2 `e2e-ci-shards` (a1809a05) |
| Screenshot spec fixed waits | 60 settle waits, 64 in round 102 | 0 | out of this round (user) |
| Other external link colour | only `.settings-about a` uses `--accent-text` (`settings-page.css:178`); the inspector's "Why?" (`inspector-view.html:96`) and the state notice's "Troubleshooting" (`state-notice.html:12`) keep the browser link colour (`:root.dark` sets `color-scheme: dark`, so it stays readable) | 0 | built in 91/4 `accent-links` (9aea8290): one shared rule |

### Noise pass (UX expert, 2026-12-22)

| # | Surface | Noise risk | Result | Built in |
|---|---|---|---|---|
| NF1 | Settings footer | two more muted lines inside Settings only, no buttons | kept: the user asked for both; links are text links, the separators `aria-hidden` | `settings-footer-links` |
| NF2 | Docs header | one more header link | kept: the user authorized it | `settings-footer-links` |
| NV2 | Settings footer, Overview header | the version text grows; Overview shows a version where it showed none | kept only when proven; panel and pane headers stay "Aurelia N" | `aurelia-package-versions` |
| NV3 | Plugins tab | a version per selected row | detail header only, muted, empty means hidden; list rows unchanged | `aurelia-package-versions` |
| NP6 | Profiler Record | none; a second start is ignored, no "Starting…" text | no visible change | `round-89-followups` |

## Round 91

Planned on 2026-12-23 by the Project Owner with the Architect and the UX expert, on HEAD `0ecfd033`.

Context:
- The user's request (2026-12-23): "start round 91", on the open list after round 90.
- Round 90 QA passed with no product defect. Ponytail: should fix 1 (an exact version proven by a URL of another frame or copy of Aurelia), nice to have 2 (`settings-page.ts` version lookup twice). The orchestrator's CI fix 0ecfd033 (profiler Ctrl+E e2e, DOM click) needs a local QA run.
- After the user's push, GitHub Actions on `0ecfd033` (read-only): main run 51187185057, 975 passed, 0 flaky, 36.1 min; old branch run 51187175765, 971 passed, 4 flaky.
- QA extra (user, 2026-12-22): the full suite once headless; every round 91 touched spec and every earlier flaky spec (the 4 CI flakes included) once `HEADED=1` and once `SLOW=4`.
- Rules kept: `docs/antora/modules/ROOT/pages/timeline.adoc` and `docs/antora/supplemental-ui/*` are the user's. Never tag or push.
- Out of this round, by the user: Firefox, a standalone or Vite-hosted mode, any context menu, Copy as Markdown or copy context for AI, stepping into binding expressions, apps in other extensions' pages, the 60 screenshot-spec waits, the PDF page-18 table, exact versions for bundled apps, removing the DevTools tab when the extension is disabled. Store publishing is not a gap. `.gitattributes` stays deferred. The extension name stays AureliaDevTools.

Bytes at HEAD (`dist/` built 2026-12-22 22:32, after the last `src/` commit `73892857`):

| File | Size | Bar |
|---|---|---|
| `build/hook.js` | 254,698 | 260,000 (5,302 left) |
| `hook-plugins.js` | 16,707 | 20,000 (3,293 left) |
| pre-hook | 3,714 | 4,096 (382 left) |

Round 91 budget: 0 hook bytes for every item. No bar is raised.

Nothing to archive in the planning commit: the round 90 changes (settings-footer-links, round-89-followups, aurelia-package-versions) were archived by the orchestrator in add28bce.

### Checked against HEAD

| Item | State at HEAD | Bytes | Pick |
|---|---|---|---|
| Exact version from another frame or copy | still true: `getPackageVersions()` (`sidebar-debug-host.ts:1467`) parses every `script` and `sm-script` URL `getResources` lists, subframes included (the API gives no frame per resource); `aureliaPackageVersion` applies it to every app of that major (`overview-tab.ts:93`, `settings-page.ts:244/249`, `plugins-tab.ts:93`) | 0 | 91/0 `round-90-followups`: a script URL counts only when the app's frame lists it (DevTools-side eval in that frame: `document.scripts` or resource timing), a source-mapped URL only on a one-document page; and only when that frame has one app of that major. Built (1730c3ad) |
| `settings-page.ts` lookup twice | still true (`:244`, `:249`) | 0 | 91/0: one `exactVersion` getter. Built (1730c3ad) |
| Local run of 0ecfd033 | not run locally | 0 | 91/0 QA task: headless, `HEADED=1`, `SLOW=4` |
| `e2e-flaky-causes` task 3.2 | open in the archive (`2026-12-22-e2e-flaky-causes/tasks.md:21`) | 0 | 91/1 `e2e-ci-flakes`: ticked with the CI numbers. Built |
| CI flake `agent-tools-devtools:155` (Aurelia 1) | CI: `runTool` at `:160` threw "reading 'tools'" for the whole 10 s poll (nothing answered `devtoolstooldiscovery`) | 0 | 91/1: cause not proven. **Corrected in round 92:** there was no 10 s poll. `expect.poll` does not retry when its callback throws, so the first `runTool` before the full hook was installed failed the test; every test in the file now waits with `waitForHook`. Round 91 text: the listener is added in `install()` for every app (`install.ts:1081`), and the earlier Aurelia 1 tests in the same file call `runTool` right after `showPanel` without a wait and passed, so for 10 s the page had no full hook. Suspects not shown in the code: an install from before the navigation still in flight when the panel is shown (`devtools.ts` `installs` merges a later install into it), or `install()` throwing once on Aurelia 1. Not fixed; recorded here with the CI message "page.evaluate: TypeError: Cannot read properties of undefined (reading 'tools')" at `:160`. QA runs it `--repeat-each=3`, `HEADED=1` and `SLOW=4`; if it fails again, read `devtools.ts` install state in the devtools page |
| CI flake `aurelia1-devtools:675` | CI: URL stayed `/` 5 s after Go `/users/1`; Routes tree present at failure time | 0 | 91/1: proven, test-side. The Navigate field and Go exist only after the tab read the router (`router-tab.html` `if.bind="isReady"`), and the CDP `eval` helper returns `undefined` when the expression throws, so typing and Go were skipped silently. The spec now waits for the field (also the same pattern at `:776`). Built |
| CI flake `performance-track-devtools:102` | CI: `announced` read "0 actions"; the helper (`:28`) reads the first `[role=status]` of the panel | 0 | 91/1: proven, product. The panel has one shared live region (no Settings status line); a Store tab that mounted behind another tab or Settings kept `active = true` and announced "0 actions" over "Aurelia performance track on". The Store tab now takes the selected tab and Settings state on activate (unit test first). Built (a38461df) |
| CI flake `table-columns-devtools:152` (Aurelia 1) | CI: `kept('#panel-history')` "" at `:208`; `:207` and `:208` read once after reopening | 0 | 91/1: proven, poll both. Built |
| CI e2e 36 min in one job | one job, `workers: 1`, `fullyParallel: false` | 0 | 91/2 `e2e-ci-shards`: 4 shards, blob reports, a merge job; checked by the YAML unit test and `--list --shard=i/4`; the real check is the user's next push. Built (a1809a05): shards of 260 / 248 / 254 / 254 tests; shard 1 holds 202 of the 600 real-DevTools tests, so it is likely the slowest. Not rebalanced |
| Expand click target (Discord item 7) | only the arrow and a non-editable value toggle (`property-list.html:13-22`, `property-list.ts:302`) | 0 | 91/3 `property-name-expands`: a click on the name of an expandable row toggles it. Built (a1f5df93) |
| Accent colour for "Why?" and "Troubleshooting" | browser link colour (`inspector-view.html:96`, `state-notice.html:12`); only `.settings-about a` uses `--accent-text` | 0 | 91/4 `accent-links`: one shared rule, no new token. Built |
| Settings footer "User guide" URL | points at `github.com/aurelia/devtools/blob/main/docs/user-guide.md` | 0 | the user said yes on 2026-12-23. Built in round 92 item `help-links`, together with "Troubleshooting", "Why?" and the install steps |
| Exact version in `aurelia_read apps` | unchanged | 0 | built another way in 96/2 (63f63c71), see round 90 |

### Noise pass (UX expert, 2026-12-23)

| # | Surface | Noise risk | Result | Built in |
|---|---|---|---|---|
| NV4 | Settings footer, Overview header, Plugins detail | fewer exact versions on pages with iframes or two apps | kept: never guess; the major shows as before round 90 | `round-90-followups` |
| NE1 | Property list (every surface) | pointer cursor on expandable names | kept: no new text, colour, underline or button; arrow and keys unchanged | `property-name-expands` |
| NL1 | Inspector error notice, not-found notice | link colour changes | kept: matches the footer links and `.link-btn`; no new token | `accent-links` |
| NC1 | CI | none in the UI | not a UI change | `e2e-ci-flakes`, `e2e-ci-shards` |

## Round 92

Planned on 2026-12-23 by the Project Owner with the Architect and the UX expert, on HEAD `68446a5e`.

Context:
- The user's words (2026-12-23), answering the graph question and the help link question: "1 do intended rows, try to be as infomative as possible, explore button showing graph on click in bigger view with svg. as a can remember prev version of graph was pretty small and implemented with pseudo graph (text with arrows) 2 yes modify links" ("intended" means indented).
- Background: `docs/team/market-research-2026-12-23.md`.
- Round 91 QA passed with no defects; its five changes are archived (41979008). Nothing to archive.
- CI on `41979008` (read-only): e2e run 51288474099, 975 passed, 3 flaky, 0 failed, 12.2 min in 4 shards; unit run 51288474202 failed.
- Rules kept: `docs/antora/modules/ROOT/pages/timeline.adoc` and `docs/antora/supplemental-ui/*` are the user's; neither has a link or text this round changes. Never tag or push; `v2.0.0-rc.3` stays.

Bytes at HEAD (`dist/` built after the last `src/` commit `1730c3ad`):

| File | Size | Bar |
|---|---|---|
| `build/hook.js` | 254,698 | 260,000 (5,302 left) |
| `hook-plugins.js` | 16,707 | 20,000 (3,293 left) |
| pre-hook | 3,714 | 4,096 (382 left) |

Round 92 budget: at most 1,400 hook bytes (overlay 900, virtual-repeat 500; minified sketches of the added code measured 516 and 346). 0 for every other item. No bar is raised.

### Checked against HEAD

| Item | State at HEAD | Hook bytes | Pick |
|---|---|---|---|
| Picker and highlight over a modal dialog | true: hosts under `<html>` (`overlay.ts` `ensureHost`, `updates.ts` `ensureHost`). Options tried in Chromium on a stub page: a popover alone paints on top but gets no events; `window` capture misses disabled buttons and a `closedby="any"` dialog still closes; the host as popover inside the open dialog works | up to 900 | 92/0 `overlay-over-modal-dialogs` |
| CI unit failure | reproduced locally with the CI file order. Seven tests fail in both runs, not one, from two leaks: an armed start in `hook-app-events` never stops recording; `spyOn(document, 'addEventListener')` in `hook-overlay` leaves an own property, which breaks six leak check tests | 0 | 92/1 `ci-order-and-poll-flakes`. Built, with a third leak found by a reversed run (`contentscript.spec.ts`); the suite passes in five file orders |
| CI flake `agent-tools-devtools:113` | proven: `expect.poll` does not retry when its callback throws, and the hook was not there yet. Also explains `:155` of round 91 | 0 | 92/1. Built: `waitForHook` before the first `runTool` in every test |
| CI flake `exclude-rules-devtools:47` (Aurelia 1) | found in the code: after a reload the panel resumes recording, and the spec's click on Record stops it | 0 | 92/1. Built: the spec waits for the resumed recording |
| CI flake `open-template-devtools:81` | open, cause not known; the slow cold start is refuted. CI: `locator('user-card').first()` "element(s) not found" after 5 s, but the page load had ended after 403 ms and the DevTools screenshot shows an empty `<app>` and 6 console errors, so the app never started. Not reproduced in 11 cold loads locally. Suspect, not proven: Vite answers 504 "Outdated Optimize Dep" for modules of a dev server that is still optimising | 0 | 92/1: recorded, not fixed. If it fails again, print the page's failed requests and the dev server's output (`stdio: 'ignore'` hides it today) |
| Help links and install steps | true: `settings-page.ts:34`, `state-notice.ts:21`, `README.md:67`, `user-guide.md:126`, `index.adoc:33`; both new URLs answer 200. Troubleshooting has no entry for two notices that link to it | 0 | 92/2 `help-links` |
| virtual-repeat and `$previous` | true, read in the npm packages: the v2 view-model has no `forOf`, its binding no `targetProperty`, `views` holds only rendered rows, so the item number must come from `$index`. `$previous` is on by default (`contextual: false` turns it off) and `undefined` for the first item | +313 | 92/3 `virtual-repeat-context`. Built; unit stubs only, no fixture runs the plugin |
| Indented Reactivity rows, own section | all data is in `DataFlowSnapshot`; real snapshots: app 21 rows, counter 4, user-card 5 | 0 | 92/4 `reactivity-row-chains`. Built; steps below a getter list its page parts before the getters that read it |
| Graph in a big view | removed in 3d8bfc26; layout code can be reused | 0 | 92/5 `reactivity-graph-prototype`: prototype and note only. Done: `prototypes/reactivity-graph.html`, `reactivity-graph-exploration.md` (about 25,000 UI bytes; recommendation: try the indented rows on real components first). Waits for the user |

### Noise pass (UX expert, 2026-12-23)

| # | Surface | Noise risk | Result | Built in |
|---|---|---|---|---|
| NR1 | Closed Reactivity rows | longer summary | kept: ", n more through getters" only above zero | `reactivity-row-chains` |
| NR2 | Open Reactivity rows | many more lines | wanted by the user inside an opened row; "shown above", 8 levels and 20 steps per nested list bound it | `reactivity-row-chains` |
| NR3 | Inspector | one more top-level header | kept: collapsed, and Internals loses one | `reactivity-row-chains` |
| NR4 | Repeat context | a `$previous` row | only when there is a previous item. It is on by default in Aurelia, so every item but the first gets the row | `virtual-repeat-context` |
| NR5 | Footer, notices | none, only link targets | kept | `help-links` |

### Not in this round

| Finding | Decision | Reason |
|---|---|---|
| Checkbox for booleans, swapping the Save and Load icons, agent tool improvements, update causes without the Timeline, unregistered element warnings, one guide instead of two | built in round 93, all six | proposed to the user, not answered: 93/5, 93/9, 93/6, 93/7 and 93/1 |
| Copy for AI | ruled out | until the user says otherwise |
| Product code for the graph | built, 93/2 to 93/4 | the user decides after trying the prototype (bdaca687) |
| A fixture with the real `@aurelia/ui-virtualization` | same point as under round 96 | new dependency, the user's decision |
| `virtual-repeat` in the Template section's controller list | open | not asked; needs its own item reads. Still true in round 102 |
| Picker over a modal dialog inside a shadow root | limit | the dialog is not found from the document; recorded in the design |
| `package.json` `repository` URL | reported | names the original repository; not a help link or install step |
| Reactivity rows: reason line for `oneTime`, reasons above the groups, two-way inputs under Comes from, indentation from the fifth level at 280 px; nice to have: current values on reads steps | built, 93/0 `reactivity-row-reasons` | UX review after QA; visible text needs its own QA run |

## Round 93

Planned on 2026-12-24 by the Project Owner with the Architect and the UX expert, on HEAD `b7022fac`.

Context:
- The user's decisions: "1 build graph as prototype shows" (2026-12-23), and to take the graph together with the rest into round 93. The research items P5 to P12 of `docs/team/market-research-2026-12-23.md` are in scope as relayed by the coordinator.
- Round 92 QA passed with no defects; its six changes are archived (b7022fac). Nothing to archive. The UX review left findings on the Reactivity rows: item 0.
- Rules kept: `docs/antora/modules/ROOT/pages/timeline.adoc` and `docs/antora/supplemental-ui/*` are the user's. Never tag or push; `v2.0.0-rc.3` stays.

Bytes at HEAD (`dist/build`):

| File | Size | Bar |
|---|---|---|
| `hook.js` | 255,647 | 260,000 (4,353 left) |
| `hook-plugins.js` | 16,707 | 20,000 (3,293 left) |
| `prehook.js` | 3,714 | 4,096 (382 left) |
| `panel.js` / `panel.css` | 484,518 / 105,622 | none, reported |
| shared chunk (`devtools-shell-*.js`) | 520,231 | none, reported |

Round 93 budget: at most 3,550 hook bytes (P5 900, P7 1,000, P6 1,500, P12 150), which leaves about 800. Minified size sketches measured 637, 848 and 1,246 for P5, P7 and P6; they were measured for size only, not run. P12 was not sketched. P11 is planned with 0 and may ask for at most 300. No bar is raised.

### Checked against HEAD

| Item | State at HEAD | Hook bytes | Pick |
|---|---|---|---|
| Reactivity rows, UX findings | true: `writesBack` covers only `fromView`; no `oneTime` text; the own reason stands under Comes from; `reactivity.css` sets the fifth level's padding to 0 up to 319.98 px | 0 | 93/0 `reactivity-row-reasons` |
| Reactivity rows in plainer words (user, 2026-12-24) | true: a value read through a repeat takes two rows, and "div · text" does not say that it is an element of the own template | 110 | 93/0b `reactivity-rows-plainer` |
| P10 one guide | true: `user-guide.md` 3,941 lines, about 44,000 words, next to about 46,000 words of pages. No reference from `src/` | 0 | 93/1 `one-guide` |
| Graph | not in the product; the prototype's layout computes 300 boxes in 4 to 8 ms (Bun), drawing not measured | 0 | 93/2 to 93/4 `reactivity-graph` |
| Graph from the Elements pane | blocked: Chrome never switches from a pane to a panel, so "Open in Aurelia panel" was removed (5e9de9cc), and `elements-sidebar` "No panel bar in the Elements pane" forbids it. The note's claim that such a message exists is out of date | 0 | dropped, ASK USER 1 |
| P8 checkbox for booleans | true: one text field in `property-list.html:47-56`; blur commits, so the click on the checkbox needs care | 0 | 93/5 `small-ui-round-93` |
| P9 Save and Load icons | true: reversed against Chrome's `import.svg` (up, load) and `download.svg` (down, save) | 0 | 93/5 |
| P12 host tag on attribute rows | true: the label is the attribute name; the tree data has no host tag for attributes, and the parent row is wrong for plain elements | up to 150 | 93/5 |
| Column headers (user, 2026-12-24) | true: the divider stood 1 to 2 px from the labels in the lists, and "On page" did not say that it counts uses | 0 | 93/5 |
| Overview: library versions and Aurelia links (user, 2026-12-24) | true: versions come only from script URLs that name them, which a Vite dev server never has; no link to the Aurelia home page or docs | 0 | 93/5b `overview-versions-links` |
| Search in the tree (user, 2026-12-24) | true: every tab had its own pill among other buttons, and the count stood far away in the status bar | 0 | 93/5c `search-in-the-tree` |
| P5 update causes without the Timeline | true: causes come only from recorded layers | up to 900 | 93/6 `update-causes-without-timeline` |
| P7 unregistered elements | true: nothing reports them | up to 1,000 | 93/7 `unregistered-elements` |
| P11 watches after a reload | true: they end with the document. Can be done in the devtools page, which lives as long as DevTools | 0 planned | 93/8 `watches-survive-reload` |
| P6 agent tools | true: no path, no root or depth, no updates or reactivity | up to 1,500 | 93/9 `agent-tools-paths` |

### Noise pass (UX expert, 2026-12-24)

| # | Surface | Noise risk | Result | Built in |
|---|---|---|---|---|
| NR1 | Open Reactivity rows | more lines | only where a reason or a writer exists; closed rows unchanged | `reactivity-row-reasons` |
| NR1b | Open Reactivity rows | longer element names | id or first class only, at most 24 characters; a repeat takes one line less, its item number is in the tooltip | `reactivity-rows-plainer` |
| NR2 | "Show graph" in the header and in open rows | two new buttons | approved by the user; none in the panes | `reactivity-graph` |
| NR3 | Boolean editor | a checkbox | only in the open editor | `small-ui-round-93` |
| NR4 | Attribute rows | a few more letters per row | kept: it is what the template says | `small-ui-round-93` |
| NR4b | Search row in every list | one more line in Timeline, Store, Messages and Profiler | nothing always visible is added; count, steps and Clear text show only with text; Components, Services, Resources and Subscribers lose their toolbar line | `search-in-the-tree` |
| NR5 | Recent updates | none, the hint goes | better than before | `update-causes-without-timeline` |
| NR6 | Overview | a new item in "This page" | hidden when empty; no badge | `unregistered-elements` |
| NR7 | Watches after a reload | a pause nobody expects | the row and "N watched" show it; no message | `watches-survive-reload` |

### Not in this round

| Finding | Decision | Reason |
|---|---|---|
| Show graph in the Elements pane | dropped | see the table above |
| Show graph in the Sources pane, a keyboard shortcut for the graph | out | not wanted; the palette has an entry |
| UX suggestions that differ from the prototype | reported to the user | the prototype wins |
| Setting nested values with an agent tool | out | not asked |
| Smaller findings under the research report's table | built in round 94 | not in the authorization: the filter "Not in use" (4e66e2e8), narrow toolbars (369da02a), types for plugin authors (aca76f3d), the dirty-checked filter (3dc87779); one order for *Sources* and *Editor* was true already |
| `open-template-devtools.spec.ts:81` | same point as "CI flake" under round 92 | cause not known |
| Copy for AI | ruled out | until the user says otherwise |
| `CLAUDE.md` line on the docs | reported | the file holds the user's instructions, and its line stays true |

## Round 94

Planned on 2026-12-24 by the Project Owner with the Architect, the UX expert and the DevEx expert, on HEAD `cd223d70`.

Context:
- The user approved items 0 to 8 ("take all of them"), then added items 9 to 13 with references, and freed the graph from the round 93 prototype: the experts may change its look, no function may get lost.
- Round 93 is archived. Checked again: the main specs hold every delta (two are removals), `openspec validate --all --strict` passed 58 of 58 before the plan.
- Look mock of the graph: `git show a583cd62:docs/team/prototypes/reactivity-graph-look.html` (deleted when item 5 was built). Pictures before the round: `.playwright-mcp/r94-before-*.png` (282).

Bytes at HEAD (`dist/build`):

| File | Size | Bar |
|---|---|---|
| `hook.js` | 258,957 | 260,000 (1,043 left) |
| `hook-plugins.js` | 16,707 | 20,000 (3,293 left) |
| `prehook.js` | 3,714 | 4,096 (382 left) |

Hook sketches, measured for size only and not run: dirty-check list 152; startup steps `hydrating`, `hydrated`, `created` 61 (Aurelia 2) and 145 (Aurelia 1), constructor on Aurelia 2 320. Problems, Overview and Profiler need none. Round budget: item 0 200, item 6 400, item 10 900; the headroom item comes first.

### Checked against HEAD

| Item | State at HEAD | Hook bytes | Pick |
|---|---|---|---|
| 0 Round 93 leftovers | D1 and D2 fixed; the others are true; new: the palette fails from the second opening, yellow marks in Services | up to 200 | 94/0 `round-93-followups` |
| 3 Hook headroom | true. Creations is the only on-demand module that fits into `hook-plugins.js` (2,181) | -3,000 goal | 94/1 `hook-headroom-round-94` |
| 2 Search row | true: Escape behaves in four ways; Store log and i18n have no Find shortcut | 0 | 94/2 `search-row-one-behaviour` |
| Hole beside the funnel (user, picture 10A5824A) | fixed in cd223d70: it was the invisible Expand all with Track updates on. No test yet | 0 | 94/2, test |
| 4 Not in use | true: the number is in each row, no filter | 0 | 94/3 `small-ui-round-94` |
| 5 One order for Sources and Editor | already true in every template, Messaging included | 0 | 94/3, only a test and two places without Editor |
| 6 Narrow toolbars | true: Save and Load lie under the chips at 280 px | 0 | 94/3 |
| 1 Graph | true, and it gives a wrong answer: a two-way source is missing under "Goes to" | 0 | 94/4 `reactivity-graph-answers`, 94/5 `reactivity-graph-look` |
| 7 Dirty-check filter | possible on both versions | up to 400 | 94/6 `dirty-checked-filter` |
| 12 Problems | errors are kept without a recording; Aurelia warnings are not, on purpose | 0 | 94/7 `problems-tab` |
| 11 Overview | true: almost empty; also waits up to 2 s for versions | 0 | 94/8 `overview-page` |
| 13 Profiler by component | grouping exists; the whole recording, sorting and Total are missing | 0 | 94/9 `profiler-components-table` |
| 10 Startup of a component | true: constructor, `created`, `hydrating`, `hydrated` are not timed | up to 900 | 94/10 `component-startup` |
| 8 Plugin types | true: none | 0 | 94/11 `plugin-types` |
| 9 Record origins, measure | no numbers exist | 0 | 94/12 `record-origins-cost` |

### Where the experts disagreed

The full tables with reasons are in the design of each change.

| Question | Decision |
|---|---|
| Problems: always in the bar, or hidden until the first problem | hidden, then last in the bar (DevEx): empty means hidden, no tab moves |
| Overview: six tiles or four | four (DevEx): Services and Resources cost a read each for a number that leads to nothing |
| Search icon: 8 px everywhere, or in line with the first thing below | in line (DevEx), as the user asked |
| Expand all while there is text: hide or keep | keep (DevEx): nothing jumps |
| Framework in Messaging: sub-tab bar or search row | search row (DevEx): the same place in all three tabs |
| Graph: opening zoom, colours, page part names | UX: 100 %, four role colours, tag and target on their own lines |
| Profiler: Total | own time plus update time, and the title says so. It holds no children, so the UX concern does not apply |
| Profiler: a toggle or two buttons | two buttons (UX): the user asked for a switch by component or by instance |

### Noise pass (UX expert, 2026-12-24)

| # | Surface | Noise risk | Result |
|---|---|---|---|
| NR1 | Search rows | words of "Components only" | only where there is room |
| NR2 | Resources | one more chip | asked for by the user |
| NR3 | Graph | details column, `toView` words | shown on demand |
| NR4 | Problems | one more tab | hidden until there is a problem; no badge |
| NR5 | Overview | much more content | asked for by the user; nothing without a value is drawn |
| NR6 | Profiler | more columns | two of them stay in the column menu |
| NR7 | Lifecycle hooks | one button | inside a collapsed section |
| NR8 | Dirty checking | none | a search word |

### Not in this round

| Finding | Decision | Reason |
|---|---|---|
| Framework name lists out of `hook.js` (about 4,900 bytes) | ASK USER | they would still be sent to the page, only past the bar |
| Graph: frames per component, filter by kind, coloured arrows | rejected | both experts; the graph shows one component, and hiding a kind breaks the chain |
| Graph: "Elements" for a page part | out | needs new hook code |
| Aurelia warnings without a recording | rejected | Chrome would name our hook as the source of every warning of the page |
| Fixture with the real `@aurelia/ui-virtualization` | same point as under round 96 | new dependency, the user's decision |
| Record origins on by default | built, 95/8 `record-origins-on` | the user decides with the numbers |
| `open-template-devtools.spec.ts:81` | same point as "CI flake" under round 92 | cause not known |
| `CLAUDE.md` line about the docs | done 2026-12-24 (beaa6b29) | waits for the user's yes to the new wording; the line names the two guides as they are |
| Copy for AI | ruled out | until the user says otherwise |

## Round 95

Planned on 2026-12-24 by the Project Owner with the Architect, on HEAD `ade3a7dd`.

Context:
- The user asked for less noise in the sense of "Simple. Powerful. Unobtrusive.", without losing answers. Two experts argued 27 points, a judge ruled, the user decided the open ones. The rulings are in the roadmap, "Next: round 95", and are not reopened here.
- Round 94 is archived; its two defects are fixed (0cb30e49). `openspec validate --all --strict`: 72 of 72 with the plan.

Bytes at HEAD (`dist/build`): `hook.js` 253,587 of 260,000, `hook-plugins.js` 18,965 of 20,000, `prehook.js` 3,714 of 4,096.

Hook sketches, each built once with the real build and taken back:

| Sketch | `hook.js` | Difference |
|---|---|---|
| Unread template fields and repeat flags out (17) | 253,148 | -439 |
| No stack while the Store log is paused (5) | 253,590 | +3 |
| `reason` on cancel events (21) | 253,648 | +61 |
| Conditions of `if` and `switch` in the tree (22) | 253,908 | +321 |

Tree read with and without conditions, `TREE_BENCH=1` in Bun, three runs, one `if` per component: 1,000 components 5.3 to 5.7 ms before, 5.1 to 6.9 ms after; 5,000 components 39.4 to 44.2 ms before, 40.4 to 43.0 ms after. No difference beyond noise. Not measured: Chrome, and many `if` side by side in one view.

### Checked against HEAD

Read in code unless a measurement is named.

| Point | State at HEAD | Pick |
|---|---|---|
| Leftovers: chips, Problems when narrow, Startup, i18n menu, saved profile | true; the profile object is built in three places | 95/0 `round-94-followups` |
| Leftovers: graph warnings and words | true: a box is at most 264 px wide, a reason up to about 80 characters long | 95/1 `reactivity-graph-readable` |
| Leftover: high contrast | true: icons are a mask over a background, which forced colours replace | 95/2 `high-contrast` |
| 8, 9, 14, 19, 27 Overview | true | 95/3 `overview-quieter` |
| 2, 11, 12, 16, 17, 18, 24, 26 Inspector | true; the scope chain code reads the repeat flags on both versions | 95/4 `inspector-quieter` |
| 4, 6, 13, 20, 25 Memory and Profiler | true, two parts partly done: the menu exists below 840 px, "Fit" is already disabled at full view | 95/5 `recording-tabs-quieter` |
| 1, 7, 9, 10 and "Not in use" | true | 95/6 `quiet-bars` |
| Leftover: selection after a reload | neither suspected cause fits the failed run ("Selected app again…"); the remembered path could be older than the selection, fixed. Watch: a page whose first tree comes later than 5 s, and an Elements report later than 5 s after the restore, still lose the selection, as the spec allows | 95/7 `selection-after-slow-reload` |
| 5 Record origins | true; the default stands in two places | 95/8 `record-origins-on` |
| 17 Snapshot fields | true: only the three tags and two flags read them | 95/9 `template-snapshot-fields` |
| 21 Router | true: rc.2 sends "guardsResult is false", "… is true" or "… is <route>" | 95/10 `router-cancel-reason` |
| 22 Conditions | possible: the binding is in `controller.parent.bindings`, and that is the real parent, not the row above | 95/11 `tree-conditions` |
| Leftover: Overview screenshot | true | QA, with the other pictures |

### Where the code adds to a ruling

- **5:** with the setting on by default, "recorded before the setting was on" is often wrong, for example for an action that is not an object. The sentence becomes "Origin not recorded".
- **8:** the single store name moves into the tile's title, so it is not lost.
- **9:** the Profiler, and Memory without creation totals, have neither items nor Refresh, so they have no bar at all.
- **17:** a template with neither bindings nor controllers has no Template section any more; Definition holds its facts.
- **27:** two apps of the same major have no proven versions, as today, so they have no library list.
- The main spec "Memory toolbar" said Check for leaks is Aurelia 2 only. It is offered on both; corrected with item 5.

### Not in this round

| Finding | Decision | Reason |
|---|---|---|
| Points 3, 15, 23 | kept as they are | ruling |
| Conditions on Aurelia 1 | built 2026-12-25 (90035473) | ruling: Aurelia 2 first |
| Cancel reason in Timeline and Profiler | ASK USER | not in the ruling; the docs page is the user's unfinished edit |
| Agent tools | built in round 96 | user decision |
| Manual check of the agent tools through chrome-devtools-mcp | done, 96/0 `agent-real-client` | the same question |
| Fixture with the real `@aurelia/ui-virtualization` | same point as under round 96 | new dependency, the user's decision |
| `open-template-devtools.spec.ts:81` | same point as "CI flake" under round 92 | cause not known |
| `CLAUDE.md` line about the docs | done 2026-12-24 (beaa6b29) | waits for the user's yes to the new wording; the line names the two guides as they are |
| Copy for AI | ruled out | until the user says otherwise |

## Round 96

Planned on 2026-12-25 by the Project Owner with the Architect, on HEAD `81bf91e8`.

Context:
- The user asked for first-class agent support and agreed to all four recommendations (roadmap, "Next: round 96").
- Round 95 is archived; its two open points are fixed (fc021d5c, 2fb01df2). `openspec validate --all --strict`: 72 of 72 with the plan.
- Nothing was run with the real client yet. What is said about it was read in the published package 1.17.0.

Bytes at HEAD (real build): `hook.js` 253,669 of 260,000, `hook-plugins.js` 18,965 of 20,000, `prehook.js` 3,714 of 4,096.

Judgement, minified with esbuild on its own (the repo was not changed):

| Module | Bytes |
|---|---|
| Flow chains with their reason texts | 7,005 |
| Startup | 2,417 |
| Ranking and waits | 2,327 |
| Problems | 2,243 |
| Package versions (stays in the devtools page) | 1,489 |
| Leak texts | 1,421 |
| Compare | 910 |
| `observeTitle` alone | 808 |
| State diff | 560 |
| Cancel text | 265 |
| All together, shared parts once | 17,855 |
| Parts of `agent-tools.ts` that move | 3,764 |
| `hook.js` after the move, with the loader | -2,666 |

### Checked against HEAD

Read in code unless a measurement is named.

| Point | State at HEAD | Pick |
|---|---|---|
| Real client | `open_devtools` exists in 1.17.0 and is on by default; the client can also start Chrome and install an unpacked extension (`--categoryExtensions`); `execute` may answer late | 96/0 `agent-real-client` |
| Unknown cancel reason | true: every unknown text becomes "redirected by a guard" | 96/0 `round-95-followups` |
| Measure startup pressed again | true in code: `selectMeasured` asks only whether any measurement runs; not reproduced | 96/0 `round-95-followups` |
| "1 app" in the Overview bar | true; the main spec asked for it, against ruling 9 | 96/0 `round-95-followups` |
| Second ranking in `agent-tools.ts` | true: own time only, the Profiler ranks by own and update time | 96/1 `agent-judgement-module` |
| Build stamp of the hook | gap: it follows shared imports one level deep, the moved modules go deeper | 96/1 `agent-judgement-module` |
| Unregistered elements, mixed versions, waiting child | true, all three are missing; the hook has the first and last already, the versions need the devtools page | 96/2 `agent-issues-like-problems` |
| Reason and fix of a property | true, only in the panel | 96/3 `agent-why-not-updated` |
| Track updates without the outline | the hook call has it already; the stored setting would turn it off again when a surface opens | 96/3 `agent-why-not-updated` |
| Log changes | exists, but writes unmasked values to the Console and keeps no stack | 96/3 `agent-why-not-updated` |
| Messages; store changes | true: no messages; up to 50 states per answer | 96/4 `agent-messages-and-store` |
| Claim on a recording after a reload | true in code: it lives in the page, and an open Timeline tab records on | 96/5 `agent-slow-and-startup` |
| Leak check by an agent | needs `queryObjects` and `getEventListeners`, which only DevTools has | 96/6 `agent-leak-check` |
| Forms, i18n, template, scope, class position | the data exist; `hook-plugins.js` is loaded only by the panel | 96/7 `agent-rest-of-answers` |
| Actions | all exist as hook calls | 96/8 `agent-actions` |

### Where the code adds to the scope

- Our advice holds page text in two places today: the component name for an unregistered element, and the property name in `observeTitle`. The first is reworded for the panel too, the second gets "it" for agents.
- Elements the client keeps from a snapshot could look like leaks. The trial tests it before item 6 is built.
- The client sends usage statistics unless told not to. Tests turn them off, the docs say how.
- Finding a class by its text could tell a page something about scripts of another origin, so only scripts of its own origin are searched.

### Not in this round

| Finding | Decision | Reason |
|---|---|---|
| Slot content flat in the tree; second "cancelled" row after a failed route | known | no change asked |
| Conditions on Aurelia 1 | built 2026-12-25 (90035473) | ruling: Aurelia 2 first |
| Agents and apps in iframes | open | elements and ids of the top page only, as today |
| `CLAUDE.md`: `hook-agents.js` in the build output, docs line | open, one part | the user's file. The docs line is done (beaa6b29); `hook-agents.js` and `hook-plugins.js` are still missing |
| Fixture with the real `@aurelia/ui-virtualization` | open | new dependency, the user's decision |
| `open-template-devtools.spec.ts:81` | same point as "CI flake" under round 92 | cause not known |
| Copy for AI | ruled out | until the user says otherwise |

### Found by the ten jobs

Checked again on 2026-12-29 (102/14), in the code and by reading `template` from both real frameworks: a row that does not start with a bold state is still open.

Item 10, 2026-12-25. Seen with the built hook and the built fixtures in happy-dom. Sorted by what costs an agent most. The first six rows were added by the round 96 QA, from Chrome and the 20 model runs (`docs/team/agent-jobs-2026-12.md`).

| Finding | What the agent gets | Idea |
|---|---|---|
| **Fixed after QA.** Aurelia 2: the leak check misses a component that leaves through an `if` with `cache: false` | `kept`, "expected", and "No leaks found", while `growth` says that a listener was added. The Memory tab says the same. The `if` holds its last view until it makes the next one | Do not count the inactive view of an `if` with `cache: false` as held; and never say "No leaks found" while `growth` has lines |
| **Fixed after QA.** Aurelia 1: `definition` never has `file` and `line`, except for the root or a component somebody picked | Both are missing without a note. `getComponentType` in `src/hook/overlay.ts` answers null for every Aurelia 1 component whose id did not come through `v1Id` | Ask `c.behavior` instead of `v1Hosts.has(c)` |
| **Fixed after QA.** Aurelia 1: `scope` leaves out the bindables of a component | `names` of `counter` has `ea` and `note`, not `value` and `label`. The Scope chain of the inspector has the same gap: Aurelia 1 defines them on the prototype and the rows use `Object.keys` | Add the names of `behavior.properties` |
| **Fixed after QA.** An empty `aurelia_issues` does not lead on | Agents then read the tree and the states before the right area; `reactivity` was call 15 of 18 in job 1 | Name the area per symptom when the list is empty |
| **Fixed after QA.** Publishing a message costs twice as much once the message log is full | 500 clicks that publish: 4.1 to 8.1 ms on Aurelia 2, 3.7 to 7.8 ms on Aurelia 1, about 0.008 ms per message, whenever the panel is open. `message-log.ts` filters all entries on every message to find its kind | Keep a count per kind |
| **Done in 97/13.** The model runs do not show a gain | 10 of 10 right with and without our tools, 151 calls against 63, because each fault is a small script the model can read whole | Done in 97/13: the faults are in the large script of the fixture. Measured again on 2026-12-27: both sides still solve 10 of 10, so our tools do not make the answers better. They cost 43 % fewer tokens (201.7k against 354.1k) but more calls (150 against 81) and more time. One run each |
| Aurelia 2: the Profiler does not time the expression of an update | A method or getter in a template that takes 160 ms leaves the activity at 163 ms, but every component and binding at about 0.1 ms, so nothing is named. Only `updateTarget` is timed, and the binding evaluates its expression before that. The panel's Profiler has the same gap | Time the task of the binding, or say in the answer that the rest was spent evaluating |
| **Fixed after QA.** Aurelia 2: rows of the layer `navigation` carry the router's instruction objects | 8,452 characters for one click with a redirect, nearly all "[Max Depth]"; job 6 is the largest of the ten | Drop `payload.instructions` for an agent; `detail` has the path. About 30 bytes in `hook.js` |
| **Done in part.** A cancelled navigation has the router's raw reason | "guardsResult is [VPI(c:'orders')]" in `payload`, while the Router tab says "redirected by a guard"; the guard itself is only in the area `router` | Use the text of `cancel-text.ts` and name the guard. The text is built in 97/5 (88c32283), the name on Aurelia 1 in 101/7; on Aurelia 2 agents still read "a guard" |
| **Done in 101/7, in the Timeline row and not in `router`.** Aurelia 1: the area `router` does not name the guard of a route that is not open | `hooks` is null for `/invoices`, so an agent learns of the redirect and the component, and not of `canActivate`. Job 6 is not solved there | Remember the class of a view model whose guard ran, and list its hooks |
| `template` leaves out the bindings inside a `repeat` | The Remove button of a row is not in the answer, so a dead click needs a recording to learn its handler | Read the bindings of the first row's view |
| A listener that calls a method the class does not have | Aurelia 2 does nothing and reports nothing; only `aurelia_component_state` with the method's name as `path` tells | Say so beside the listener in `template` |
| `template` on Aurelia 2: `items.bind="product of products"` has the value "undefined" | Reads like an empty list, although the rows are there | Leave the value out for a `repeat` |
| `template` on Aurelia 1 leaves out the value of an `if` | One more call for the condition's value. The answer has the text of the condition since 90035473, still not its value | Read it from the controller |
| Aurelia 1: a guard that never settles is no problem in `aurelia_issues` | Only `aurelia_profiler` shows it, as waiting time of the component | An entry while the router navigates for longer than some seconds |
| A property that does not exist reads "undefined" once a binding has looked at it | A misspelled name looks like an empty value | Compare with the property list |

## Round 97

Planned on 2026-12-26 by the Project Owner with the Architect, on HEAD `cd44df97`.

Context:
- The user put the twelve points of the review by users of other frameworks (`framework-users-review-2026-12-26.md`, section 5), four more and room in the hook into this round, and decided the open questions (roadmap, "Next: round 97").
- Nothing to archive: round 96 is archived. Fourteen changes, `openspec validate --all --strict`: 74 of 74.
- Every point was checked in code. All of them are still true; nothing was dropped.

Bytes at HEAD (real build): `hook.js` 259,996 of 260,000, `hook-plugins.js` 19,778 of 20,000, `hook-agents.js` 29,655 of 30,000, `prehook.js` 3,714 of 4,096.

Measured in scratch builds with esbuild; the repo was not changed:

| Step | `hook.js` | `hook-plugins.js` |
|---|---|---|
| Shared helpers through `pluginKit()` | +117 | -4,085 |
| Agent's Timeline rows, `hideUpdate` out | -1,535 | about the same up |
| Agent's component tree out | -490 | same |
| `act` out | -408 | same |
| Agent's recording and property watch out (reserve) | -918 | same |
| `valueAt` out (reserve) | -552 | same |
| Point 7, writer of a change | +154 | 0 |
| True handler in the Profiler | +135 | 0 |
| Point 11, item text (Aurelia 2, with key and Hide values) | +642 | 0 |

Item 0 is built with the first three steps: `hook.js` 257,924 (2,076 left), `hook-plugins.js` 17,807 (2,193 left). `act`, the recording with the property watch and `valueAt` stay in `hook.js` as the reserve for later rounds. 97/12 used `act`: it runs in `hook-plugins.js` now, only the check of the setting stays, and that paid for Hide values deep in a repeated item.

### Checked against HEAD

| Point | State at HEAD | Pick |
|---|---|---|
| 0 Room in the hook | true. The kit alone frees `hook-plugins.js`; code that only agents call can then move there | 97/0 `hook-headroom-round-97` |
| 1 Wrong handler | true, `scriptText` in `src/shared/profile.ts`; `aurelia_profiler` gives the same wrong hint | 97/1 `profiler-right-handler`; the true name 97/11 `profiler-true-handler` |
| 2 Reason not in sight | true | 97/4 `inspector-answers-in-sight` |
| 3 Router History | true; the router's reason holds the redirect target, so no hook bytes | 97/5 `router-history-explains` |
| 4 False and old texts | true, all five; a signal for new validation errors is not found yet | 97/6 `no-false-or-old-texts` |
| 5 Timeline row names | true; the row has the handler already | 97/3 `timeline-row-names` |
| 6 Long frame | true | 97/2 `profiler-long-frame-row` |
| 7 Who wrote it | true. An agent's watch has it already. The page knows only the built file; whether the Console maps the link is checked first | 97/10 `watch-names-the-writer` |
| 8 Computed, `this.doubled` | true; the data are loaded already | 97/4 `inspector-answers-in-sight` |
| 9 Turn off, check marks | true; `aria-checked` is set, no style shows it | 97/4 `inspector-answers-in-sight` |
| 10 "Used by" | true | 97/9 `small-words-round-97` |
| 11 Router attributes; item text | true. The tree data have only the name, so an app's own `href` attribute is left out too | 97/8 `tree-router-attributes`, 97/12 `tree-item-text` |
| 12 Small points | true, all six | 97/9 `small-words-round-97` |
| 13, 14 Plugins tab and Overview line | true | 97/7 `plugins-tab-panels-only` |
| 15 Memory toolbar | true | 97/9 `small-words-round-97` |
| 16 Agent jobs | true: Aurelia 2 has one small script per fault, Aurelia 1 one of 11,253 bytes for all ten | 97/13 `agent-jobs-large-script` |

Taken along from "Found by the ten jobs": the router's raw reason on a cancelled navigation (97/5), and the model runs without a gain (97/13).

### Not in this round

| Finding | Decision | Reason |
|---|---|---|
| `next` of the leak check beside the one in the Memory tab (ponytail review of round 96) | open | not the same code; one version for both costs hook bytes |
| Job 6 on Aurelia 1: the guard of a closed route is not named | built, 101/7 | the event of the navigation names it |
| Old and new text of an interpolation in Updates; the event behind a store action without a recording | built, both: 98/3 with 99/17, and 99/22 (b0390228) | candidates of the review, not accepted yet; built later |
| A value that a template sets in a bundle with Aurelia inside names Aurelia's own function in the Console (97/10) | open | the page has no source map; the Timeline checks the original file and shows nothing |
| `aurelia_profiler` answers the longest long frame of an activity, `longFrame: { ms, script }`, in the words of the panel (97/11) | done in part in 102/12, the rest is the same point as under round 98 | hook-agents.js has 20 bytes left; `frameScriptText` in `src/shared/profile.ts` gives the words. What is left stands under round 98 |
| Item text on Aurelia 1 by key | not possible | its `repeat` has no key |

### Found by the QA of round 97

| Finding | State | Evidence |
|---|---|---|
| The first rows of a very large tree come later: with 5,000 components after 0.76 to 0.79 s instead of 0.59 to 0.61 s on Aurelia 2, and after 0.87 to 0.88 s instead of 0.55 to 0.58 s on Aurelia 1 | Fixed after QA: 551 to 569 ms on Aurelia 2, 501 to 543 ms on Aurelia 1. The rows and the left-out ids are walked without the observation | Three runs each against `cd44df97`; the comparison of builds names a0208d1c (97/8). `hiddenIds` and the new counts in `components-tab.ts` walk the whole tree through Aurelia's observation. Unwrapping the tree in `hiddenIds` alone brought it to 0.67 s and 0.77 to 0.84 s, so the counts need a look too. The tree read itself is not slower |
| The app menu still counts the router's link attributes ("7 attributes"), the status bar does not ("1 attribute") | Fixed after QA. | `tally` in `overview-tab.ts` counts all attributes; seen with two apps on the page |
| "Dispatched from" says "a template binding or other framework code" only when Aurelia is in files of its own, such as on a dev server | same point as "Dispatched from" under round 98 | in a bundle its frames have the address of the app's script |
| The recording dot of the Profiler stays when an agent stops its recording while another tab is shown, until the Profiler tab is opened | Done in 98/20 | `poll()` in `profiler-tab.ts` asks only while its tab is visible; the same with the build of `cd44df97` |
| A plugin that an app adds itself, such as Cart, is not in the Plugins line of the Overview | built, 100/8 (93ef061b) | the line lists only the plugins the hook knows. A plugin of the app with a panel stands there now |
| Computed rows had three hover icons in the middle of the row where property rows have the row menu (found by the user) | Fixed after QA. | every accessor is a property row now, with its menu, W, B and Alt+L |
| An item text that changes alone stays old in the tree until the next tree read (97/12) | same point as under round 98 | following it needs an observer on the page's texts, and hook.js is nearly full |
| Everything in section 6 of the review | ruled out | rejected there |

## Round 98

Planned on 2026-12-27 by the Project Owner with the Architect, on HEAD `c9ec6d83`.

Context:
- The user put the twelve points of the second review (`framework-users-review-2026-12-27.md`, section 5), the twelve groups of the UI audit (`ui-consistency-audit-2026-12-27.md`, section 2), the Hide values gap and two decisions into this round (roadmap, "Next: round 98").
- Nothing to archive: round 97 is archived. Twenty-two changes, `openspec validate --all --strict`: 82 of 82.
- Every point of the review was checked in code and is still true; nothing was dropped. The groups of the audit were checked by samples; its keyboard and word findings are driven by a test before they are changed.

Bytes at HEAD (real build): `hook.js` 259,976 of 260,000, `hook-plugins.js` 19,027 of 20,000, `hook-agents.js` 29,980 of 30,000, `prehook.js` 3,714 of 4,096.

Measured in scratch builds with esbuild; the repo was not changed:

| Step | `hook.js` | `hook-plugins.js` |
|---|---|---|
| Agent's recording and property watch out | -922 | +989, 16 over the bar |
| `namesSecret`, `previewHolds`, `elementLabel` through `pluginKit()` | +166 | -226 |
| Both | -756 | +763, 210 left |
| One style sheet for the two labels on the page | -430 | 0 |
| Merging code that stands twice | -250 to -350 (estimate) | 0 |
| `valueAt` out (reserve) | -532 | +625, does not fit beside the recording |
| Point 2, open dialogs, both versions | +550 | 0 |
| Hide values gap | +124 | 0 |
| Point 6, writer behind a binding | +209 | 0 |
| Point 11, handler and result | +350 | 0 |

So about 1,450 bytes become free and about 1,240 are needed. The other points need none in `hook.js`, apart from a few for the row `Errors` of the Validation section.

### Checked against HEAD

| Point | State at HEAD | Pick |
|---|---|---|
| Room in the hook | true, 24 bytes left | 98/0 `hook-headroom-round-98` |
| Review 1 Old values | true. Debug ids stay the same at a second read, and a read every second exists for open Maps and Sets | 98/5 `shown-values-follow-page` |
| Review 2 Open dialogs | true on both versions: the dialog is a root of its own outside the app's host | 98/1 `open-dialogs-in-tree` |
| Review 3 Slow method | true; `getMemberSource` opens a method already | 98/9 `profiler-way-to-code` |
| Review 4 Router History | true | 98/10 `router-history-first-sight` |
| Review 5 Dotted name | true; the sentence is built only when Reactivity has no rows | 98/6 `dotted-name-explains` |
| Review 6 Writer behind a binding | true, left out on purpose until now; Aurelia 2 only | 98/2 `log-writer-behind-binding` |
| Review 7 False all-clear | true, all three | 98/12 `honest-empty-texts`, Ranked 98/9 |
| Review 8 Enter in the Store | true, also double-click | 98/11 `store-reads-only` |
| Review 9 Dead ends in Store and Messaging | true | 98/11 `store-reads-only` |
| Review 10 Same buttons | true | rows 98/7 `value-row-buttons`, the rest 98/8 `row-and-detail-actions` |
| Review 11 Updates | true; Aurelia 2 writes an attribute with text around its value without passing a value | 98/3 `updates-method-and-result` |
| Review 12 Less to read past | true | sections 98/6, Profiler 98/9, i18n, Resources and plugin guide 98/12 |
| Hide values gap | true, only the item and the component itself are compared | 98/1 `open-dialogs-in-tree` |
| Dependency injection closed | open today | 98/6 `dotted-name-explains` |
| Right-click on value rows | no handler today; the menu exists | 98/7 `value-row-buttons` |
| Audit 1 Keyboard | seen in code: every tab has a handler of its own | 98/16 `one-list-keys` |
| Audit 2 Shortcuts | seen in code; Alt+C in the Router compares the character | 98/17 `one-shortcut-per-button` |
| Audit 3 Detail head | true | 98/14 `one-detail-head` |
| Audit 4 Buttons on rows | true | 98/7, 98/8 |
| Audit 5 Tables | taken from the measurement of the audit | 98/15 `one-list-look` |
| Audit 6 Switches and counts | taken from the audit | 98/18 `switches-and-counts` |
| Audit 7 Dead style rules | taken from the audit; the winner of each rule is looked up first | 98/13 `dead-style-rules` |
| Audit 8, 12 Sentences and words | true: "Couldn't" 11 times, "DevTools hook not available" in two files | 98/19 `one-sentence-per-state` |
| Audit 9 Notation | true | direction 98/3, the rest 98/4 `one-notation` |
| Audit 10 Recording | true | 98/20 `recording-looks-the-same` |
| Audit 11 Single spots | true; none was gone with 98/13 to 98/15 | 98/21 `single-spots-round-98` |

Taken along because it is the same code: the recording dot of the Profiler that stays when an agent stops elsewhere (98/20).

### Not in this round

| Finding | Decision | Reason |
|---|---|---|
| Name of the source in "Log changes", `from app.counter (two-way)`; the writer on Aurelia 1 | open | extra beyond point 6; Aurelia 1 has no frame of the writer |
| The cause of a store action or message without a Timeline recording | built, 99/22 (b0390228) | needs hook bytes; point 9 says how to see it. Events are followed while DevTools is open |
| An item text that changes alone stays old until the next tree read | open | needs an observer on the page's texts and hook bytes |
| `aurelia_profiler` answers what caused the longest long frame in the words of the panel (its script or handler), and what Ranked leaves out | open | the frame and its component are built in 102/12, the method has a row of its own under round 102; the panel has all since 98/9 |
| A slow handler of a parent component has no buttons in the Profiler, and opens the child's method when both have one of that name | open | 98/9: a recorded handler has no owner, which needs hook bytes. Timeline, Updates, Store and Messaging know it since round 99 |
| The Profiler tab has no dot for a profile that an agent starts while the panel is open; a profile that stops at its limit keeps its dot until another tab is opened | open | 98/20: the hook sends nothing at a start or at the limit, so both need hook bytes |
| An i18n recording that goes on in a frame the panel left has no dot until the i18n tab is opened | open | 98/20: the tab loads no page script before it is shown |
| A plugin that an app adds itself is not in the Plugins line of the Overview | built, 100/8 (93ef061b) | no point of this round touches that line. It names every plugin of the app that has a panel |
| "Dispatched from" says "a template binding" only when Aurelia is in files of its own | open | 98/11 found no sure sign in a bundle; there the frames are listed and nothing is claimed |
| Profiler, Updates and the Performance track write a dispatched action as `click → {'type':'increment'}`; the Timeline reads "click → dispatch increment" | built, 101/9 | 98/11 names only the rows of the Timeline; the texts come from the hook, and the Profiler compares them |
| The Validation section of the inspector says "Not validated yet." also after a run of a controller without rules; the tab says "No errors reported." | open | 98/12: reading the rules in hook.js costs about 200 bytes, and the words are never a false all-clear |
| A text of the app that is word for word the one of aurelia-i18n, or that aurelia-i18n overwrote, counts as a key of the library | open | 98/12: the page keeps no sign of who wrote it |
| Dialogs in a `settings.host` that is neither the body nor inside the app come with the next tree read, not at once | open | 98/1: the body is observed for its direct children only |
| Dialogs of a child dialog service (`DialogService.child`) are in neither the tree nor Plugins | open | 98/1: nothing in the app's container leads to that service |
| Unknown elements inside an Aurelia 1 dialog are not in Problems | open | 98/1 left that walk as it is; Aurelia 2 has them |
| `hook-leaks.spec.ts` "keeps no strong reference to a tracked controller" fails about every second run beside many other specs, never alone | fixed 2026-12-27 (1b66118e) | same at 1460562d; it waits for the garbage collector of bun. An old stack pointer held the one controller of the test; it tracks ten now and one may stay |
| No key opens a row of the property list: the arrow is not in the tab order and → does nothing | done 3f8ebaad, in round 99 (`list-keys-everywhere`) | 98/6 planned on → being there; it was not, before and after |
| Sections read once when opened (Reactivity values, Template, Scope chain) do not follow the page by the read of the shown values | open | 98/5 covers the values the review names |
| The forced colours of the Profiler's legend (`.wf-swatch-read`, `.wf-swatch-wait`) and of the band in the Waterfall (`.wf-band`) never take effect: normal rules of more weight, or later in the file, beat them | Done in 98/21 | 98/13 only deletes; these need a stronger or later rule. Fits 98/21 |
| Dead rules outside bars and buttons: `overflow` of the Store's and Resources' column headers, and rules a later one of the same file repeats (`.leak-check h2`, `.store-index`, `.component-name`, `.setting-group`) | open | still true in round 102 for `.store-index` and `.setting-group`, the others not compared again; 98/13 names bars and buttons; 98/15 and 98/19 touch the lists and the empty texts |
| The outline label on the page and the Performance track write durations with one decimal; section counts of the inspector and Validation and the "<n> more" lines with a small limit are not grouped | open | 98/4: no hook bytes planned; such counts rarely reach 1,000. In round 102 the filtered counts of the inspector and "and n more" of Validation are grouped, the durations on the page are not |
| Section 6 of the review and section 3 of the audit | ruled out | rejected or left out there |

### Found by the QA of round 98

| Finding | State | Evidence |
|---|---|---|
| The value editor opens again with the text typed the last time, and only leaving the field writes it to the app. Type 77 over the 0 of `counter.value`, press Esc, click the value again: the field shows 77, and Tab writes 77. Date fields do the same | fixed after the QA | Both versions. The old build (`066b070d`) does this after Esc too. New since 98/5: a value that the app sets back to what it was, or to null, brings the old text back as well, because the rows are kept now. Two tests of `editing-gaps-devtools` fail for it. `cache: false` on the `if` around the editor in `property-list.html` fixes all of it; tried and taken back. Both tests of `editing-gaps-devtools` pass, and a unit test fails without the fix |
| The recording dot of the Profiler can stay after a reload on a slow page, until another tab is shown | fixed after the QA | With `SLOW=4` in 6 of 6 runs of `recording-marks-devtools`, never at normal speed. When the new page reports its plugins first, `refreshOptionalTabs` clears `optionalTabsStale` and `readRecordingEnd` is not called. `refreshOptionalTabs` asks now, where the mark is cleared. `recording-marks-devtools` with `SLOW=4` passes twice on both versions |
| A page that adds or removes children of its body often makes the hook read all component ids up to ten times a second | fixed after the QA | 98/1: 5,000 components and a toast every 100 ms cost 15 % of the page's time on Aurelia 2 (0 % before) and 23 % on Aurelia 1 (12 % before). The components are read only when other dialogs are open. Same measurement: 0.4 % on Aurelia 2 and 14 % on Aurelia 1, with a CPU profile running. The rest on Aurelia 1 is older: its app host is the body itself |
| `NOTE_VALUE_READ` in `sidebar-debug-host.ts` reads `location` when the module loads, so nothing can import the module outside a page | fixed after the QA | the whole Playwright suite could not load; a test helper sets `location` now. It is a function now, and the test helper is gone |
| Small differences that are left: the mode words (`twoWay`, `get`) stand 1.3 px above their row; list text starts at 10 px in five tabs and at 8 px in Profiler, Memory and i18n; the toolbar of Problems has gaps of 4 px, the others 2 px; the name is in the code font in the inspector and in the normal font in the other heads; the record button is called "Start recording" in the Timeline and "Record" in the Profiler for screen readers; in high contrast the lists of Timeline and Plugins have a white left edge | built, 99/12 (eb463ce4) and 99/13 (26272799) | measured in all tabs on both fixtures; the audit's other values are the same everywhere |
| Two tests clicked before the panel had drawn the control | fixed in the QA | `csp-devtools`, `inspector-devtools` with `SLOW=4` |
| Nine requirements stood in two or three open changes with different words | fixed in the QA | the newest text is in all of them now, so the order of archiving does not matter |

Cost of the read every second in Chrome, both versions: 40 properties 0.6 ms, an open object with 200 keys 0.8 ms, an open array of 100,000 rows 0.5 ms, an open object with 20,000 keys 35 to 41 ms every 4 to 6 seconds. That is at most 1.1 % of the page's time.

## Round 99

Planned on 2026-12-28 by the Project Owner with the Architect, on HEAD `6a50a4c4`.

Context:
- The scope comes from the user in nine groups (roadmap, "Next: round 99"): the five faults and the other groups of the second audit (`ui-consistency-audit-2026-12-27b.md`), the twelve points of the third review (`framework-users-review-2026-12-27b.md`, section 5), Find in the reactivity graph, watches for services and for fields that are not observed.
- Nothing to archive: round 98 is archived. Twenty-four changes, `openspec validate --all --strict`: 84 of 84.
- The points were checked by reading the code. Nothing was dropped. Points the audit marks as "reported", and measured looks, are checked again by the first task of their item.

Bytes at HEAD (real build, equal to a scratch build): `hook.js` 258,936 of 260,000, `hook-plugins.js` 19,918 of 20,000, `hook-agents.js` 29,941 of 30,000, `prehook.js` 3,714 of 4,096.

Measured in scratch builds; the code was only built, never run or type-checked, and the repo was not changed. Real code will cost more:

| Step | `hook.js` | Total |
|---|---|---|
| Watches for services, the plain way | +816 | 259,752 |
| and the observer on a click | +398 | 260,150, **over the bar** |
| One shared own write for all edits | +72 | 259,008 |
| and watches kept by the object, services included | -197 | 258,811 |
| and the observer on a click | +352 | 259,163 |
| and review points 9 and 10 | +127 | 259,290 |
| and review point 12 | +17 | 259,307 |
| Review point 11, measured alone on HEAD | +77 | about 259,390 |

Left from 99/1: when several updates of a component were joined and one of its own rows has `ownUpdates`, updates in the gap of Aurelia 1 between bind and attached, or an own row inside the update, can still count twice in Ranked, up to the idle time of the activity. The recording does not hold enough to decide it.

Found while building 99/1, not built: the hook counts an update that runs inside another update of the same component twice (`profiler.update` in `src/hook/profiler.ts`), for example the bindings of plain repeat rows inside the write of the repeat. Updates and the update row of the Waterfall are then too long. Ranked never goes over the activity, but such a component can still rank too high. The fix needs bytes in `hook.js`, which groups 1 to 7 do not have.

So group 8 fits only after the watcher is restructured, which is the first task of 99/20. About 600 bytes stay as a reserve for groups 8 and 9.

Checked against HEAD:

| Point | State at HEAD | Pick |
|---|---|---|
| Review 1 Ranked | true: `rankComponents` adds the whole time of an update row | 99/1 `ranked-own-time`, built |
| Review 2 Line numbers | true: `siteLabel` prints the line of the generated file | 99/2 `line-of-your-file`, built |
| Review 3 Slow component to its code | true | 99/3 `slow-component-to-code`, built |
| Review 4 Activity after Stop | true; the end of an unfinished row equals the time of Stop, so no hook byte was needed | 99/4 `activity-that-froze`, built |
| Audit 1 and 2 Waterfall, two selected rows | true, Router History too | 99/5 `marked-rows-readable`, built |
| Audit 3 Enter, Esc, arrows | true | 99/6 `list-keys-everywhere`, built |
| Audit 4 and 5 Stray keys | the missing lines are there; the effect is not tried | 99/7 `stray-keys`, built |
| Audit 8 Same control | samples true | 99/8 `memory-and-off-buttons`, built; 99/9 `missing-shortcuts`, built |
| Audit 6 Names | true | 99/10 `one-name`, built; "Root container (app 2)" in Services stays |
| Audit 7 Words | true, "Origin res" too: the row and the detail of a resource shown from Resources | 99/11 `true-words`, built |
| Audit 9 Looks, and the small differences of the QA of round 98 | the small words and the 24 px rows true by their style rules, the numbers come from the QA | 99/12 `small-words-on-the-line`, built; 99/13 `alignment-and-air`, built |
| Review 5 Router | true; the route tree leaves out hook classes of a closed component, instance hooks and child routes, so the panel reads the component's class before it names a guard; Aurelia 1 is never named | 99/14 `router-says-redirect`, built; agents still read "by a guard" |
| Review 6 Timeline to the handler | true; the row names the component whose template holds the binding, and events in projected `au-slot` content name none | 99/15 `timeline-click-to-handler`, built; projected content has no buttons |
| Review 7 Tree and search, decision on Ctrl+K | true | 99/16 `quieter-tree-and-search`, built; the only match in a frame that the other tabs do not read waits for Enter |
| Review 8 Small things, decision on the old value | true; the hook sends the old value already | 99/17 `old-value-and-small-things`, built; Cursor and Windsurf are not tried in the editors |
| Find in the reactivity graph | not there; needs a fixture | 99/18 `order-form-fixture`, built: `/order` in both test apps, 88 boxes on Aurelia 2 and 84 on Aurelia 1; 99/19 `find-in-reactivity-graph`, built |
| Watches for services | not there; two faults of today on the way (two listeners for one value, a nested edit pauses in our own code) | 99/20 `watch-service-values`, built: `hook.js` 258,982, 47 bytes more than before; an edit on Aurelia 1 paused too, fixed with it |
| Watches for fields that are not observed | not there; our own listeners also hid the "not observed" mark, fixed with it | 99/21 `watch-unobserved-fields`, built: `hook.js` 259,527, 545 bytes more than before |
| Review 9 and 10 The cause by name | true | 99/22 `cause-by-name`, built: `hook.js` 259,777, 250 bytes more than before; one event costs 0.6 µs instead of 0.2 µs while DevTools is open, so it is followed always |
| Review 11 Last writer on the row | true | 99/23 `row-names-last-writer`, built: `hook.js` 259,865, 88 bytes more than before |
| Review 12 Shift+click in the picker | true, but the pull that replaces the push only runs for a hook from before the push, which knows no Shift | 99/24 `shift-click-opens-editor`, built: `hook.js` 259,882, 17 bytes more than before; a pick in an iframe now selects the component of that frame in the panel |

### Not in this round

| Finding | Decision | Reason |
|---|---|---|
| Names of unnamed subscribers in Messaging hold the line of the generated file | built in 99/2 | the hook sends the place beside the name, so the panel can write the line; no hook byte |
| The first frame of Dispatched from and Published from is the first one that is not Aurelia by its URL; in a bundle Aurelia's frames fold above yours | closed by 100/6 | the frames above yours fold, also one alone; the place of a warning shows only once it is known. The order of the frames stays, so nothing jumps |
| The performance track writes "(gone) → x" when the page dropped the old object; the panel leaves the old value out | built, 101/8 | needs bytes in hook.js |
| A component whose only `& validate` binding stands in an `if` or `repeat` and whose view-model holds no controller has no Validation section | open | the template read lists the component's own bindings only; found while building 99/17 |
| Agents get "Most time in" and "Slowest step" as lines | done in 102/12, without the slowest step | `longFrame.mostTimeIn` in the answer of `stop`; the step is a row of its own under round 102 |
| Agents get "still waiting at Stop" on a slowest row that had not finished | open | hook-agents.js has 6 bytes left; the time of the activity is right there since 99/4 |
| Agents still read "layer" in the notes of `aurelia_timeline` and `aurelia_issues` | ruled out | it is the name of the parameter they pass |
| Agents get the place in the generated file | open | the page has no source map; 99/2 writes it down |
| Pointing at a Timeline row from before a reload can highlight another component of the new page | built, 101/11 | seen while building 99/5; the page counts component ids from 1 again. Select in Components and Restore old value no longer use such an id |
| "Caused by" in Store, Messaging or Profiler, on a record from before only the iframe reloaded, can select the row of the new page | built, 101/11 | seen at the checkpoint of group 2; the Timeline notices such a reload, the other tabs are not told |
| On Aurelia 1 the first event of a binding that a new row brought reads the bindings of the whole app once, now also while nothing records | open, measured | built with 99/22; Track updates and the Timeline did the same; the soak run of the QA measures it: 4.5 ms with 1,000 components and 14.5 ms with 5,000, once, see below "Found by the QA of round 99" |
| Links to a component in Timeline, Profiler, Services, Resources, Router, Validation and Plugins pass the plain id, so with an iframe selected they can select a component of the top page | done 813d8c93: a plain id is one of the selected frame | seen in the review of 99/22; Store, Messaging, the inspector and the reactivity graph add the frame since then |
| Store and Messaging still offer "Record the Timeline and repeat to see the event." when no cause is known, but since 99/22 the same events are followed without a recording, so recording finds nothing more | done, removed on 2026-12-28 by the decision of the user | read in the code at the checkpoint of group 9; the spec "Dispatched by framework code" keeps the sentence on purpose for an action without an event. Default: remove it with its link in both tabs |
| Unit tests of one process can fail in `profiler-tab` or `problems-tab` because timers stop working, depending on which spec files ran before | done 2026-12-28: `bun run test` isolates the files; `nav-action.spec.ts` left fixtures running and `problems-tab.spec.ts` waited too short | seen at the checkpoint of group 9 when the suite ran in two halves; `bun test` in one piece and `bun test --isolate` pass |
| A new activity for each click or navigation while an old one waits | open | "not now" in review point 4; needs hook bytes |
| Services writes "Root container (app 2)" while the switcher has the name of the app | open | not in the audit; seen while planning 99/10 |
| Agents name a service in `watch`, like `service#root:0#SessionStore.user` | open | `hook-agents.js` has 28 bytes left; an agent watches it through a component that holds the service, `aui-3.session.user` |
| A watch on a service in a root container goes on when the app is stopped but the page stays | open | seen while building 99/20; it ends when DevTools closes |
| A watch of a field that is not observed does not come back after a reload | open, asked | the hook never creates an observer by itself; ASK USER 4 of round 99 |
| The leak check leads to the hook that added the listener; Reactivity names the method the template calls; Aurelia 1 hides `type: undefined` in the Store; an open list follows the page faster than once a second | open | wishes of the two experts of the third review, checked by nobody |
| Section 6 of the third review, section 5 of the second audit | ruled out | rejected or left out there |

### Found by the QA of round 99

| Finding | State | Note |
|---|---|---|
| In a graph with up to 20 boxes the first Ctrl+F shows the search row, but the focus stays on the box; typing goes nowhere until a second Ctrl+F. Both versions | done e30fb6f3 | `src/sidebar/components/search-row.ts` focuses in `queueTask`, before the row is shown. `tasksSettled().then(focus)` passed 50 browser and 78 unit tests as a trial. `reactivity-graph-devtools` "Ctrl+F opens the search of a small graph" fails on purpose until then |
| A watched row that names its last writer loses its own name in a pane of 230 px with a scrollbar, and the pane scrolls sideways by 3 px. At 260 px 23 of 33 px of `value` are left, from 280 px on all of it | done 528cf0bb | `property-list.css`: the value and the badge keep 6 characters each, the name keeps nothing; the value keeps its room also when it is one digit |
| A failed lookup of a source map is kept until the page reloads, so a short network error leaves the rows of that file without a line | open, no fix planned: the failure is also kept in `source-locator.ts`, and a new try would ask for a missing map again and again | read in `src/sidebar/source-sites.ts` (`lookUp`), not reproduced |
| Store and Messaging write "Origin not recorded" right above "click → counter.increment()" when an action or message has no stack | done c24743a2 | seen in the docs pictures; the heading means the place in code |
| A watch is lost when the page reloads before the devtools page has read where the row stands | open, no fix planned | only seen with a CPU slowed four times; the specs wait now |
| The value of a watched row that is frozen still offers "Edit value" and "Delete" | built, 100/15 | the hook says `frozen`; a sealed value stays editable |
| Left of the audit: rows of the Columns menu are 26 px, other menus 24.2 px; the address bar of the Router has 8 px at its sides, other bars 4 px; in Components, Router and Store the scrollbar also stands beside the search row | built, 100/15 | measured again on both versions |
| Not in the CHANGELOG: own time in Ranked, "Most time in", the lines of source files, the activity that is selected after Stop, the line of the last navigation in Router, the records and services in Ctrl+K, the grey template controllers | done f2587c5f, without the grey template controllers | the user guide describes them |
| Component links of Timeline, Profiler, Services, Resources, Router and Validation selected the component of the top page while an iframe was selected | done 813d8c93 | ponytail review, point 5 |
| Store and Messaging offer "Record the Timeline and repeat to see the event.", although events are followed without a recording now | done, removed on 2026-12-28 by the decision of the user | |
| `property-watch-devtools` "with Watch and Break both on" failed once, because the second menu click did not switch Pause on; then 4 of 4 passed | open, seen once | not caused by the fixes after the QA as far as known |

First click in a new view on Aurelia 1 with DevTools open (the open point of 99/22): 0.8 ms with 20 components, 4.5 ms with 1,000 and 14.5 ms with 5,000, then 0.1 to 0.2 ms as without DevTools.

## Round 100

Planned on 2026-12-28 by the Project Owner with the Architect, on HEAD `e83aa8d2`.

Context:
- The scope is the plan in the roadmap, "Next: round 100": the twelve points of the fourth review (`framework-users-review-2026-12-28.md`, section 5), the decisions of the user on it and the leftovers of round 99. Order, names and groups are kept.
- Nothing to archive: round 99 is archived. Seventeen changes, one for each item; `openspec validate --all --strict`: 77 of 77.
- The points were checked by reading the code. All are still open at HEAD, nothing was dropped or deferred. Nothing was tried in a browser.

Bytes at HEAD (`dist` and a scratch build are equal for the first two): `hook.js` 259,882 of 260,000, `hook-plugins.js` 19,866 of 20,000, `hook-agents.js` 29,972 of 30,000, `prehook.js` 3,714 of 4,096.

Measured in scratch builds; the code was only built, never run or type-checked, and the repo was not changed. Real code can cost more:

| Step | File | Bytes | Then |
|---|---|---|---|
| 100/13, a read of its own in the plugin file | `hook-plugins.js` | +256 to +293 | **over the bar** |
| 100/13, the read of `updates.ts` handed over | `hook.js` | +93 | 259,975 |
| the same, Aurelia 2 only | `hook-plugins.js` | +62 | 19,928 |
| the same with Aurelia 1, one wrapper too many | `hook-plugins.js` | +145 | 20,011, 11 over; without the wrapper it should fit |
| 100/13, agents get no value | `hook-agents.js` | +15 | 29,987 |
| 100/15, the frozen value | `hook.js` | +8 | 259,983 with 100/13 |
| 100/16, one helper for the closed shadow host | `hook.js` | -107 | measured alone on HEAD: 259,775 |
| 100/17, the component of an error | `hook.js` | +81 | measured alone on HEAD: 259,963 |
| 100/17, the first old value, on top of it | `hook.js` | +29 | 259,992 |
| 100/17, the child on Aurelia 1 | `hook.js` | not measured | |

So 100/17 fits only after 100/16. Between 100/15 and 100/16 about 17 bytes are left.

Checked against HEAD:

| Point | State at HEAD | Pick |
|---|---|---|
| Review 1 Failed Editor click | true: `EditorOpener.run()` only announces; Router and inspector have a line of their own; the status bar is not there in every tab | 100/1 `editor-failure-shown` |
| Review 2 Not observed | true: the list exists and is used only when nothing is observed; with a closed section the panel does not know yet which fields only the view writes | 100/2 `not-observed-everywhere`; reads the data flow once per selection when a row is marked, if that is fast enough |
| Review 6 Problems | true | 100/3 `problems-left-out` |
| Review 3 Profiler | true | 100/4 `profiler-names-method`; agents do not get the method |
| Review 4 One name for one click | true; the cause of a Timeline row has no handler, so the words come from the row it points to | 100/5 `one-name-one-click` |
| Review 5 First line | true | 100/6 `first-line-yours`, built: no hook byte |
| Review 7 Room | true: the split of Messaging has no ratio of its own | 100/7 `room-for-the-value` |
| Review 8 Two facts | true | 100/8 `own-plugins-page-before` |
| Review 11 Log to console | true; an entry of a closed menu has no key, so Messaging needs the listener that Services has | 100/9 `log-in-one-place` |
| Review 10 Store file, Alt+Enter | true | 100/10 `store-file-and-jump`, built: no hook byte. Replaces 98/11, where the button was the only way to jump: Alt+Enter in the log jumps too |
| Store actions in the Timeline | the panel gets time and cause already; the list of layers, the exclude rules and the file format know only rows of the hook, and the first two are bundled in `hook.js` | 100/11 `store-rows-in-timeline`, built: no hook byte, a layer of the panel only. Replaces the earlier refusals of store rows in the Timeline |
| Navigate at once | true | 100/12 `route-navigate`, built: no hook byte |
| Value in Validation | not there; fits only with bytes of `hook.js` | 100/13 `validation-value`, built: `hook.js` +97, `hook-plugins.js` +101, `hook-agents.js` +15; agents get no value |
| Review 9 Vite | true; with a `base` the address stands below it; the extension may ask localhost already | 100/14 `vite-editor`, built: no hook byte, no new permission; only `http://localhost` and `http://127.0.0.1` |
| Leftovers | true; the panel cannot tell a frozen value from a sealed one, so the hook has to say it (8 bytes) | 100/15 `leftovers-99`, built: `hook.js` +8, 5 left |
| Room | true | 100/16 `hook-room`, built: `hook.js` -220, 225 left; one helper for `JSON.parse` would have cost 7 bytes. `guarded` for `resources.ts`, `message-log.ts` and `timeline.ts` gave 42, 51 and 66 more in 100/17 |
| Review 12 Three answers | true | 100/17 `answers-from-the-hook`, built, all three: `hook.js` 259,775 to 259,990, 10 left. The answers cost 114, 428 and 26 bytes, far more than planned (81 and 29), because an old value is shown only where it is sure; `guarded` for 15 more reads gave 353 back |

The flaky `messaging-panel.spec.ts:68`: no fault of the panel. The log of the run shows that the test had found the button Framework of Messages just before that view was hidden, and Playwright kept waiting for it. The test now waits for the shown view (100/15, tasks.md).

### Not in this round

| Finding | Decision | Reason |
|---|---|---|
| Agents get the method behind "Most time in", store actions in `aurelia_timeline`, and the value of a validation error | done in part in 102/12: the component behind "Most time in" and the value of an error; the method and the store actions stay open, with their row under round 102 | the actions need hook bytes. They read actions with the store tool |
| The Value of a validation error is empty for an `@observable` property on Aurelia 1, and on Aurelia 2 when `@observable` stands on the class | built, 101/13 | read from what Aurelia stores; on a field of Aurelia 2 such an error even broke the whole tab |
| The Vite dev server as editor on another address (`https`, an address in the network, `*.localhost`) | open | the manifest allows only `http://localhost` and `http://127.0.0.1`; without a permission the answer cannot be read. JetBrains IDEs stay the default there |
| An app served below a path like `/aurelia-app/src/` counts as framework code in stacks | open | the path looks like the one of an Aurelia package outside `node_modules`; telling them apart needs a list of package names in `hook.js`. The webpack form `webpack://aurelia-app/src/` is app code |
| An item of a frozen array still offers "Edit value" and "Delete", and a frozen object "Add property"; the page refuses all three with a message | built, 101/16 | the hook marks frozen and sealed values; it also refused every edit in a sealed object and in a frozen Map, which works now |
| The first update of a binding that switches one class, style or attribute (`active.class`, `x.attr`) shows no old value | open | the target property of such a binding can be the name of another property of the element, such as `hidden`; found while building 100/17 |
| A rejection of an async event handler names its component | built, 101/10 | it does not pass the wrapper; 100/17 covers what is thrown at once |
| One failing click makes two red rows in the Timeline; "Properties 1 watched (1)" has two numbers; the details of Ranked repeat numbers of the row; columns with only dashes in Ranked | open | ideas of the experts of the fourth review, checked by nobody |
| Section 6 of the fourth review and every "Not taken" of section 5 | ruled out | rejected there; the decisions of the user in the roadmap win |

### Found by the QA of round 100

| Finding | State | Note |
|---|---|---|
| A store row in the Timeline cannot get the focus. "Show in Timeline" of a Store action selects the row without focus, and with the arrow keys the selection moves but the focus stays behind. Both versions | fixed 2026-12-29 | `focusRow` in `src/panel/tabs/timeline-tab.ts` put the id into `querySelector`, and ids of store rows contain colons, so it threw. It uses `getElementById` now |
| Editor after a reload: on a Vite dev server Editor can say "Could not find this code in the page's scripts" for a component, and says it on every click until the next reload | built, 101/14; ten runs in the Linux container passed | the scripts are read once more before that sentence. The code is the same in rc.4. Seen only in a Linux container with two browsers, in about 4 of 10 runs; never on Windows. DevTools lists `user-card.ts` as a script for a moment and gives the text of the source, not of the served file; `SourceLocator.text` keeps it. The look for the template of a selected component reads it, no click is needed. `dev-server-editor-devtools` reloads only once now |
| "Log to console" and Alt+L of a message can answer "Could not log the payload" soon after the message came | fixed 2026-12-29 | also in rc.4. The hook holds payloads weakly and the browser may have freed it; the shown copy is logged then, as for a property row |
| In a panel 299 px wide and low the detail of Messaging is 26 px high and cannot be made higher | built, 101/15 | also in rc.4. The least width of the list, 220 px, counts as its height when the panes are stacked |
| The default of the editor and the way to ask Vite stand twice: `src/devtools/link-handler.ts` and `src/sidebar/editor-opener.ts` with `editor-open.ts` | built, 101/14 | `editorInUse`, `missingSetting` and `sendToVite` in `src/shared/editor-link.ts` |
| An Editor click while the app starts can still use the old default, because `EditorOpener.readDefault` does not wait for a newer read | fixed 2026-12-29 | read in the code and shown by a unit test, never seen in a browser |
| "Show in Timeline" in the Store still has the title "Show the event nearest to this action" | fixed 2026-12-29 | "Show this action in the Timeline, or the event nearest to it" |
| A cleared number field (`valueAsNumber`) as the first update reads "NaN → NaN" | built, 101/8 | seen in the first update after Track updates |
| On Aurelia 1 an agent does not learn which guard stopped a navigation | built, 101/7 | `guard` in the event, when only one can have done it; agent job 6 is solved |

### Aurelia 1 layouts, dialogs and the event aggregator, 2026-12-29

Three notes from a real Aurelia 1 app. The faults are fixed; these points stay.

| Finding | State | Note |
|---|---|---|
| Components in the default content of an Aurelia 1 `<slot>` are missing from the tree | built, 101/5 | below the component with the slot; a slot that hands its content on to another component never shows its own default, so that is left out |
| Reactivity, the Template section and "Its bindings" leave out the texts, attributes and events bound in the default content of an Aurelia 1 `<slot>` | built, 102/8 | found in 101/5; these read the bindings of the component's own view and of `if` and `repeat` only. Cost not measured |
| The leak check probably reports what an open Aurelia 2 dialog keeps in a cached `if` | built, 101/12 | reproduced in a unit test; +24 bytes in `hook.js` |
| With `view-cache` on a layout the page shown before can be a second row | built, 101/6 | Aurelia keeps its view among the children of the layout; only the page that is shown is listed |
| Content that a cached Aurelia 1 layout keeps from an earlier page | open | found in 101/6: Aurelia leaves the old nodes in the slot, visible but unbound. Picking one gives the page that is shown, and the outline of that page covers them too. Cost not measured |
| The leak check probably reports a layout with `view-cache`, and its page, while they wait in Aurelia's view cache | built, 102/4 | read in the code only, in 101/6: the check does not read the cache of the view factory |
| The leak check probably reports the default content of an Aurelia 1 `<slot>` that hands its content on, in a cached `if` that is hidden | built, 102/4 | read in the code only, at the checkpoint of group 2: Aurelia makes that content but never shows it, and the walk of the check leaves it out as the tree does |
| The outline of a layout page that has no elements, or matches no slot of the layout | open | there is nothing to outline |
| The outline of a component whose nodes stand in the slot of another component | open | it has no box when its own ends left the page; picking it works |
| Right after a Profiler recording stops, the leak check can report components that nothing holds | built, 101/12; rarely left | measured in the Linux container: a false report in 29 of 30 checks before, in 1 of 30 with one more collection, so the step stays. The Profiler holds no component after *Stop* (read in the code, 101/12). Seen on Linux, 2 of 5 runs; a heap snapshot finds no holder and *Start again* reports none. The guide already says to confirm once |
| *Sources* of an Aurelia 2 getter with `@computed` that nothing has observed yet finds nothing | built, 102/5 | found in 101/13: `memberSource` in `reactivity.ts` called `getObserver()` without the object, which throws. Reproduced with the real decorator: with `deps` it threw for an observed getter too; the wrapper of Aurelia was never opened |
| After a reload of a page on a Vite dev server, a place in a stack and the *Template* of a selected component can still come from the text that DevTools gives for a moment | open | read in the code only, 101/14. They do not read the scripts again, because a tab asks for many of them; a click on *Editor* of a class that is not found repairs both for later questions |
| One large message makes an equally large answer of `aurelia_timeline` rows; `aurelia_read` `messages` cuts at 20,000 characters | built, 101/2 | the payloads of one answer share 20,000 characters |
| Messaging *Copy as JSON* of a payload over 1 MB hides texts under a matching key, but not objects | built, 101/3 | the page hides before the cut, for a message and for a property |
| The text behind a repeated component is the same in every row when a label comes first ("Type:") | built, 101/4 | left out when all items of a repeat have the same; one item keeps it |

## Round 101

Planned on 2026-12-29 by the Project Owner with the Architect, on HEAD `5ac5f4ba`.

Context:
- The user asked for a round from the open rows of this file. The scope is the plan in the roadmap, "Next: round 101": sixteen items in five groups. Order, names and groups are kept, nothing was dropped or deferred.
- Nothing to archive: round 100 is archived. Sixteen changes, one for each item; `openspec validate --all --strict`: 76 of 76.
- The points were checked by reading the code and the sources of Aurelia. Only one was run: the way to the promise of an Aurelia 2 handler (101/10), with `astEvaluate` of the fixture. Every item reproduces its fault in a test first.

Bytes at HEAD (`dist` and a scratch build are equal): `hook.js` 259,924 of 260,000, `hook-plugins.js` 19,995 of 20,000, `hook-agents.js` 29,987 of 30,000, `prehook.js` 3,714 of 4,096.

Measured in scratch builds, each alone on HEAD unless it says otherwise. The prototypes were only built, never run or type-checked, and the repo was not changed. Real code can cost more:

| Step | File | Bytes |
|---|---|---|
| 101/1, short names for 13 native calls and `guarded` for four reads | `hook.js` | -1,619, then 258,305 |
| the same | `hook-plugins.js` | -198, then 19,797 |
| the same | `hook-agents.js` | -16, then 29,971 |
| 101/2, the cut | `hook-plugins.js` | +204 |
| 101/2, the mask handed over | `hook.js` | +14 |
| 101/3, message and property | `hook.js` | +34 |
| 101/4 | `hook.js` | +108 |
| 101/5 | `hook.js` | +69 |
| 101/6 | `hook.js` | +37 |
| 101/7, `authorize` and `canActivate` | `hook.js` | +800 |
| 101/7 without knowing whether `authorize` passed, not taken: no app with such a step would get a name | `hook.js` | +523 |
| 101/8, `NaN` and "(gone)" | `hook.js` | +43 |
| 101/9 | `hook.js` | +213 |
| 101/10, both versions | `hook.js` | +408 |
| 101/12, the dialogs | `hook.js` | +29 |
| 101/13 | `hook.js` | +186 |
| 101/16 | `hook.js` | +74 |
| 101/11, 101/14, 101/15 | none | 0, panel only |
| all prototypes together | `hook.js` | 260,281, **281 over the bar** |
| the same | `hook-plugins.js` | 19,982 |

So 101/1 has to win at least 300 bytes more than its prototype for all of them: its goal is 2,000, and its design names the places (six more names gave 55, each read with a `catch` of its own 5 to 15). If it does not, the items build in their order and measure first; what does not fit comes back here with its cost. 101/10 can be built for Aurelia 1 alone, 101/16 for the "Add" part alone.

Checked against HEAD:

| Point | State at HEAD | Pick |
|---|---|---|
| Room | the minifier keeps `Object.keys` and the like, 44 times in `hook.js` | 101/1 `hook-room-101`, built: `hook.js` 257,617 (-2,307, 2,383 left), `hook-plugins.js` 19,791 (-204, 209 left), `hook-agents.js` 29,953 (-34, 47 left) |
| Rows for agents | true; the mask runs after the rows are made, so the cut has to hide first | 101/2 `agent-rows-cut`, built: `hook-plugins.js` 19,994 (+203, 6 left), `hook.js` 257,631 (+14, 2,369 left) |
| Copy as JSON over 1 MB | true, and the same gap in *Copy as JSON* of a property | 101/3 `copy-hides-before-cut`, both, built: `hook.js` 257,681 (+50, 2,319 left) |
| Same text in every row | true | 101/4 `item-text-tells-apart`, built: `hook.js` 257,788 (+107, 2,212 left) |
| Default content of a slot | true: `contentView` of the slot holds it | 101/5 `v1-slot-default-content`, built: `hook.js` 257,945 (+157, 2,055 left) |
| Cached layout | true: the old page stays in the children of the layout, unbound; `v1Places` even takes the old one | 101/6 `v1-view-cache-layout`, built: `hook.js` 257,985 (+40, 2,015 left) |
| Guard on Aurelia 1 | true. The router gives no name. Its plan tells which pages came, but the hook has to note that `authorize` passed, else a step and a `canActivate` cannot be told apart | 101/7 `v1-guard-named`, also in the Router tab, built: `hook.js` 258,831 (+846, 1,169 left) |
| Old value | true, both | 101/8 `no-made-up-old-value`, built: `hook.js` 258,919 (+88, 1,081 left) |
| Name of a dispatch | true; in Updates only when the type stands behind the 60th character | 101/9 `one-name-for-dispatch`, built: `hook.js` 259,187 (+268, 813 left) |
| Rejected handler | true: `handleEvent` returns nothing on both versions. Aurelia 1 gives the promise in `callSource`, Aurelia 2 through the expression | 101/10 `rejected-handler-component`, built: `hook.js` 259,696 (+509, 304 left; 101/12, 101/13 and 101/16 plan 289) |
| Links | the plain id was right since 813d8c93; the highlight of an old row and a reload of the iframe alone were true | 101/11 `links-keep-page-and-frame`, built, panel only: `hook.js` stays at 259,696 |
| False leaks | the dialog part is true by reading; the part after a recording was seen on Linux only, its reason is not known | 101/12 `no-false-leak`, built, the second part to be measured by QA: `hook.js` 259,720 (+24, 280 left) |
| Value of `@observable` | true; `@observable` on a field of Aurelia 2 even broke the tab | 101/13 `validation-observable-value`, built: `hook.js` 259,881 (+161, 119 left), `hook-plugins.js` 19,951 (-43, 49 left) |
| Vite editor | true, both parts | 101/14 `vite-editor-one-source`, built, no hook byte |
| Low Messaging detail | true, in every tab with a split | 101/15 `messaging-detail-height`, built, no hook byte |
| Frozen lists | true; also, *Edit value* in a sealed object and every action of a frozen Map or Set was offered but always refused | 101/16 `frozen-lists`, built: `hook.js` 259,950 (+69, 50 left) |

### Not in this round

| Finding | Decision | Reason |
|---|---|---|
| When only the selected iframe reloads, the Components tab keeps the id of the selected component, which can be another component of the new document; the element picker stays on until it is pressed again | built, 102/2 | read in the code while building 101/11. After a reload of the page the tab finds the component by its path and the picker stops |
| An iframe that reloads counts as gone when the panel asks it in the moment it has no document | built, 102/3 | read in the code while building 101/11: Chrome answers `E_NOTFOUND` then, as for a removed iframe |
| A rejected handler behind `& debounce` names no component, on Aurelia 2 also behind `& throttle` or as a function, `() => save()` or `click.trigger="save"` | open | on Aurelia 2 the result cannot be read without a risk for the binding; behind `& debounce` the handler runs after the event. Found while planning 101/10 |
| In the Profiler a slow click whose handler calls the component's own method `dispatch({ type: 'x' })` no longer has *Sources* and *Editor* for that method | open | found in 101/9: the name is now "dispatch x", and a recorded handler has no other text. Timeline, Updates, Store and Messaging still open it |
| The texts in `detail` of an agent's Timeline row have no limit: the text of an Aurelia warning, the message of an error, a text of a plugin | built, 102/11 | found in 101/2, which limits the payloads; warning rows have no payload, so `aurelia_read` `warnings` is as long as its texts. `hook-plugins.js` has 49 bytes left |
| On Aurelia 1 a `canDeactivate` that stopped a navigation is not named | built, 102/6 | needs more bytes in `hook.js`; 101/7 names `authorize` steps and `canActivate` |
| On Aurelia 1 nobody is named when a redirect led to another one: a guard to a page whose guard says no or redirects, a redirect route to a page with a guard, or the other way round | built, 102/7 | found in 101/7: matching each step with the result of its own pipeline cost about 200 bytes more than the limit of the item |
| An object or array closed with `Object.preventExtensions` alone still offers *Add property* or *Add item*, which is refused with a message | open | found in 101/16: a mark of its own needs more bytes in `hook.js`, which has 50 left; its fields can be edited and deleted |

### Found by the QA of round 101

| Finding | State | Note |
|---|---|---|
| The Validation tab runs a getter of the app that is an own property of a view-model, at each read of the tab | fixed 2026-12-29 | also in rc.4. `find` in `src/hook-plugins/validation.ts` reads `viewModel[property]` for every own key to look for a controller. Seen in Chrome with an own accessor on both versions. Aurelia 2 makes a getter such an own property once it is observed, and runs it at each read while nothing subscribes; read in the code of the framework. The Value of an error is read without it. `hook-plugins.js` has 49 bytes left. Now read with `resultOf` of the hook, in the tab and in the inspector section; a controller that a template observes is still found. `hook.js` has 29 bytes left, `hook-plugins.js` 23 |
| The Profiler can say "presentation -1 ms" for an interaction | fixed 2026-12-29 | also in rc.4. The browser rounds `duration` to 8 ms, so `startTime + duration - processingEnd` in `src/hook/interactions.ts` can be below 0. Seen once in the whole suite with two browsers; `profiler.spec.ts` "lists a Slow click" can fail for it. Now at least 0 |
| The tests of the guard, with the real router of the Aurelia 1 fixture, do not run in the unit job on GitHub | fixed 2026-12-29 | `hook-v1-guard.spec.ts` skips itself without the packages of the fixture, and the job does not install them. The browser suite covers the same way. The job installs the packages of the fixture |
| Editor reads all scripts again at each click on a component whose script has no source map | built, 102/9 | ponytail review of round 101, read in `src/sidebar/source-locator.ts`, time not measured |
| `aurelia1-devtools.spec.ts` "Close dialog and Record in the i18n tab" failed once beside other specs on Windows, then 6 of 6 passed | fixed, 102/13; 10 of 10 each on Windows, with `SLOW=4` and on Linux | a click that can be lost: *Re-translate page* is disabled until the page answered *Record*. No log of the failure is left, so it is not proven that this was it |

## Round 102

Planned on 2026-12-29 by the Project Owner with the Architect, on HEAD `b504bdbe`.

Context:
- The scope is the plan in the roadmap, "Next: round 102": fourteen items in five groups. Order, names and groups are kept. Item 10 was already built in round 99, so thirteen changes are left. Nothing is deferred.
- Nothing to archive: round 101 is archived. `openspec validate --all --strict`: 73 of 73.
- Items 4, 5, 6 and 7 were tried with the real packages of Aurelia, not only read: the faults are true, and the prototypes give the right answers. The other prototypes were built, and the unit tests of the touched files run on some of them; their designs say what broke. The repo was not changed.

Bytes at HEAD (`dist` and a scratch build are equal): `hook.js` 259,971 of 260,000, `hook-plugins.js` 19,977 of 20,000, `hook-agents.js` 29,953 of 30,000, `prehook.js` 3,702 of 4,096.

Measured in scratch builds. Real code can cost more:

| Step | File | Bytes |
|---|---|---|
| 102/1, `let` for `const` in the built scripts | `hook.js` | -3,568, then 256,403 (3,597 left) |
| the same | `hook-plugins.js` | -318, then 19,659 (341 left) |
| the same | `hook-agents.js` | -316, then 29,637 (363 left) |
| the same | `prehook.js` | -44, then 3,658 (438 left) |
| 102/4, layout and slot | `hook.js` | +133 |
| 102/4, rows of a `repeat` with `view-cache` | `hook.js` | +118 |
| 102/5 | `hook.js` | about +80 |
| 102/6 and 102/7 together | `hook.js` | +463 |
| 102/8 | `hook.js` | +8 |
| 102/11 | `hook-plugins.js` | +116 |
| 102/12, the value | `hook-agents.js` | +2 |
| 102/12, "Most time in" without the lifecycle step | `hook-agents.js` | +956 |
| 102/12, `writtenBinding` and `reasonText` handed over by the hook | `hook-agents.js` | -405 and -565 |
| the same | `hook.js` | +423 and +648 |
| 102/2, 102/3, 102/9 | none | 0, panel only |
| all prototypes together | `hook.js` | 258,244 (1,756 left) |
| the same | `hook-plugins.js` | 19,775 (225 left) |
| the same | `hook-agents.js` | 29,646 (354 left) |

So all items fit when 102/1 is built as measured. If it is not, they are built in the order 4, 6, 2, 3, 5, 7, 8, 11, 12 until the room ends, and the rest comes back here with its cost.

Checked against HEAD:

| Point | State at HEAD | Pick |
|---|---|---|
| Room | little code is repeated after round 101; the minifier keeps `const`, 1,784 times in `hook.js` | 102/1 `hook-room-102`, built 2026-12-29: 3,597 / 341 / 363 / 438 bytes left |
| Iframe reload, selection | true: `onPageNavigated` returns early for a frame, and `checkFrameDocument` does not end the picker | 102/2 `iframe-reload-selection`, built 2026-12-29, panel only |
| Iframe reload, gone | true: every `E_NOTFOUND` of the selected frame counts as gone | 102/3 `iframe-reload-not-gone`, built 2026-12-29, panel only; finished after the QA, see below |
| False leaks | true, both; and also the rows of a `repeat` with `view-cache`, found while proving them | 102/4 `v1-cached-no-leak`, built 2026-12-29, the cached layout finished after the QA, see below: `hook.js` 256,765 (+362, 3,235 left) |
| `@computed` | true: `getObserver()` without arguments throws | 102/5 `computed-getter-sources`, built 2026-12-29: `hook.js` 256,853 (+88, 3,147 left) |
| `canDeactivate` | true | 102/6 `v1-can-deactivate-named`, built 2026-12-29: `hook.js` 257,196 (+343, 2,804 left) |
| Redirect chain | true; the event carries the result object of the pipeline that ended, so each guard can be matched | 102/7 `v1-redirect-chain-guard`, built 2026-12-29: `hook.js` 257,322 (+126, 2,678 left) |
| Slot content | true | 102/8 `v1-slot-content-bindings`, built 2026-12-29: `hook.js` 257,318 (-4, 2,682 left) |
| Editor | true | 102/9 `editor-scripts-once`, built 2026-12-29, no hook bytes |
| Key in the property list | **already built** by 3f8ebaad (round 99): → and ← work, the shortcut list and the guide name them, unit and browser tests cover them | 102/10, nothing to build |
| Agent row texts | true: up to 500 warnings of 2,000 characters | 102/11 `agent-row-texts-cut`, built 2026-12-29: `hook-plugins.js` 19,876 (+217, 124 left); the hook keeps at most 200 warnings, not 500 |
| Two answers for agents | true | 102/12 `agent-two-answers`, built 2026-12-29: `hook.js` 258,454 (+1,136, 1,546 left), `hook-agents.js` 29,667 (+33, 333 left) |
| Unsteady tests | four with a cause, two stay open below; three faults of the product among them (picker, settings after a reload, Messaging) | 102/13 `steady-browser-tests`, built 2026-12-29, no hook bytes |
| Backlog | 117 rows of rounds 85 to 102 were open, 67 are left | 102/14 `backlog-true`, done 2026-12-29, documents only; the count stands below |

### Found while building

| Finding | State | Note |
|---|---|---|
| `tests/profiler-tab.spec.ts` can fail or hang after other test files in one process | open | seen in 102/1 with the 36 files from `hook-services` to `validation-tab`: "saves the profile through a blob link" failed in 2 of 3 repeated runs, and in the third, as in 2 of 2 with the scripts from before the item, many tests ran into the limit of 5 s. Alone and with `--isolate` all 1,317 pass. Something an earlier file leaves behind; the cause is not known |
| When only the selected iframe reloads, the error, warning and update counts of its old document stay on the rows of the new one, where the same id can be another component | open | read in the code while building 102/2: `components-tab.ts` empties `errorCounts`, `warningCounts` and `updateCounts` only for a reload of the page |
| The default content of an Aurelia 1 `<slot>` that hands its content on is shown after a hidden `if` around it shows again, but the Components tree still leaves it out | open | seen in 102/4 with the real packages in a unit test (happy-dom, not in Chrome): Aurelia shows `help-text` only from the second time on. The same rule stands in `v1WithSlots` in `tree.ts`. Read in the code at the checkpoint of group 3: Reactivity, Template and "Its bindings" leave it out too. Cost not measured |
| Opening the *Computed* section runs an Aurelia 2 getter with `@computed` that nothing observes | open | seen in 102/5 in a unit test with the real decorator: `extractComputedProperties` in `component-extras.ts` takes `getObserver` on the getter as "Aurelia already runs it", but `@computed` puts it there from the start. Two requirements of `component-inspector` disagree about it, and the guide says that such a getter shows `(…)` and runs only on a click |
| The `stack` of a watched change in an agent's Timeline rows does not count to the 20,000 characters | open | read in the code while building 102/11: each row of the agent's own watch has the stack of its writer, on Aurelia 2, and up to 500 rows come in one answer. A smaller `limit` helps. Size not measured; `hook-plugins.js` has 124 bytes left |
| `plugins-devtools.spec.ts` "the component of an open dialog ...": once on GitHub the row `fixture-dialog` was still in the tree 5 s after the dialog closed | open | nothing changed in 102/13, no cause proven. Ruled out: the slow check for dialogs (with the real `@aurelia/dialog` in happy-dom the dialog is no longer active when it leaves the page, and the row goes about 100 ms later, 3 of 3), and a late answer of the tree (the newest read wins). Not known: whether the dialog closed in the page at all, because the spec does not look. The next log needs that. The QA could not repeat it: 10 of 10 each on Windows, with `SLOW=4` and on Linux |
| `profiler.spec.ts` "Ctrl+E records only while the Profiler tab is shown": the first key press did nothing, once on Linux and once with `SLOW` on Windows | fixed by the QA, 7b2e8146 | the key did reach the panel, but it presses the shown button, and the tab had none yet: the test did not wait for it. 10 of 180 runs failed in a Linux container with two processors, 0 of 180 with the wait |
| After "Reload and record" the exclude rules and *Hide values* reach the page only when DevTools hears of the navigation, so the first rows can be recorded without them | open | read in the code while building 102/13: the script for the start holds the hook and the recording, not the two settings. An ordinary reload is right since 102/13 |

### Found by the QA of round 102

| Finding | State | Note |
|---|---|---|
| The Aurelia 1 leak check still lists the layout of routes with `view-cache` ("cached-layout", referenced from `AppRouter.viewPorts.default.view.children[1].container.viewModel`) | fixed 2026-12-29 | 102/4 is not done; two tests of `leak-check-devtools.spec.ts` fail each time, on Windows and Linux. Better than before (one component, not four), and the planted leak is found. Read in the code: the view of the current layout keeps the view of the page before among its children, and the container of that page holds the older layout. The unit test has no such container The view-models that the containers of such views hold now count as kept; a layout that left a listener is still reported. Tested with the real packages and in Chrome, 10 of 10 |
| Reloads of an iframe one right after the other can still say "The frame of the selected component is gone." and lose the selection | fixed 2026-12-29 | 102/3 is not done. The test with ten reloads failed in 4 of 40 runs on Windows (both versions), also with a window and with `SLOW=4`, and in about 1 of 20 on Linux. The panel says it, not the debug host (`refreshFrames` in `panel-app.ts`): a list of the frames without an app and no retries left. Likely, not proven: `awaitsFrameApp` takes a check that met the frame without a document for "no reload". One or two reloads did not show it Two causes, both proven with a trace: a check between two documents counted as "no reload", and there Chrome also answers `E_FAILED` and `E_PROTOCOLERROR`, not only `E_NOTFOUND`. Now only an answer of the document counts, else the panel asks again, at most 20 times. 120 of 120 on Windows |
| Shift+click in the picker of the Elements pane: the editor opens the right file, but the pane can keep the component from before | fixed 2026-12-29 | 2 of 50 runs on Windows, 1 of 10 on Linux, 0 of 40 with the build of round 101. Likely, not proven: the first read of the selection, 500 ms after the pane opens (`INITIAL_SELECTION_DELAY_MS`), comes after the pick The read of `$0` that is still looking for its frame when a component is picked is now dropped. 50 of 50 on Windows |
| "This component is no longer on the page." can be said while an Aurelia 1 iframe reloads, before the component is selected again | open | seen in 1 of 4 runs, right again a moment later |
| `leak-check-devtools.spec.ts` "does not report a route component that was inspected and had a value expanded on Aurelia 2" sometimes reports `user-detail` on Linux | open | 1 of 10 and once in the whole suite; 0 of 40 in a later run, 1 of 40 with the build of round 101, so it is older. The cause is not known. The same kind of report on Windows, 2026-12-29: `home-page` without a visible reason, 1 of 10 runs on Aurelia 2 of the leak check with a watched service |
| Under `SLOW=4` the paint limit of 300 ms in `tree-virtualisation-devtools.spec.ts` is too low | open | 5 of 8 on Aurelia 1. The limit is for a normal computer; the test could skip it with `SLOW` |
| `console-references-devtools.spec.ts:82`: Alt+L on the focused row `counter` of the component tree logged nothing within 5 s, after two logs that worked | open, seen once | whole suite on Linux at 895f221e, passed on the retry. The cause is not known |

Failed once beside other tests and not again alone: `property-watch-devtools.spec.ts` "Log and pause come back on counter.value after a reload on Aurelia 2" (Windows, then 5 of 5) and `search-cost-devtools.spec.ts` "Aurelia 1: Seven searches" (Linux, a time limit, then 10 of 10).

### Not in this round

| Finding | Decision | Reason |
|---|---|---|
| Agents get the lifecycle step of "Most time in" | open | measured in 102/12: 632 bytes more in `hook-agents.js`, 299 over the bar; `aurelia_profiler` with `component` lists the steps of one startup |
| Agents get store actions in `aurelia_timeline` and the method behind "Most time in" | open | needs bytes in both scripts; the store tool reads the actions |

### What is left

Counted on 2026-12-29 (102/14): the rows in the tables of rounds 85 to 102 that were open, waiting, watched or put off.

| Rows | Number |
|---|---|
| open before | 117 |
| closed, with the commit or the round in the row | 28 |
| joined with a row that says the same | 17 |
| removed, because they only pointed at the open rows of earlier rounds | 5 |
| **left** | **67** |

Of the 67, eight wait for the user: `.gitattributes`, the waits of the screenshot spec, the framework names out of `hook.js`, the cancel reason in Timeline and Profiler, `CLAUDE.md`, the fixture with `@aurelia/ui-virtualization`, a watch on an unobserved field after a reload, and Vite on another address. For two no fix is planned. Many of the others were judged by reading the code only, and wishes or faults that only a browser shows were not checked again; in doubt a row stays open.

In "Waiting" 6 to 11 are left, 1 to 5 are done. The older rounds, up to 84, were only searched for rows that say open, waiting or not built.
