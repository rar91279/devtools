# Backlog

Closed out for RC1 on 2026-12-07 (roadmap "Next: round 22"). Every entry the
earlier lists held (cross-cutting, feedback round 3, deferred round 3 with its
"Left:" notes, round-7 to round-21 candidates, the round 22 draft, `TODO.md`,
the open review nits) has one decision in
[closeout-round-22.md](closeout-round-22.md): built in round 22 (`R22-n`),
Post-RC1, won't do with its reason, or waiting. The full earlier lists are in
git history (`724a858:docs/team/backlog.md`). This file now holds only what is
still open: the inbox below, "Waiting", "Post-RC1" and "Deferred long-term".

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

## Post-RC1

Feature ideas, valuable but not needed for RC1. Not built in round 22; a
later round picks from here. Numbers are the rows of `closeout-round-22.md`.

- #43 Data flow Goes to into `repeat`, `with` and `if` views (round 22 draft item 1).
- #44 Resources view, slice A: a tab of registered elements, attributes, converters and behaviours (`explore-round-21.md` §5).
- #45 Resources view, slice B: "Used in" per resource.
- #46 Remove the Services "Resources" chip, only with #44.
- #47 v1 Timeline branch into `src/hook/v1-timeline.ts` (refactor).
- #49 Map and Set entry editing (deeper editing slice B).
- #50 Setters in the Computed section (deeper editing slice C).
- #54 Aurelia 2 Check match descent into child route contexts.
- #55 Watched changes as Timeline rows.
- #56 Hover an element-valued property to draw the overlay; Reveal in Elements on the row.
- #57 Force template-controller branches (`promise`, `if`, `switch`) with Restore.
- #58 Open in Sources for getters, methods and `@watch` callbacks.
- #59 Watch nested paths and getters.
- #60 Which container answers a key and why.
- #61 Live Map and Set updates; re-read expanded Map and Set rows on the poll.
- #63 Show inactive controllers as muted rows.
- #65 Keep the Store log across reloads.
- #66 Pin a Store path or property names.
- #68 Timeline duration threshold.
- #69 `/` focuses the current Find or Filter field.
- #71 Declared in (owner view) for projected, composed and routed content.
- #72 `@lifecycleHooks` classes per component.
- #73 Copy a Store action as a test.
- #74 Name-regex rules for the tree.
- #76 Re-measure rows on font change; virtualise the Timeline, Store log and Messaging log.
- #77 iframe gaps (changed URL, same-URL frames, `about:blank`/`srcdoc`, Open in panel across frames, merged tree).
- #78 Child-container event aggregators.
- #79 `SourceMap:` header, index maps and inline scripts for Open in editor.
- #80 Open template (HTML view) in the editor.
- #81 Per-binding Profiler detail; recording dot on the Profiler tab label.
- #82 Profiler drag-to-zoom and re-layout on panel resize.
- #83 Separate update time inside a component's own activate from its own time.
- #84 Reactivity graph zoom and pan, a graph across components, fewer crossings.
- #85 Plugin API extras: row hints, Timeline layers, npm helper, editing plugin values, i18n missing keys, closing dialogs.
- #87 Refresh an expanded plugin section on property pushes.
- #88 Aurelia 1 Route section without `routeConfig`; v1 Show in Router to the component's route.
- #89 Aurelia pane in the Sources panel (spike first: `inspectedWindow.eval` while paused).
- #93 One visible action for each remaining double-click gesture.
- #94 Dependency rows link by name to Services.
- #96 Request, hook and router-hook spans on the Performance track.
- #97 Fetch body time in Profiler requests.
- #98 Long Animation Frames inside a Profiler activity.
- #100 Router hooks in the inspector's Lifecycle hooks list.
- #101 JetBrains Toolbox (`jetbrains://`) preset.
- #104 Aurelia 1 app start in Reload and profile, with app-start compile rows.
- #105 Names for Aurelia 1 router hooks that run before their component exists.
- #106 Aurelia 1 leak reasons from router hooks.
- #107 Update outline coloured by rate; "Most updated" sort.
- #109 What an activating component waits for (request attribution).
- #110 Starred components and search qualifiers (`is:starred`, `-term`, `is:activating`, `has:errors`, `is:updated`).
- #111 Hide secrets in values, Export and saved profiles.
- #114 Edge check and "What the extension does" in Install.
- #117 Find in the inspector's values.
- #118 Console custom formatters for view-models.
- #121 More built-in values (Temporal, typed arrays, WeakMap/WeakSet notes).
- #125 Aurelia 1 Scope chain: `repeat.for` text on repeat frames (the data-flow anchor) and `{ nodeId }` starting at the repeat item view.
- #130 Soak heap check against the lowest reading instead of the first minute.
- #135 Elements binding-context item for a node in a repeat with no custom element between (Aurelia 2).
- #139 Audit F4: store records keep state once in the hook; panel drops old states and fetches on select.
- #142 Audit F7: one ids-only walk per mutation burst; patches skip visited controllers.
- #143 Audit F8: watchComponent first, legacy watcher only as fallback; bounded value copies (with #156).
- #145 Audit F10: debounced component search; Aurelia 1 search from the v1 tree.
- #146 Audit F11: hidden tabs pause tree reloads, the pending ticker and Timeline rendering.
- #147 Audit F12: `@computed` list getters in Messaging, Timeline and Store.
- #148 Audit F13: virtualised Timeline list (with #76).
- #149 Audit F14: keyed property list rows.
- #151 Audit F16: a long-lived port from the content script to the tab's DevTools.
- #153 Audit F18: Messages view pulls only after a message-logged event.
- #156 One value serializer (`sanitizeForTransport`) for watchers, snapshots and evaluation.
- #158 Cap the inspector's error list and stop copying it per change.
- (round-21-leftovers build, 2026-12-07) The inspected-value lookup keeps the last 16 roots; the whole-page fallbacks of audit F9 read every component and push the selected one out. F9 (round 22 item 3) removes them; check expansion after a fallback miss there.
- (round-21-leftovers build, 2026-12-07) Any hook code that reads a removed controller through its `WeakRef` right before Check for leaks collects keeps it alive for that collection (the e2e showed it). Keep new leak-check paths on the check's own ids (`removedIds`); a lint or test guard is Post-RC1.
- (round-21-leftovers build, 2026-12-07) @aurelia/fetch-client keeps the container of the first component that resolved `IHttpClient` (fixture `user-detail`), so that instance is always "still in memory". Framework behaviour; the leak e2e creates it before Start. A user-guide note is Post-RC1.
- (leak-check-recheck build, 2026-12-07) Under parallel load (4 workers) the Aurelia 1 route round trip of Check for leaks still reports 2-5 in 100 removed components with no reason; they stay through 25 rounds and 15 s of waits and go only in a memory-reducing collection (heap snapshot). Documented in the guide as a limit; the suite runs on one worker. If a later Chrome offers a memory-reducing collection without `chrome.debugger`, use it in `LEAK_FINISH`.
- (store-listing-and-privacy build, 2026-12-08) `host_permissions` stay `file:///*`, `http://*/*`, `https://*/*`. The content scripts already match `<all_urls>`; the explicit hosts serve the source-map and workspace-file reads from the inspected page and the IDE request on localhost. Narrowing them (for example to localhost plus optional host permissions asked per site) needs an ASK USER and a check that Open in Sources still finds sources on other hosts.

## Deferred long-term

Not offered in a round plan unless the user asks for it again.

1. **Copy as Markdown** [round 15 draft item 6 `network-and-markdown`, round-16 candidate 1]. "Copy as Markdown" for the inspector, a Profiler activity (slow interactions included) and a Timeline row. S. Deferred "for a long time" by the user on 2026-12-07. "Show in Network" was dropped earlier: `chrome.devtools.panels.openResource` opens Sources only and `chrome.devtools.network` cannot reveal a request (checked 2026-12-06).
