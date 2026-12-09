# Backlog

Closed out for RC1 on 2026-12-07 (roadmap "Next: round 22"). Every entry the
earlier lists held (cross-cutting, feedback round 3, deferred round 3 with its
"Left:" notes, round-7 to round-21 candidates, the round 22 draft, `TODO.md`,
the open review nits) has one decision in
[closeout-round-22.md](closeout-round-22.md): built in round 22 (`R22-n`),
Post-RC1, won't do with its reason, or waiting. The full earlier lists are in
git history (`724a858:docs/team/backlog.md`). This file now holds only what is
still open: the inbox below, "Waiting", the rows picked for rounds 23 to 29,
"Post-RC1" and "Deferred long-term".

## round-22 candidates

Inbox for round 20 and round 21 QA findings that do not fit a leftovers slot
(the name stays because the round 20 and 21 plans write here). Round 22 item 1
`round-21-leftovers` takes them, or the Project Owner classifies each as an
RC1 blocker, Post-RC1, won't do or waiting in `closeout-round-22.md`.

Empty. Filled into round 22 item 1 `round-21-leftovers` on 2026-12-07: 1 ("Has slots" label) and 2 (live Subscribers counts) are built there; 3 (Router test 15) is won't do, the RC1 QA run is the watch (`closeout-round-22.md` #134); 4 (a)-(c) are Post-RC1 (#125, #135); 4 (d) is done.

## Waiting

Needs the user or an outside event. RC1 can ship without each one.

1. **JetBrains refusal split** (review S2, round-18 candidate 10). The user's manual check against WebStorm with "Allow unsigned requests" off and on (roadmap round 16 item 4, twelve results); then outcome A or B in `openspec/changes/save-page-and-ide-refusal` tasks 2.1-2.2. RC1 can ship: yes, a refused request may say "could not find" without the setting hint. Deferred by the user on 2026-12-07: the first try in WebStorm 2026.3.0.1 (built-in server on 63342, "Allow unsigned requests" under Tools > Web Browsers and Preview; RustRover and IDEA also running on 63343/63344) did not open the file. The user suspects it is because WebStorm has this project itself open; not diagnosed, no results recorded.
2. **VS Code link from the DevTools link handler** (round-8 candidate 1). DONE 2026-12-07: the user confirmed the dialog appears and VS Code opens the file. The user's check in headed Chrome that a VS Code or Zed link from the handler shows Chrome's "Open …?" dialog and launches the editor (`openspec/changes/devtools-link-handler` task 1.1). RC1 can ship: yes, the handler is opt-in. The change is archived (round 22 `openspec-closeout`).
3. **Live theme switch** (feedback round 3, F10). DONE 2026-12-07: the user confirmed panel and Elements pane switch live. OS dark, DevTools forced Light with the panel open: panel and Elements pane turn light without reopening. Needs a person in real DevTools. RC1 can ship: yes.
4. **Real Chrome 158 and real WebStorm checks** (round-14 candidate 12). Chrome 158 half DONE 2026-12-07: in the user's Chrome 158.0.8127.108 router navigations show once in the Timeline and Messaging keeps its log. The WebStorm half is the deferred JetBrains check (item 1). Playwright 1.62.1 still bundles Chromium 156.0.8078.4, so item 7 keeps waiting. Manual, by the user. RC1 can ship: yes.
5. **DevTools zoom** (round-18 candidate 8). DONE 2026-12-07: the user confirmed Ctrl + / Ctrl − scale the panel. Does Ctrl + / Ctrl − in DevTools scale the panel; if not, say so in the guide. Manual. RC1 can ship: yes.
6. **Screen-reader pass** (round-11 candidate 9, last part). Deferred by the user on 2026-12-07: no screen reader is available for testing on the team (Narrator or NVDA would be needed); RC1 ships with the automated accessibility checks only (aria names and roles in unit and e2e tests). Needs a person with a screen reader. RC1 can ship: yes.
7. **E2E on Chrome 158** (round-13 candidate 3). When Playwright's Chrome for Testing reaches 158: follow router navigations without mocking `onNavigated`, assert no duplicates and no Messaging reset. RC1 can ship: yes.
8. **Store recheck on a newer 2.1 build** (round-16 candidate 10). Rerun the compat run when npm publishes a 2.1 build newer than 2.0.0-rc.2. RC1 can ship: yes.
9. **"Could not read" instead of "not found"** (round-18 candidate 1, critique P7). Waits for 8, which shows the cause. RC1 can ship: yes.
10. **Attribution across `await`** (round-12 candidate 7). Adopt `AsyncContext` when Chrome ships it. RC1 can ship: yes.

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

## Post-RC1

Feature ideas, valuable but not needed for RC1. Not built in round 22; a
later round picks from here. Each row says why rounds 26 to 29 did not pick it (earlier rounds' reasons are in git history). Numbers are the rows of `closeout-round-22.md`. After round 25 no Aurelia 1 row is open: what stays in the guide's "Aurelia 1 differences" is what Aurelia 1 has no concept for (architecture R16-5).

- #57 Force template-controller branches (`promise`, `if`, `switch`) with Restore. Round 26: not picked, writes into app state; a Restore design (re-evaluate the controller's own binding) waits until a user asks (user decision on the round 26 ASK USER, 2026-12-08). Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, waits until a user asks (user decision on the round 26 ASK USER, 2026-12-08). Round 29: not picked, held until a user asks (user decision on the round 26 ASK USER, 2026-12-08); no user has asked.
- #65 Keep the Store log across reloads. Round 26: not picked, storage questions (size, and secrets kept on disk). Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, storage questions (size, and secrets kept on disk) need an ASK USER first. Round 29: not picked, storage questions (size, secrets on disk) need an ASK USER first; round 29 item 5 is the Store item.
- #68 Timeline duration threshold. Round 26: not picked, low value. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, low value. Round 29: not picked, low value.
- #69 `/` focuses the current Find or Filter field. Round 26: not picked, low value; Ctrl/Cmd+F already does per tab. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, low value; Ctrl/Cmd+F already does per tab. Round 29: not picked, low value; Ctrl/Cmd+F already does per tab.
- #73 Copy a Store action as a test. Round 26: not picked, low-medium value. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, low-medium value. Round 29: not picked, low-medium value; round 29 item 5 is the Store item.
- #74 Name-regex rules for the tree. Round 26: not picked, low value. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, low value; round 28 item 5 adds search qualifiers for the common filters. Round 29: not picked, low value; the round 28 qualifiers and round 29 `is:cached` cover the common filters.
- #77 iframe gaps (changed URL, same-URL frames, `about:blank`/`srcdoc`, Open in panel across frames, merged tree). Round 26: not picked, later round (M); the guide states them. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, M, later round; the guide states the gaps. Round 29: not picked, M, low value; the guide states the gaps.
- #79 `SourceMap:` header, index maps and inline scripts for Open in editor. Round 26: not picked, low value. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, low value. Round 29: not picked, low value; round 29 item 6 shows first whether source-map coverage is the limit users hit.
- #81 Per-binding Profiler detail; recording dot on the Profiler tab label. Round 26: not picked, low value. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, low value. Round 29: not picked, low value.
- #82 Profiler drag-to-zoom and re-layout on panel resize. Round 26: not picked, low-medium value. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, low-medium value; round 28 items 3 and 4 change the Profiler detail, not the waterfall axis. Round 29: not picked, low-medium value; wheel, button and key zoom exist and the waterfall is laid out in percentages.
- #84 Reactivity graph zoom and pan, a graph across components, fewer crossings. Round 26: not picked, low value. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, low value. Round 29: not picked, low value.
- #85 Plugin API extras: row hints, Timeline layers, npm helper, editing plugin values, i18n missing keys, closing dialogs. Round 26: not picked, no plugin author asked. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, no plugin author asked. Round 29: not picked, no plugin author asked.
- #87 Refresh an expanded plugin section on property pushes. Round 26: not picked, low value. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, low value. Round 29: not picked, low value.
- #89 Aurelia pane in the Sources panel (spike first: `inspectedWindow.eval` while paused). Round 26: not picked, needs a spike; user deferral. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, needs a spike; user deferral. Round 29: not picked, needs a spike; user deferral.
- #101 JetBrains Toolbox (`jetbrains://`) preset. Round 26: not picked, waits on the JetBrains check (Waiting 1). Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, waits on the JetBrains check (Waiting 1). Round 29: not picked, waits on the JetBrains check (Waiting 1).
- #107 Update outline coloured by rate; "Most updated" sort. Round 26: not picked, low-medium value. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, low-medium value. Round 29: not picked, low-medium value; round 28 `is:updated` finds updated rows.
- #114 Edge check and "What the extension does" in Install. Round 26: not picked, needs Edge installed. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, needs Edge installed. Round 29: not picked, needs Edge installed.
- #118 Console custom formatters for view-models. Round 26: not picked, later round (M); needs a check of Chrome's "custom formatters" setting. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, M, later round; needs a check of Chrome's "custom formatters" setting. Round 29: not picked, M; needs Chrome's "custom formatters" setting, off by default, so few users would see it.
- #151 Audit F16: a long-lived port from the content script to the tab's DevTools. Round 26: not picked, rounds 23 and 24 QA measured no stream cost; a medium-risk routing change buys nothing measurable. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, rounds 23-27 QA measured no stream cost; a medium-risk routing change buys nothing measurable. Round 29: not picked, rounds 23-28 QA measured no stream cost; a medium-risk routing change buys nothing measurable.
- (round-21-leftovers build, 2026-12-07) Any hook code that reads a removed controller through its `WeakRef` right before Check for leaks collects keeps it alive for that collection (the e2e showed it). Keep new leak-check paths on the check's own ids (`removedIds`); a lint or test guard is Post-RC1. Round 25: not picked, the guard stays low value; round 25 item 2 adds a leak-check path and its design keeps it on `WeakMap`s and ids. Round 26: not picked, low value; no round 26 item adds a leak-check path. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, low value; no round 28 item adds a leak-check path. Round 29: not picked, low value; no round 29 item adds a leak-check path, item 2 leaves the ids walk untouched.
- (leak-check-recheck build, 2026-12-07) Under parallel load (4 workers) the Aurelia 1 route round trip of Check for leaks still reports 2-5 in 100 removed components with no reason; they stay through 25 rounds and 15 s of waits and go only in a memory-reducing collection (heap snapshot). Documented in the guide as a limit; the suite runs on one worker. If a later Chrome offers a memory-reducing collection without `chrome.debugger`, use it in `LEAK_FINISH`. Round 25: not picked, waits on Chrome (round 24 QA: failed once, 20/20 and 24/24 on rerun). Round 26: not picked, waits on Chrome (a memory-reducing collection without `chrome.debugger`). Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, waits on Chrome (a memory-reducing collection without `chrome.debugger`). Round 29: not picked, waits on Chrome (a memory-reducing collection without `chrome.debugger`).
- (store-listing-and-privacy build, 2026-12-08) `host_permissions` stay `file:///*`, `http://*/*`, `https://*/*`. The content scripts already match `<all_urls>`; the explicit hosts serve the source-map and workspace-file reads from the inspected page and the IDE request on localhost. Narrowing them (for example to localhost plus optional host permissions asked per site) needs an ASK USER and a check that Open in Sources still finds sources on other hosts. Round 25: not picked, needs an ASK USER first; no user report asks for narrower hosts. Round 26: not picked, the user kept them (recorded default, 2026-12-08); no user report asks for narrower hosts. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, the user kept them (recorded default, 2026-12-08); no user report asks for narrower hosts. Round 29: not picked, the user kept them (recorded default, 2026-12-08); no user report asks for narrower hosts.
- (round 23 QA, 2026-12-08) Goes to follows a template-controller view only when the controller's own binding reads the value (`data-flow-into-views`); a view whose inner bindings read an owner property the controller does not read is not followed. Round 25: not picked, documented limit in the guide, no wrong value shown. Round 26: not picked, documented limit, no wrong value. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, documented limit in the guide, no wrong value shown. Round 29: not picked, documented limit in the guide, no wrong value shown.
- (round-23-leftovers build, 2026-12-08) Defect 1 (`broken-widget` row missing in 3-5 of 25 fresh panels) did not reproduce on the build machine: 0 of 125 Aurelia 2 panels and 0 of 5 Aurelia 1 panels; round 24 QA 0 of 25 and 0 of 5. The panel-side refresh shipped (the Components tab reads the tree again when an error names a component without a row). Watch: `failed-activation-row-devtools.spec.ts` in the round 25 QA run; if it still misses a row, log `getComponentTreeV2()` and the tree-changed count it prints and look inside the hook's tree observer. Round 25: not picked, nothing to fix while it does not reproduce; the watch stays. Round 25 QA: 0 of 30 for `broken-widget`; two Aurelia 1 tests once waited in vain for a component row (`counter` after the panel opened, `message-log` after a router link) and passed every rerun (3/3, 15/15); watch these too. Round 26: not picked, nothing to fix while it does not reproduce; the watch stays in the round 26 full suite. The Aurelia 1 missing-row symptom of the round 25 QA is round 26 item 0 `round-25-leftovers`. Round 26 item 0 (2026-12-08): 0 missing rows in 126 fresh Aurelia 1 panels (75 plain: 25 opened on /about, 25 with the about link clicked as the panel opened, 25 opened after the link; 51 more at 4x CPU throttling), so no product change. `v1-row-flake-devtools.spec.ts` (`ROW_LOOP=1`) repeats the count, and the e2e row waits (`e2e/helpers/row-wait.ts`) now print the hook tree, app versions and tree-changed count when a row never comes. Watch: the round 26 full suite; a miss now names whether the hook had the id. Round 26 QA: 1 Aurelia 1 miss in 150, the hook had all 28 components and the panel none, with 0 tree-changed. Round 27: item 0 `round-26-leftovers` (a) gives the first tree read on open the navigation retry; the watch stays in the round 27 full suite. Round 28: not picked, round 27 QA showed neither watch (0 of 25 and 0 of 5); the watch stays in the round 28 full suite. Round 29: not picked, round 28 QA showed neither watch; the watch stays in the round 29 full suite.
- (round 24 QA, 2026-12-08) An app resource class whose bundler shortened its name to two characters or fewer counts as Framework in the Resources tab (`resources.ts` `shortcut:`, documented in the guide). Round 25: not picked, no report of an app resource shown as Framework; revisit with a concrete app. Round 26: not picked, no report of an app resource shown as Framework; revisit with a concrete app. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, no report of an app resource shown as Framework; revisit with a concrete app. Round 29: not picked, no report of an app resource shown as Framework; revisit with a concrete app.
- (round 25 QA, 2026-12-08) Under Reload and profile the start page's router hooks are covered by a unit test only (the v1 fixture's home page has none). Round 26: not picked, test-only, the behaviour is unit-covered; an e2e needs a router hook on the fixture's start page for no user-visible gain. Round 27: not picked, the user chose the round 27 rows (2026-12-08). Round 28: not picked, test-only, the behaviour is unit-covered; an e2e needs a router hook on the fixture's start page for no user-visible gain. Round 29: not picked, test-only, the behaviour is unit-covered.
- (round 28 QA, 2026-12-09) Aurelia 1 `<require as>` names are unit-pinned only (`v1-attribute-aliases` design: the row takes the behaviour's own name, the `as` name is not an alias). Round 29: not picked, an edge of a rare registration with no user-visible gap; an e2e needs a v1 fixture `<require as>` for no user gain.
- (round 28 QA, 2026-12-09) A real switch of DevTools to the Aurelia tab from the Elements pane's Open in Aurelia panel is not covered by e2e: headless Chrome answers `shown: true` and ignores `panel.show()`; the round 27 e2e checks the selection once the panel is shown. Round 29: not picked, cannot be asserted headless; needs a person in headed DevTools (the user confirmed the link in round 22 Waiting).

## Deferred long-term

Not offered in a round plan unless the user asks for it again.

1. **Copy as Markdown** [round 15 draft item 6 `network-and-markdown`, round-16 candidate 1]. "Copy as Markdown" for the inspector, a Profiler activity (slow interactions included) and a Timeline row. S. Deferred "for a long time" by the user on 2026-12-07. "Show in Network" was dropped earlier: `chrome.devtools.panels.openResource` opens Sources only and `chrome.devtools.network` cannot reveal a request (checked 2026-12-06).
