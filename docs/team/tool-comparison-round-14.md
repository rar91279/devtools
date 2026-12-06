# Tool comparison for round 14

Owner: Project Owner. Status: input for round 14, 2026-12-06.
Trigger: the user asked to compare AureliaDevTools with other tools and collect verdicts as input for round 14. The user also asked for one researcher to collect criticism of the existing tools and merge the pain points.
Method: six read-only research passes, one per tool group (React; Vue; Angular and Ember; Svelte, Solid, Lit, Qwik and Preact; state tools; Chrome DevTools built-ins), plus one pass over complaints (GitHub issues, store reviews, forum threads). Each pass compared the current (2026) state of the tools, from changelogs, docs and release notes, with `docs/user-guide.md`, `roadmap.md`, `backlog.md`, `design-constraints.md` and the screenshots in `docs/antora`. Ideas already in `competitive-research.md` (round 3) are repeated only where the verdict changed or new evidence raises their value. Rules: no new extension dependency and no `chrome.debugger`; ideas that need them are marked "not possible".

"next #<n>" is the deferred round 3 list in `backlog.md`, "round-14 #<n>" the round-14 candidate list, "round-11 #<n>" the round-11 candidate list.

## Scorecard

Columns: **React** = React DevTools 7.x (8.0 announced), Performance Tracks, React Scan, why-did-you-render. **Vue** = Vue DevTools 8.x and 9.0 RC. **Ang/Ember** = Angular DevTools 1.15-1.17, Ember Inspector 4.14-4.17. **Others** = Svelte, Solid, Lit, Qwik, Preact devtools. **State** = Redux DevTools, Pinia, NgRx toolkit, MobX, Zustand, TanStack Query/Router. **Chrome** = Chrome DevTools built-ins (152-156). A dash means the area was not compared for that group.

| Area | React | Vue | Ang/Ember | Others | State | Chrome |
|---|---|---|---|---|---|---|
| Setup, production builds | ahead | - | ahead | ahead | ahead | - |
| Component tree | ahead | equal | behind (noise) | ahead | - | ahead (Elements) |
| Selection after reload | behind | missing | - | - | - | - |
| Tree search | - | behind | - | - | - | - |
| Value editing (nested, store leaf) | behind | behind | equal | behind | behind | - |
| Why did this update | ahead | - | - | - | - | - |
| Update highlight (rate, colour) | behind | - | - | - | - | - |
| Slow interactions (INP) | missing | - | - | - | - | missing |
| Profiler | ahead | ahead | ahead (depth), behind (overview) | ahead | - | ahead |
| Performance panel track | behind | - | - | - | - | equal |
| Async waiting, forced states | behind | - | - | - | missing | - |
| Owner ("declared in") | missing | - | - | - | - | - |
| Reactivity | ahead | equal | ahead | equal | ahead | - |
| Router | - | ahead | ahead | ahead | ahead | - |
| Store log and time travel | - | ahead | ahead | behind (state history) | equal | - |
| Store pause, secrets, persist | - | - | - | - | missing | - |
| Errors and warnings | behind | - | missing (warnings) | equal | - | ahead |
| Editor links | equal | ahead | ahead | behind (in-page locator) | ahead (trace) | ahead |
| Overview, versions | - | behind | behind | behind | - | - |
| Command palette | - | missing | - | - | - | - |
| Console | - | - | equal | ahead | - | equal |
| DI, Messaging, Memory | - | ahead | ahead / equal (DI) | - | - | ahead (Memory) |
| Network link from requests | - | - | - | - | - | behind |
| Plugin API | - | behind | - | - | - | - |
| Iframes, several apps | - | ahead | - | - | - | - |
| AI agents | - | - | missing | missing | - | missing |
| Browsers other than Chrome | - | - | behind | behind | - | - |

## Where we are ahead (keep and protect)

- **No setup, works on production builds.** Every rival needs something: a dev build (Angular, Lit), an import (Preact, Solid), a Vite plugin (Svelte 5, Qwik, Vue open-in-editor), or store wiring (Redux, Zustand, NgRx, TanStack). Keep the e2e on the production build so this never regresses, and say it first in the user guide.
- **Profiler with async waiting and requests.** No rival shows hatched waiting time, requests with the hook that started them, and router hooks. React 8.0 drops its own timeline for Performance tracks, so keep both our Profiler and our track.
- **Named update reasons.** "input.value ← user.name" beats React's "Hook 7 changed", a long-standing complaint that made people install why-did-you-render and react-jitter.
- **Reactivity chains across components.** Angular's signal graph and Vue's graph stay inside one component; MobX's extension has not been updated since Dec 2024.
- **Router tab.** Check match, history with redirects, hooks with editor links, no build plugin.
- **Store tab, Messaging, Memory with leak check, DI.** Neither Vue, Angular nor Ember has an app-wide timeline, a message bus view or a leak check with reasons.
- **Editor links.** Vue 9 needs Vite 8.3 and `@vitejs/devtools`; Ember got editor links only in April 2026; Angular has Sources only. We also take over DevTools' own links.
- **Iframes.** Vue added frame support only in 9.0 (pre-release); React's iframe issue is still open.
- **Plain words, native look.** Rivals use their own branded look and icon-only buttons; our screenshots look like DevTools.
- **Bounded transport.** Snapshot caps and the 64 KB store push limit avoid React's "Message length exceeded" class of bugs.

## Ideas (merged)

| Idea | Seen in | Aurelia mapping | Value | Effort | Backlog ref | Possible |
|---|---|---|---|---|---|---|
| Restore the selection after a reload | React, Vue 9 | Store the path of definition names with sibling index (`app > nav-bar > user-card[2]`) per tab; after reload select the best match, else the deepest ancestor, with a line "Selected user-card again after reload". v1 and v2 | high | S | new | yes |
| Starred components | Vue 9 | Star in the inspector header, per origin in `chrome.storage`; mark in the tree, `is:starred` filter | med | S | new | yes |
| Deep editing, also Store leaves | React, Vue, Preact, Pinia, TanStack, old Aurelia inspector | Path writes through the parent object; array methods so observers fire; "Add item"/"Delete" in More actions; a Store leaf edit goes through the time-travel path as an `@edit` row. v1 and v2 | high | M | next #9 | yes |
| Slow interactions | React Scan, React Perf Tracks, Chrome Live metrics/INP | Page `PerformanceObserver` `event` (Event Timing) and `long-animation-frame`; "Slow interactions (n)" in the Profiler with input delay, processing, presentation, the components that updated and LAF script attribution. v1 and v2 | high | M | round-14 #5, extended | yes |
| Update outline coloured by rate, "Most updated" sort | React Scan | Outline colour from existing tokens by updates per second, label "counter ×12/s"; sort by ×N in the toolbar. v2 | high | S | new | yes |
| Off-by-default captures offer themselves in place | React (opt-in "why did this render" complaint) | Collapsed Updates section with "Track updates is off." and a button; Record origins in place; empty Performance hint in the Profiler | med | S | round-11 #2, new for Updates | yes |
| "Components only" view switch, Expand all, Collapse all | Angular, Ember 4.14 | Toolbar switch that turns on the three existing Hide settings; visible Expand/Collapse buttons instead of the hidden `*` key. v1 and v2 | high | S | new (near next #28, round-11 #3) | yes |
| Aurelia warnings collected | Ember Deprecations, Svelte Error Dashboard, React warning counts | While DevTools is open, keep `console.warn` lines with `[DEV:aurelia]` or an AUR code (v1: aurelia-logging WARN); group with counts, first app frame, component when known; Timeline layer and a yellow badge. Production builds print none, say so | high | M | new | yes |
| What an activating component waits for | React 7 "suspended by" | "loading() waits for GET /users/1.json (1.9 s)" from the Profiler's request attribution, only while something activates. v2 first | high | M | new (extends next #1) | yes |
| Force pending/resolved/rejected, toggle `if` | React Suspense/error toggles, TanStack Query | Visible buttons on promise and `if` rows with Restore. v2; v1 `if` only | med-high | S-M | next #6 | yes |
| "Declared in <component>" | React owners, Owner Stacks | For au-slot, au-compose and viewport content; spike first | med | M | next #25 | yes |
| Activity duration bars, commit strip | Angular profiler bar chart, React commit bars | Thin bar behind each Activities row, solid and hatched, scaled to the longest | med | S | new (near next #22) | yes |
| Compare two profiles, duration threshold | React | As listed | med | M / S | round-14 #1, next #22 | yes |
| Performance track: Hooks, Requests, Updates spans and route markers | React Perf Tracks, Chrome extensibility | Extra tracks; navigations as `performance.mark` with `dataType: 'marker'` so every track shows the route change; "Update during activation" like React's cascading update | med | M | round-14 #3 | yes |
| Show in Network from a Profiler request | Chrome Network initiators | `panels.openResource(url)` falls back to the Network log; spike first; plain message when the request is gone | high | S | new | yes |
| Store: Pause/Resume | Redux pause | Same button and words as Messaging; hook skips copy and diff while paused | med | S | new | yes |
| Store: size guard | Redux (top complaint: freezes on large state) | Byte budget from the JSON length already computed; keep fewer states, "Too large to compare", say so in the log | med-high | S | new | yes |
| Hide secrets | Redux sanitizers, NgRx `withMapper` | Settings regex (default `password|token|secret|authorization`); value shows "hidden" with Show; replaced in Export, Copy JSON and saved profiles | med | S | new | yes |
| Keep the Store log across reloads | Redux persist | Read-only rows below a "page reload" divider | med | M | next #17 | yes |
| Changes Timeline layer | Svelte State Timeline, Vue Pinia timeline | Watched properties (Log changes, Pause on change) also write a row; also on Services State rows | med | S | next #4 | yes |
| Picker shows the source, Shift+click opens the editor, arrow keys | Svelte inspector, Lit source overlay, Vue inspector | Label "user-card · src/components/user-card.ts", hint line names Shift+click; Up/Down parent/child. v2 | high | M | next #29, extended | yes |
| Search qualifiers | Vue 9 | `-term`, `is:attribute`, `is:activating`, `has:errors`, `is:updated`, `is:starred`; help in the empty state | med | S | new (near next #28) | yes |
| Command palette | Vue | Visible "Go to…" button plus a key the user picks | med | M | next #24 (ASK USER) | yes |
| Overview in the empty inspector | Vue, Svelte, Angular, Ember | Version, roots, counts, router kind, store, plugins, packages found, source maps found; each line links to its tab | med | S-M | next #19 | yes |
| Copy as Markdown (summary for an issue or an agent) | Chrome AI "Copy to coding agent", Svelte/Lit MCP | Inspector More actions, Profiler activity, Timeline selection; reuses Copy as JSON | med | S | new | yes |
| Plugin Timeline layers and trees | Vue plugin API | `timeline(layer, …)` through the existing CustomEvent; later trees and editable rows | med | M | plugin-api-v2 leftovers | yes |
| Console custom formatters | Chrome `devtoolsFormatters` | Aurelia controllers and view models by name while DevTools is open; hint in Settings | med | M | new | yes |
| `console.createTask` around the task queue | Chrome async stacks | Spike: wrap the v2 task queue while DevTools is open so paused stacks show where a task was queued | med | M | new | yes, if reachable |
| Filter in Reactivity, "observed" badge, "not observed yet" getters | Angular signal graph, Ember T icon, Vue 9 | Small additions to existing sections | low | S | new | yes |
| Services: path to root and "where does this resolve" | Angular injector tree | Mark the parent chain; walk registrations without `get` | low | S | next #12 | yes |
| Name-regex hide rules | React filters | As listed | low | S | next #28 | yes |
| `/` focuses Find, "Go to this route" | Solid, Angular | Small shortcuts with visible equivalents | low | S | next #23, new | yes |
| Popup says where the panel is | Solid popup, React/Vue "tab missing" complaints | "Open DevTools (F12) > Aurelia tab (may be under >>) or Elements > Aurelia pane"; while open "Inspecting: Aurelia 2, 3 frames" | med | S | new | yes |
| Copy as test, Recorder tip | Redux test, Chrome Recorder | Snippet from kept JSON; docs tip only | low | S | next #27, new | yes |
| Tree loads by depth on expand | Vue 9 | Measure on a 10K fixture first | med | M | new | yes |
| Sources sidebar pane | React 7 | Waits for the "eval while paused" spike | low | M | round-8 #8 | yes |
| AI agent tools (MCP, Chrome tool discovery) | Angular, Svelte, Lit, Chrome DevTools for agents | Needs a dev-server plugin, a native host or a pre-hook at page start | med | M | new | **not possible** |

## Pain points of existing tools

Merged from the criticism pass and the six tool passes. Pain points we share are candidates next to the ideas.

| Pain | Tools | How common | Our status | Remedy |
|---|---|---|---|---|
| Cannot install: delisted, flagged, manual install only | old Aurelia inspectors (pulled 2021 and 2025), Svelte | very common | we have it too | Owner decision on the store (project rule: local only). Until then a prebuilt zip, so users need no Bun or Node; keep permissions minimal and documented |
| Extension breaks or slows unrelated sites | Angular, Redux, React | common | partly | The pre-hook runs on every site and frame and leaves a permanent `Object.prototype.eventLookup` setter and a `__REDUX_DEVTOOLS_EXTENSION__` proxy on non-Aurelia pages. Tear both down when no Aurelia appears a few seconds after load (late detection stays on the existing events), or a setting "Early page hook on: all sites / localhost only". E2E on a plain page with a Redux-connecting store |
| DevTools slows the app, freezes, leaks memory | Vue, React, Redux, Ember, Angular | very common | partly | Caps exist everywhere except the Store tap: a full JSON copy per dispatch, up to 500 kept, no byte cap. Byte budget, "state not kept" on old rows, perf e2e (500 dispatches on 1 MB state) |
| Tool breaks after a framework or browser update | Ember, React, Vue, old Aurelia inspector | very common | partly | Run the e2e suite against the latest Aurelia 2 release and the next tag as a separate install, track the result per round |
| Tab missing or "not detected"; fix is reload or restart | React, Vue, Ember, old Aurelia inspector | very common | partly | Notices exist; the popup does not say where the panel is (see Popup idea) |
| Only one browser supported | Angular, Vue, React, Redux, old Aurelia inspector | very common | we have it too | Firefox stays out of scope; check that the unpacked build loads in Edge and say so in Install |
| Strict CSP pages | React | occasional | unknown | Evaluate and console refs use `new Function` in the page. Add a CSP fixture variant; on failure say "This page's Content Security Policy blocks Evaluate" |
| Broad permissions, privacy worries | React, old Aurelia inspector | occasional | partly | A "Permissions" section in the guide: what each content script does on non-Aurelia pages, nothing is sent anywhere |
| Tree desyncs ("Cannot add node … already in the Store") | React | very common | partly | One stress e2e: toggle a 200-item repeat and an `if` 50 times, tree count equals a fresh Refresh count |
| Recordings cannot be saved or shared | Vue, React | occasional | partly | Round 13 saves profiles; reuse the format for the Timeline buffer |
| Shown state goes stale | Redux, old Aurelia inspector, Vue | common | partly | Re-read expanded Map and Set rows on the existing 0.5 s poll tick |
| Editing is limited (nested keys, undefined) | old Aurelia inspector, React, Angular | occasional | partly | Deep editing (next #9) |
| Settings must be on before recording | React | common | we have it too | Track updates, origins and the Performance track are found only in Settings; offer them in place |
| Large apps break the data channel | React, Redux | common | we avoid it | - |
| Inspector all expanded, unreadable | Vue | common | we avoid it | - |
| Highlight updates hidden, no counts | React, Vue | common | we avoid it | - |
| "Why did this render" missing or terse | React, Angular | very common | we avoid it | - |
| Stuck highlights | Angular | occasional | we avoid it | (not checked: clearing on the DevTools-closed signal) |
| Framework profiler apart from the Performance panel | Angular, React | common | we avoid it | - |
| "Open in editor" disabled or opens the bundle | React | common | partly | Aurelia 1 has no editor link in the inspector; otherwise covered |
| Apps in iframes | React, Angular | common | we avoid it | - |
| Narrow or docked layout breaks | Vue | common | we avoid it | - |
| Unreadable in the dark theme | old Aurelia inspector, Ember | occasional | we avoid it | - |
| Repeated elements show no context | old Aurelia inspector, Vue | occasional | partly | Scope chain (next #8) |
| Hard to get a value into the Console | old Aurelia inspector, Ember | occasional | we avoid it | - |
| No DI view | Angular | occasional | partly | Aurelia 1 container details are missing |
| Needs build-time setup | Solid, Svelte, Vue Vite plugin | common | we avoid it | - |
| Production builds not detected or unreadable | Angular, Vue, React | common | partly | Detection works; minified names are marked |

## Round 14 proposal

Top six by user value per effort, all possible, shared pain points first. None repeats round 13 (`round-12-leftovers`, `jetbrains-ide-pick`, `aurelia1-navigation-rows`, `aurelia1-profiler`, `aurelia1-memory-and-leaks`, `profile-export-import`).

1. **`quiet-on-other-sites` (M).** Tear down the `eventLookup` setter and the Redux shim on pages without Aurelia, plus a Permissions section in the guide. Why: "breaks other sites" is how other extensions lose users and store reviews; we have the same risk on every page. Needs pre-hook bytes, which rounds 10-13 forbade: ASK USER.
2. **`store-budget-and-pause` (S).** Byte budget for kept Store states with "Too large to compare", and Pause/Resume as in Messaging. Why: freezing on large state is the top Redux complaint and our Store tap is the one buffer without a byte cap.
3. **`compat-checks` (M).** E2E against the latest Aurelia 2 release and the next tag, a strict-CSP fixture variant with a plain message for Evaluate, and one tree stress test. Why: "broke after an update" is very common across all tools, and the old Aurelia inspector died of it; CSP behaviour is unknown today.
4. **`keep-selection-on-reload` (S).** Restore the selected component after a reload or HMR by name path. Why: React and Vue both do it; today every reload sends the user back to search.
5. **`deep-editing` (M).** Nested keys, array items, add and delete, and Store leaves through the time-travel path. Why: named by React, Vue, Preact, Pinia, TanStack users and the old Aurelia inspector; users hit it as soon as they open an object. Backlog next #9.
6. **`slow-interactions` (M).** Event Timing and Long Animation Frames in the Profiler, "Slow interactions (n)" with the components that updated. Why: React Scan's best-liked feature and Chrome's INP focus; it folds in round-14 #5.

Next in line: Components-only switch with Expand/Collapse all (S), offering off-by-default captures in place (S, round-11 #2), Aurelia warnings (M), update outline by rate (S), Show in Network (S, after a spike), Copy as Markdown (S), popup text (S), compare two profiles (round-14 #1).

## Rejected / not possible

- **MCP server or Chrome "DevTools for agents" tool registration.** Not possible: needs a dev-server plugin, a native-messaging host or a hook running at page start without DevTools. Candidate for Aurelia core or an opt-in npm package; Copy as Markdown covers most of the value.
- **Module graph, build analysis, asset explorer.** Not possible: needs a build plugin. Vue 9 is dropping its Assets tab anyway.
- **Firefox port.** Stays out of scope (`deferred-analysis.md`): no `setOpenResourceHandler`, no Performance custom tracks.
- **Query cache view.** Aurelia's fetch clients do not cache; nothing to show.
- **Store lock, skip and reorder.** Lock changes app behaviour; skip and reorder were rejected in round 3 (replaying reducers is fragile).
- **Copying Vue's in-page overlay.** Vue 9 is moving away from it; our hold-key locator stays off by default (next #29).
- **Rebuilding a flame chart in the Profiler.** The Performance track covers it.
- **Store release.** Not decided here: the project is local only until the owner says otherwise.

## Sources

React
- https://github.com/facebook/react/blob/main/packages/react-devtools/CHANGELOG.md
- https://react.dev/reference/dev-tools/react-performance-tracks
- https://thisweekinreact.com/newsletter/296
- https://github.com/facebook/react/pull/17068 , https://github.com/facebook/react/issues/20998
- https://github.com/aidenybai/react-scan , https://bestofjs.org/projects/react-scan
- https://www.pkgpulse.com/guides/react-scan-vs-why-did-you-render-vs-million-lint-react-2026
- https://socket.dev/npm/package/react-jitter , https://github.com/welldone-software/why-did-you-render

Vue
- https://devtools.vuejs.org/getting-started/features , https://devtools.vuejs.org/guide/vite-plugin , https://devtools.vuejs.org/guide/devtools-perf
- https://github.com/vuejs/devtools/releases , https://newreleases.io/project/github/vuejs/devtools/release/v9.0.0-beta.0 , https://newreleases.io/project/github/vuejs/devtools/release/v8.1.2
- https://devtools-v6.vuejs.org/guide/faq , https://github.com/vuejs/devtools/discussions/1702 , https://github.com/vuejs/devtools/issues/997

Angular and Ember
- https://angular.dev/tools/devtools , https://angular.dev/tools/devtools/component , https://angular.dev/tools/devtools/profiler , https://angular.dev/tools/devtools/signals , https://angular.dev/tools/devtools/router , https://angular.dev/tools/devtools/injectors
- https://chromewebstore.google.com/detail/ienfalfjdbdpebioblfackkekamfmbnh/reviews
- https://guides.emberjs.com/release/ember-inspector/ (component-tree, deprecations, render-performance, routes, object-inspector, promises)
- https://github.com/emberjs/ember-inspector/blob/main/CHANGELOG.md
- https://developer.chrome.com/blog/devtools-for-agents-3p-tools

Svelte, Solid, Lit, Qwik, Preact
- https://github.com/sveltejs/svelte-devtools , https://github.com/sveltejs/vite-devtools-svelte , https://cdn.jsdelivr.net/npm/vite-devtools-svelte@0.3.0/README.md
- https://github.com/sveltejs/vite-plugin-svelte/blob/main/docs/inspector.md
- https://github.com/thetarnav/solid-devtools , https://raw.githubusercontent.com/thetarnav/solid-devtools/main/extension/CHANGELOG.md
- https://github.com/preactjs/preact-devtools/blob/main/CHANGELOG.md
- https://addons.mozilla.org/firefox/addon/lit-inspector/ , https://jsr.io/@oddsquad/vite-plugin-lit@0.29.0
- https://www.npmjs.com/package/@qwik.dev/devtools
- https://chromewebstore.google.com/detail/svelte-devtools/kfidecgcdjjfpeckbblhmfkhmlgecoff/reviews

State tools
- https://github.com/reduxjs/redux-devtools/blob/main/extension/docs/API/Arguments.md , https://github.com/reduxjs/redux-devtools/issues/643 , https://github.com/zalmoxisus/redux-devtools-extension/issues/314
- https://zustand.docs.pmnd.rs/middlewares/devtools , https://ngrx-toolkit.angulararchitects.io/docs/with-devtools
- https://tanstack.com/query/latest/docs/framework/react/devtools , https://tanstack.com/devtools/latest
- https://github.com/mobxjs/mobx-react-devtools , https://github.com/vuejs/devtools/issues/723 , https://github.com/nuxt/devtools/issues/823

Chrome DevTools
- https://developer.chrome.com/docs/devtools/performance/extension
- https://developer.chrome.com/blog/new-in-devtools-152 , https://developer.chrome.com/blog/new-in-devtools-149 , https://developer.chrome.com/blog/new-in-devtools-145 , https://developer.chrome.com/blog/new-in-devtools-november-2026/
- https://developer.chrome.com/blog/devtools-for-agents-v1
- https://developer.chrome.com/docs/extensions/reference/api/devtools/panels , https://developer.chrome.com/docs/extensions/reference/api/devtools/recorder

Criticism
- https://discourse.aurelia.io/t/aurelia-inspector-for-chrome-has-disappeared/4042 , https://discourse.aurelia.io/t/aurelia-2-devtools-no-longer-available/6364 , https://github.com/aurelia/inspector/issues
- https://github.com/facebook/react/issues/19002 , /19175 , /25415 , /26465 , /25884 , /21636 , /32852 , /18945 , /32771 , /25843 , /16437 , /19778 , /16968
- https://github.com/vuejs/devtools/issues/652 , /660 , /786 , /855 , /881 , /1068 , /923 ; https://github.com/vuejs/vue-devtools/issues/1875
- https://github.com/angular/angular/issues/55854 , /49518 , /44945 , /52889 , /45748
- https://github.com/emberjs/ember-inspector/issues/2107 , /690 , /1066 , /1797 , /524
- https://github.com/reduxjs/redux-devtools/issues/1081 , /500
- AMO review pages (score 1) for Vue.js devtools, Redux DevTools, React DevTools and Angular DevTools
