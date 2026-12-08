# Backlog

Closed out for RC1 on 2026-12-07 (roadmap "Next: round 22"). Every entry the
earlier lists held (cross-cutting, feedback round 3, deferred round 3 with its
"Left:" notes, round-7 to round-21 candidates, the round 22 draft, `TODO.md`,
the open review nits) has one decision in
[closeout-round-22.md](closeout-round-22.md): built in round 22 (`R22-n`),
Post-RC1, won't do with its reason, or waiting. The full earlier lists are in
git history (`724a858:docs/team/backlog.md`). This file now holds only what is
still open: the inbox below, "Waiting", the rows picked for rounds 23, 24 and 25,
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

Picked from "Post-RC1" on 2026-12-08 (roadmap "Next: round 25"); each row names its item. Aurelia 1 rows first (user, 2026-12-08: "preffer Aurelia 1 if some items still open"). No round 24 QA defect needed a leftovers item (roadmap round 25 "Item 0").

- #47 v1 Timeline branch into `src/hook/v1-timeline.ts` (refactor), with the Aurelia 1 navigation Trigger it carries. Round 25 `v1-timeline-module`.
- #88 Aurelia 1 Route section without `routeConfig`; v1 Show in Router to the component's route. Round 25 `v1-route-of-component`.
- #100 Router hooks in the inspector's Lifecycle hooks list. Round 25 `inspector-router-hooks`.
- #104 Aurelia 1 app start in Reload and profile, with app-start compile rows. Round 25 `v1-app-start-profile`.
- #105 Names for Aurelia 1 router hooks that run before their component exists. Round 25 `v1-router-hook-owners`.
- #106 Aurelia 1 leak reasons from router hooks. Round 25 `v1-router-hook-owners`.
- #117 Find in the inspector's values. Round 25 `inspector-value-filter`.
- #125 Aurelia 1 Scope chain: `repeat.for` text on repeat frames and `{ nodeId }` starting at the repeat item view. Round 25 `v1-scope-chain-repeat`.

## Post-RC1

Feature ideas, valuable but not needed for RC1. Not built in round 22; a
later round picks from here. Each row says why round 25 did not pick it (earlier rounds' reasons are in git history). Numbers are the rows of `closeout-round-22.md`. After round 25 no Aurelia 1 row is open: what stays in the guide's "Aurelia 1 differences" is what Aurelia 1 has no concept for (architecture R16-5).

- #49 Map and Set entry editing (deeper editing slice B). Round 25: not picked, M; pairs with #61 in a later round.
- #50 Setters in the Computed section (deeper editing slice C). Round 25: not picked, low value.
- #54 Aurelia 2 Check match descent into child route contexts. Round 25: not picked, needs a spike: which router API exposes child contexts before navigation is not verified.
- #57 Force template-controller branches (`promise`, `if`, `switch`) with Restore. Round 25: not picked, writes into app state; needs a design for Restore.
- #58 Open in Sources for getters, methods and `@watch` callbacks. Round 25: not picked, S, next feature candidate; round 25 took the Aurelia 1 rows first and holds seven items.
- #59 Watch nested paths and getters. Round 25: not picked, later round (M).
- #60 Which container answers a key and why. Round 25: not picked, later round; medium value, no user asked.
- #61 Live Map and Set updates; re-read expanded Map and Set rows on the poll. Round 25: not picked, later round, with #49.
- #63 Show inactive controllers as muted rows. Round 25: not picked, needs the cached-view fields checked against rc.2.
- #65 Keep the Store log across reloads. Round 25: not picked, later round (M); storage questions.
- #66 Pin a Store path or property names. Round 25: not picked, later round; low-medium value.
- #68 Timeline duration threshold. Round 25: not picked, low value.
- #69 `/` focuses the current Find or Filter field. Round 25: not picked, S, low value.
- #71 Declared in (owner view) for projected, composed and routed content. Round 25: not picked, later round (M).
- #72 `@lifecycleHooks` classes per component. Round 25: not picked, low-medium value; round 25 item 6 lists the component's own router hooks first.
- #73 Copy a Store action as a test. Round 25: not picked, low-medium value.
- #74 Name-regex rules for the tree. Round 25: not picked, low value.
- #76 rest: virtualise the Store log and the Messaging log. Round 25: not picked, low value, both capped at 500.
- #77 iframe gaps (changed URL, same-URL frames, `about:blank`/`srcdoc`, Open in panel across frames, merged tree). Round 25: not picked, later round (M); the guide states the gaps.
- #78 Child-container event aggregators. Round 25: not picked, low-medium value.
- #79 `SourceMap:` header, index maps and inline scripts for Open in editor. Round 25: not picked, low value.
- #80 Open template (HTML view) in the editor. Round 25: not picked, later round; low-medium value.
- #81 Per-binding Profiler detail; recording dot on the Profiler tab label. Round 25: not picked, low value.
- #82 Profiler drag-to-zoom and re-layout on panel resize. Round 25: not picked, later round; low-medium value.
- #83 Separate update time inside a component's own activate from its own time. Round 25: not picked, low value; the guide states it.
- #84 Reactivity graph zoom and pan, a graph across components, fewer crossings. Round 25: not picked, low value.
- #85 Plugin API extras: row hints, Timeline layers, npm helper, editing plugin values, i18n missing keys, closing dialogs. Round 25: not picked, no plugin author asked.
- #87 Refresh an expanded plugin section on property pushes. Round 25: not picked, low value.
- #89 Aurelia pane in the Sources panel (spike first: `inspectedWindow.eval` while paused). Round 25: not picked, needs a spike; user deferral.
- #93 One visible action for each remaining double-click gesture. Round 25: not picked, low-medium value.
- #94 Dependency rows link by name to Services. Round 25: not picked, S, low value; Show in Services already covers it.
- #96 Request, hook and router-hook spans on the Performance track. Round 25: not picked, later round (M); recording cost must be measured first.
- #97 Fetch body time in Profiler requests. Round 25: not picked, later round.
- #98 Long Animation Frames inside a Profiler activity. Round 25: not picked, later round (M).
- #101 JetBrains Toolbox (`jetbrains://`) preset. Round 25: not picked, waits on the JetBrains check (Waiting 1).
- #107 Update outline coloured by rate; "Most updated" sort. Round 25: not picked, low-medium value.
- #109 What an activating component waits for (request attribution). Round 25: not picked, later round (M).
- #110 Starred components and search qualifiers (`is:starred`, `-term`, `is:activating`, `has:errors`, `is:updated`). Round 25: not picked, later round; medium value, no user asked.
- #114 Edge check and "What the extension does" in Install. Round 25: not picked, needs Edge installed for the check.
- #118 Console custom formatters for view-models. Round 25: not picked, later round (M); needs a check of Chrome's "custom formatters" setting.
- #121 More built-in values (Temporal, typed arrays, WeakMap/WeakSet notes). Round 25: not picked, low-medium value.
- #135 Elements binding-context item for a node in a repeat with no custom element between (Aurelia 2). Round 25: not picked, low value; Scope chain already finds the item.
- #151 Audit F16: a long-lived port from the content script to the tab's DevTools. Round 25: not picked, round 23 and 24 QA measured no stream cost, so the medium-risk routing change still buys nothing measurable.
- (round-21-leftovers build, 2026-12-07) Any hook code that reads a removed controller through its `WeakRef` right before Check for leaks collects keeps it alive for that collection (the e2e showed it). Keep new leak-check paths on the check's own ids (`removedIds`); a lint or test guard is Post-RC1. Round 25: not picked, the guard stays low value; round 25 item 2 adds a leak-check path and its design keeps it on `WeakMap`s and ids.
- (round-21-leftovers build, 2026-12-07) @aurelia/fetch-client keeps the container of the first component that resolved `IHttpClient` (fixture `user-detail`), so that instance is always "still in memory". Framework behaviour; the leak e2e creates it before Start. A user-guide note is Post-RC1. Round 25: not picked, framework behaviour; a guide sentence fits the next docs pass.
- (leak-check-recheck build, 2026-12-07) Under parallel load (4 workers) the Aurelia 1 route round trip of Check for leaks still reports 2-5 in 100 removed components with no reason; they stay through 25 rounds and 15 s of waits and go only in a memory-reducing collection (heap snapshot). Documented in the guide as a limit; the suite runs on one worker. If a later Chrome offers a memory-reducing collection without `chrome.debugger`, use it in `LEAK_FINISH`. Round 25: not picked, waits on Chrome (round 24 QA: failed once, 20/20 and 24/24 on rerun).
- (store-listing-and-privacy build, 2026-12-08) `host_permissions` stay `file:///*`, `http://*/*`, `https://*/*`. The content scripts already match `<all_urls>`; the explicit hosts serve the source-map and workspace-file reads from the inspected page and the IDE request on localhost. Narrowing them (for example to localhost plus optional host permissions asked per site) needs an ASK USER and a check that Open in Sources still finds sources on other hosts. Round 25: not picked, needs an ASK USER first; no user report asks for narrower hosts.
- (round 23 QA, 2026-12-08) Goes to follows a template-controller view only when the controller's own binding reads the value (`data-flow-into-views`); a view whose inner bindings read an owner property the controller does not read is not followed. Round 25: not picked, documented limit in the guide, no wrong value shown.
- (round-23-leftovers build, 2026-12-08) Defect 1 (`broken-widget` row missing in 3-5 of 25 fresh panels) did not reproduce on the build machine: 0 of 125 Aurelia 2 panels and 0 of 5 Aurelia 1 panels; round 24 QA 0 of 25 and 0 of 5. The panel-side refresh shipped (the Components tab reads the tree again when an error names a component without a row). Watch: `failed-activation-row-devtools.spec.ts` in the round 25 QA run; if it still misses a row, log `getComponentTreeV2()` and the tree-changed count it prints and look inside the hook's tree observer. Round 25: not picked, nothing to fix while it does not reproduce; the watch stays. Round 25 QA: 0 of 30 for `broken-widget`; two Aurelia 1 tests once waited in vain for a component row (`counter` after the panel opened, `message-log` after a router link) and passed every rerun (3/3, 15/15); watch these too.
- (round 24 QA, 2026-12-08) "local to X" Show in Services on the Resources tab is covered by unit tests only; an e2e on the v2 fixture's `local-tag` would select the owner's container in Services. Round 25: not picked, test-only, the behaviour is unit-covered; add it when the Resources tab changes next.
- (round 24 QA, 2026-12-08) An app resource class whose bundler shortened its name to two characters or fewer counts as Framework in the Resources tab (`resources.ts` `shortcut:`, documented in the guide). Round 25: not picked, no report of an app resource shown as Framework; revisit with a concrete app.

## Deferred long-term

Not offered in a round plan unless the user asks for it again.

1. **Copy as Markdown** [round 15 draft item 6 `network-and-markdown`, round-16 candidate 1]. "Copy as Markdown" for the inspector, a Profiler activity (slow interactions included) and a Timeline row. S. Deferred "for a long time" by the user on 2026-12-07. "Show in Network" was dropped earlier: `chrome.devtools.panels.openResource` opens Sources only and `chrome.devtools.network` cannot reveal a request (checked 2026-12-06).
