# Aurelia DevTools, grilled a fourth time

28 December 2026, build 6980a6a3 (2.0.0-rc.4 plus one fix). Nothing in the repository was changed.

**How it was done.** Four critics judged our tool as people who normally use React, Vue, Angular or a small framework. They had pictures of the running extension, the source and the guide, and did not know the earlier reviews. A checker tested every point in the running build or in the code. A UX expert and a DevEx expert argued each one. I decided. I was the only one who knew the earlier decisions.

**The critics are roles played by AI agents, not real users.** The quotes are their words. Complaints of real users are only in section 3, with links. Nobody ran the other tools.

**Words used here.** Effort: **S** small, **M** medium, **L** large. "Hook" is the script we put into the page. Its files are full: `hook.js` has 118 of 260,000 bytes left, `hook-plugins.js` 134 of 20,000, `hook-agents.js` 28 of 30,000. The limits are never raised. "Panel only" means that no hook byte is needed. Letters such as R1 are the numbers of the critics' points: R React, V Vue, A Angular, S small tools. Pictures such as `job6-stopped.png` are in the folder `shots` next to this report; names with `verify/` are in `verify/shots`.

"The last review" is `docs/team/framework-users-review-2026-12-27b.md`. Its accepted points were built in round 99.

## 1. The verdict

1. All four critics would stay with our tool, as in every review before.
2. Round 99 worked: three of the ten everyday jobs got one step shorter, exactly the ones we foretold, and nobody found a wrong number in the Profiler or a wrong line in Aurelia 2 code.
3. We were wrong in one thing that matters: we said "failures are shown" when Open in editor does not work, but in most tabs a failure is silent.
4. I accept 12 groups; eleven are mostly small work in the panel, and the twelfth, with two of the best wishes, has no room in the hook today.
5. For finding a component, editing a value, the reason for a redirect and the leak check the extension is good enough, and much of what is left is wording and taste.

## 2. What each critic said

### The React user

> "One from what? That click is the one I repeated the bug for, and it is the only one without '0 → 1'."

> "Once the mark appears on normal code I stop looking at it, and then I miss the one that matters." (the dotted underline)

> "Every warning logged this way gets the same useless address." (Aurelia 1)

**Final verdict:** "For components I would not switch back: the cause with its method, the not-observed explanation and pause on change answer 'why' better than React DevTools does. For state history I would still miss Redux DevTools, because stepping, comparing two actions and skipping one are slower here or not possible. Fix the missing old value on the first update, give the jump a key and clean up the Aurelia 1 store and warning sources, and I have little left to complain about."

### The Vue user

> "I press Editor and the panel does not move. Did it work? [...] I click three times."

> "For 'about' there is nothing left to fill in, so what am I confirming?" (Use in Navigate)

> "The one row in red is the one that does not tell me where to look."

**Final verdict:** "No, I would not switch back for debugging: for why a value changed, why a view is stale, why I was redirected and what is slow, this gives me answers in words where the Vue docs offer me state, a graph and a timeline. I would still miss clicking a route to go there, an editor button that needs no setup, and component and store events on the Timeline. Fix the missing old value on the first update and the route detour first, because I hit those every day."

### The Angular user

> "In every profiler I have used, total includes the children. [...] I sort by Total and rule out the wrong component."

> "My app is services injecting services injecting services. [...] That is the half of the graph I came for."

> "That is not a shortcut, it is a lottery, so I stopped using it." (Alt+Enter)

**Final verdict:** "No, I would not switch back: finding who changed a value, why a view stays stale and which guard redirected me is faster here than in Angular DevTools. I would still miss Angular's injector resolution path and a signal graph that sits beside the tree with watch and breakpoint on each node. Fix service-to-service injection, the Ranked 'Total' and the errors without a component first, because those three send a large-app developer to the wrong place or back to searching the code."

### The user of small tools (Svelte, Solid, Ember, Preact, Lit, Qwik)

> "The best thing here is a section title that tells me '1 not observed'. It works on the toy component whose only field is broken."

> "Nothing in that name says it answers 'who wrote this'." (Log changes to console)

> "One quote character of value, two full words of commentary." (Sources pane)

**Final verdict:** "No, I would not switch back: for 'who changed it', 'why did it update' and 'why did the route not open' this answers questions that my old tools leave open. But I would keep missing the click from the page straight into my editor, which Svelte and Qwik do with one key and no setup. Fix the disappearing 'not observed' mark first, then let the Timeline and Updates know what already happened, and take tabs and wording away before you add anything."

### Where we were plainly wrong

- **A failed Editor click is silent.** The last review refused a visible message with the words "failures are shown". That is true in the inspector and in Router. The checker set an address where nobody listens and pressed Editor in Problems: nothing on the screen (`verify/problems-editor-failed.png`). Timeline, Store, Services, Messaging and Profiler also throw the answer away.
- **The best answer covers the easy case only.** Reactivity lists fields that Aurelia does not observe only when the component has no working binding at all (`inspector-view.ts`, `unobserved`). On `app` nine names are underlined, and the open section lists 21 rows and none of the nine.
- **The mark is on healthy code.** `parity` is written by the child on purpose and is still underlined (`v2-components-selected.png`).
- **"Total" is the wrong word.** Round 99 made the number right. `app` now shows 5.1 ms in Ranked and 186 ms in the Waterfall, and no tooltip in Ranked says that children are left out.
- **One click still has more than one name.** Round 99 gave Store, Messaging and Updates the same words and forgot the details of the Timeline: "Caused by click button.increment", for a row that is called "click → increment()" (`v2-timeline-selected-message.png`).
- **Problems leaves something out without saying so.** Aurelia's own warnings are missing while the Timeline does not record. The note that says it shows only behind a button, and that button is not there when all listed problems are errors.
- **Overview says "Plugins: Dialogs"** when the app has two, and the missing one is the app's own (`v2-overview-plugins.png`, `v2-plugins-first-open.png`).

### Where the critics, or our experts, were wrong or went too far

- **"Dim an `if` that renders nothing"** (DevEx expert). The tree does not know it. In `v2-dialog-selected.png` `if pluginsOn` is true and has no rows below it. The mark would lie. The last review found the same.
- **"Names are the only filter in the Waterfall"** (R4). The chips above it hide whole kinds of rows. And `>20` would show only the two long bars here, because the time is spread over 30 calls of 5 to 12 ms.
- **"On Aurelia 1 the row does not say whose handler it was"** (R9). The critic compared two different buttons. A click in `app` reads `click → app.increment()` on both versions.
- **"The app line of an Aurelia 1 warning is unknown"** (R3). It is in the details of the same row. The comparison with Aurelia 2 was also unfair: that test page calls `console.warn` itself.
- **"Created cannot be told from does not apply"** (A11). A shared service that is not created says "no".
- **"The graph is a dead end"** (A10). Its button Show row leads to the row with both watch entries.
- **"I had to compare timestamps"** (V9). The cause is a link to its row.
- **"Go must be clicked after Use in Navigate"** (V3). Enter does it.

## 3. The other tools today

I read the versions on npm and the state and reactions of the issues with a number in brackets again on 28 December 2026. The number is the count of reactions. Other statements come from the critics, with their source.

### React DevTools 8.0.1, 14 December 2026

- **State:** 8.0.0 of 8 September turned the Suspense tab on by default, removed the Timeline profiler tab in favour of Chrome's Performance panel, and added search in a commit and hotkeys for profiling ([changelog](https://raw.githubusercontent.com/react/react/main/packages/react-devtools/CHANGELOG.md)).
- **Loved:** it says why a component rendered ([source](https://github.com/react/react/blob/main/packages/react-devtools-shared/src/devtools/views/Profiler/WhatChanged.js)). Short commits can be hidden ([source](https://github.com/react/react/blob/main/packages/react-devtools-shared/src/devtools/views/Settings/ProfilerSettings.js)).
- **Hated:** the crash "Cannot remove node" ([#33738](https://github.com/react/react/issues/33738), 74). "Message length exceeded" while profiling ([#25415](https://github.com/react/react/issues/25415), 32). Hook parsing fails with Next.js ([#25427](https://github.com/react/react/issues/25427), 25). No hotkey for the picker ([#17298](https://github.com/react/react/issues/17298), 20). 8.0.0 freezes on missing source maps ([#37649](https://github.com/react/react/issues/37649), 7) and lost the selection on navigation ([#38463](https://github.com/react/react/issues/38463)). The changelog of 8.0.1 names a fix for navigations inside one document.

### Redux DevTools: extension 3.2.12, 17 October 2026

- **State:** mostly maintenance ([releases](https://github.com/reduxjs/redux-devtools/releases)). The npm package `@redux-devtools/extension` is at [4.0.1](https://www.npmjs.com/package/@redux-devtools/extension).
- **Loved:** Jump and Skip on the row under the mouse ([source](https://github.com/reduxjs/redux-devtools/blob/main/packages/redux-devtools-inspector-monitor/src/ActionListRow.tsx)). Shift+click compares a range ([source](https://github.com/reduxjs/redux-devtools/blob/main/packages/redux-devtools-inspector-monitor/src/DevtoolsInspector.tsx)). A slider with play and step ([README](https://github.com/reduxjs/redux-devtools/blob/main/packages/redux-devtools-slider-monitor/README.md)).
- **Hated:** no help with selectors ([#352](https://github.com/reduxjs/redux-devtools/issues/352), 37). A store cannot be removed ([#366](https://github.com/reduxjs/redux-devtools/issues/366), 28). No store size ([#341](https://github.com/reduxjs/redux-devtools/issues/341), 22). Does not follow the newest state ([#1081](https://github.com/reduxjs/redux-devtools/issues/1081), 17). No direct edit ([#1238](https://github.com/reduxjs/redux-devtools/issues/1238), 13). No search ([#989](https://github.com/reduxjs/redux-devtools/issues/989), 12). Hangs ([#452](https://github.com/reduxjs/redux-devtools/issues/452), 10).

### TanStack: devtools 0.17.2, react-devtools 0.10.17, 17 December 2026

- **Loved:** one panel in the page for several libraries, no browser extension ([Query docs](https://tanstack.com/query/latest/docs/framework/react/devtools)).
- **Hated:** trouble with the Cloudflare plugin for Vite ([#375](https://github.com/TanStack/devtools/issues/375), 5). Click-to-source hangs ([#451](https://github.com/TanStack/devtools/issues/451), 4).

### Vue DevTools: 8.2.1 stable, 9.0.0-rc.6 of 11 December 2026

- **State:** version 9 is a rewrite and needs Vite 8.3 or newer ([release](https://github.com/vuejs/devtools/releases/tag/v9.0.0-beta.0)).
- **Loved:** one click on a route without parameters goes there; with parameters a small form asks for them ([source](https://github.com/vuejs/devtools/blob/main/packages/client/src/pages/pages.vue)). The Vite plugin opens the editor that is running; `LAUNCH_EDITOR` chooses another ([docs](https://devtools.vuejs.org/getting-started/open-in-editor)). The timeline has layers for component events and plugins ([source](https://github.com/vuejs/devtools/blob/main/packages/client/src/pages/timeline.vue)).
- **Hated:** the Vue tab is missing ([#652](https://github.com/vuejs/devtools/issues/652), 18 and 48 comments). The picker also presses the page's button ([#1177](https://github.com/vuejs/devtools/issues/1177)). It gets slower with navigation ([#1193](https://github.com/vuejs/devtools/issues/1193)). Users want to hide components ([#794](https://github.com/vuejs/devtools/issues/794), 3). The browser extension of version 9 cannot open an editor ([docs](https://devtools.vuejs.org/getting-started/open-in-editor)).

### Nuxt DevTools 4.4.0, 22 December 2026

- **Loved:** an overview with versions and counts, and pages with layout and middleware ([features](https://devtools.nuxt.com/guide/features)).
- **Hated:** no way to find unused components ([#358](https://github.com/nuxt/devtools/issues/358), 42). Pinia stores look empty ([#724](https://github.com/nuxt/devtools/issues/724), 6 and 30 comments). The critic also names the new layout of version 4 ([#1153](https://github.com/nuxt/devtools/issues/1153)); that issue is closed.

### Angular DevTools 1.23.0; NgRx Store DevTools 22.0.1

- **State:** 1.23.0 is the number in the [manifest](https://raw.githubusercontent.com/angular/angular/main/devtools/projects/shell-browser/src/manifest/manifest.chrome.json) of the main branch. The critic wrote 1.22.3. New this year: a link from Chrome's Performance panel to a component ([#68201](https://github.com/angular/angular/pull/68201)), a setting to hide `@for` and `@defer` in the tree ([#70783](https://github.com/angular/angular/pull/70783)), a property filter ([#72176](https://github.com/angular/angular/pull/72176)).
- **Loved:** the signal graph opens beside the tree and has Watch signal and Set breakpoint ([docs](https://angular.dev/tools/devtools/signals)). The injector tree shows the path to the root ([docs](https://angular.dev/tools/devtools/injectors)).
- **Hated:** no links from the profiler to the code ([#45887](https://github.com/angular/angular/issues/45887), 29 comments). Services are hard to debug ([#62743](https://github.com/angular/angular/issues/62743), 3). Framework signals flood the graph ([#65894](https://github.com/angular/angular/issues/65894), 3). No history of value changes ([#62748](https://github.com/angular/angular/issues/62748)).
- NgRx uses the Redux extension, so its likes and dislikes apply. Version from [npm](https://www.npmjs.com/package/@ngrx/store-devtools).

### Svelte, Solid, Ember, Preact, Lit, Qwik, Chrome

- **Svelte:** the old extension is deprecated ([README](https://github.com/sveltejs/svelte-devtools)); the new vite-devtools-svelte is at 0.11.1. Loved: a key and a click open the editor ([docs](https://github.com/sveltejs/vite-plugin-svelte/blob/main/docs/inspector.md)); the last 500 state changes are kept without a switch, read every 200 ms ([docs](https://sveltejs.github.io/vite-devtools-svelte/panels/timeline)). Hated: the agent server cannot be turned off ([#263](https://github.com/sveltejs/vite-devtools-svelte/issues/263), 3); Cursor does not open ([#160](https://github.com/sveltejs/vite-devtools-svelte/issues/160), 1).
- **Solid:** 0.34.5. Loved: the graph next to the components ([README](https://github.com/thetarnav/solid-devtools)). Hated: no Vite 8 ([#361](https://github.com/thetarnav/solid-devtools/issues/361), 12).
- **Ember Inspector 4.17.0,** 24 April 2026 ([releases](https://github.com/emberjs/ember-inspector/releases)). Loved: one `$E` button sends anything to the console ([guide](https://guides.emberjs.com/release/ember-inspector/object-inspector/)). Hated: no support for engines ([#632](https://github.com/emberjs/ember-inspector/issues/632), 17); no "why did this rerender" ([#1007](https://github.com/emberjs/ember-inspector/issues/1007), 4).
- **Preact:** last GitHub release 4.7.2 of April 2024 ([repository](https://github.com/preactjs/preact-devtools)). Hated: fixed widths ([#483](https://github.com/preactjs/preact-devtools/issues/483), 7).
- **Lit:** the critic found no official tool ([repository](https://github.com/lit/lit)).
- **Qwik:** Alt+click opens the source in the editor ([docs](https://next.qwik.dev/docs/guides/debugging/)). `@qwik.dev/devtools` is at 2.0.0-rc.6 ([npm](https://www.npmjs.com/package/@qwik.dev/devtools)).
- **Chrome 152:** a badge for custom elements ([notes](https://developer.chrome.com/blog/new-in-devtools-152)). Its Total time includes children ([reference](https://developer.chrome.com/docs/devtools/performance/reference)). Complaints about Chrome itself were not researched.

## 4. The everyday jobs

**Our numbers were driven** on Aurelia 2, from a fresh browser with the panel on Overview. As in the earlier reviews they count clicks in DevTools plus the click that picks an element. The click that causes the problem is left out.

**Their numbers are estimates.** The way is documented at the link, the number is not. Where I took over an estimate of the last review, nothing pointed to a change.

| Job | Ours, driven | Theirs: way documented, **number estimated** | Better |
|---|---|---|---|
| 1. Component of an element | 2 | Angular, about 2 ([docs](https://angular.dev/tools/devtools/component)) | equal |
| 2. See and change a value | 3, type, Enter | React, about 3 ([overview](https://github.com/react/react/blob/main/packages/react-devtools/OVERVIEW.md)) | equal |
| 3. Why did the view not update | 3, the closed title already names it | Angular, about 3, then read the graph ([docs](https://angular.dev/tools/devtools/signals)) | ours; but see point 2 |
| 4. Which line changed a value | 5, ends in the row: "set from voucher.ts:16". The change must happen again | Angular: Watch signal logs changes, about 4 ([docs](https://angular.dev/tools/devtools/signals)); the docs name no line of code | ours |
| 5. Why did it render again | 4, names click and method. The first click after Turn on has no old value | React: record, stop, choose, about 4 ([source](https://github.com/react/react/blob/main/packages/react-devtools-shared/src/devtools/views/Profiler/WhatChanged.js)) | ours |
| 6. What is slow in a click | 3 for the component, 5 for the method | React: record, stop, ranked chart, about 4 ([source](https://raw.githubusercontent.com/react/react/main/packages/react-devtools-shared/src/devtools/views/Profiler/RankedChartBuilder.js)) | ours |
| 7. What did an action change, go back | 1 for the change, 3 with going back | Redux: Jump on the row, about 1 to 2 ([source](https://github.com/reduxjs/redux-devtools/blob/main/packages/redux-devtools-inspector-monitor/src/ActionListRow.tsx)) | theirs, for walking back and forth |
| 8. Why was a route not reached | 1, a sentence with the guard | Angular documents a route tree with guards ([docs](https://angular.dev/tools/devtools/router)); no history found, so no number | ours |
| 9. Find one of 522 components | 0 to 1: Ctrl+K, name, Enter | Angular, about 1 ([docs](https://angular.dev/tools/devtools/component)) | equal |
| 10. From the page to the editor | 3; Shift+click in the picker should make it 2, not driven | Svelte: a key and 1 click, needs a Vite plugin ([docs](https://github.com/sveltejs/vite-plugin-svelte/blob/main/docs/inspector.md)) | theirs |

Job 10 was driven with an editor set up before. That step is not counted, and for a new user it is the largest one.

## 5. Accepted: 12 points, best value first

Specs, guide pages and the word table in `design-constraints.md` have to follow. Points 1 to 11 are meant to work without hook bytes. If one turns out to need some, that part is dropped.

### 1. A failed Editor click says so, in every tab

- **Effort:** S. Panel only.
- **Problem:** see section 2. You click again and again and never learn that the port is wrong.
- **Change:** the shared editor code shows the failure on the left of the status bar until the next action. No tab needs its own code. The Elements pane keeps its line in the inspector. Hand-over messages, as for VS Code, use the same place for six seconds.
- **Words:** `Could not open counter.ts in your editor: <reason>`
- **Not taken:** a message for success. The last review refused it, and the editor coming to the front is the sign. See question 4.
- **Who:** V5; the checker found the silent failure. Both experts want it, with a success message too.

### 2. "Not observed" answers on every component, and only where it is true

- **Effort:** S. Panel only; the list is already there.
- **Problem:** see section 2. This is our most praised feature, and it stops on normal components.
- **Change:**
  - Open Reactivity section, below the rows, only when there are such fields: `Not observed: note, stressOn, profileCardOn`. Each name shows the sentence that exists today.
  - No underline on a field that only the view writes. It keeps its tooltip and its line in Reactivity.
- **Not taken:** a number in the closed title of every component. `app` would always say nine, and most are harmless. The review before last refused it for the same reason. Fields that nothing reads must stay marked, because a read inside a template method can only be found that way.
- **Who:** S1, R8. Both experts, with the same limits.

### 3. The Profiler names the method at once, and "Total" goes

- **Effort:** S each. Panel only.
- **Change and words:**
  - Long frame: `Most time in: price-tag, 177 ms in 30 instances, 176 ms of it in binding()`. The last part only when one step took at least half. Job 6 gets the method after 3 clicks instead of 5.
  - Column `Time` instead of `Total`. Tooltip: `Hooks and updates of this component. Without child components and event handlers.` Numbers and order stay. Including children would bring back the fault that round 99 repaired.
  - One instance: `Select in Components` (Alt+C) in the place of `Show instances`.
  - The filter of the Waterfall takes `>1` as the Timeline does. Tooltip: `Name, or >1 for rows longer than 1 ms`.
- **Who:** A2, R10, A8, R4. The method in the sentence is an idea of the DevEx expert. Both experts agree on the rest.

### 4. One name for one click, and Updates always says which property

- **Effort:** S. Panel only.
- **Change and words:**
  - Details of the Timeline: `Caused by click → counter.increment()`, as in Messaging. The link stays. The element goes into the tooltip. The row keeps `click → increment()`, because it has a Component column.
  - Interpolated attributes on Aurelia 2: `doubled in span.title: "Doubled: 2" → "Doubled: 4"`. At most two names, then `…`.
  - Closed section while tracking is on: `Updates (6)`, the number of the tree row. Nothing at zero.
  - Before the click: `Track updates is off. Turn it on, then repeat the action.`
  - The menu entry `Log changes to console` gets a tooltip: `From the next change on, the row also names the line that set the value.`
- **Not taken:** a new name for that entry; both experts proposed another one, and the words are fixed in our word table. Turning tracking on by opening the section (UX): it marks the whole tree, and DevEx is against it.
- **Who:** V9, S9, A5, R11, A12, S2, A13.

### 5. The first line of a stack is yours

- **Effort:** M. Panel only.
- **Problem:** on Aurelia 1, when the app is one bundle, a warning points at `aurelia-logging-console.js:35`, and so do Sources and Editor. "Dispatched from" starts with `Store.dispatch` (`verify/v1-store.png`). On Aurelia 2 "2 framework frames" stands above the only useful line (`v2-store-selected.png`). Part of this was already known and open in the backlog.
- **Change:**
  - Row and buttons of a warning use the first frame whose original file is not framework code: `app.js:143`. If there is none, the place is empty and the buttons are hidden.
  - A framework frame above the first app frame is folded, also when it is alone. A frame without a place that follows a framework frame joins the fold.
  - No app frame, but a known cause: only the line `click → dispatch addItem in store-panel`.
  - Payload on Aurelia 1: no `type` when it is undefined, no `pipedActions` when it holds one action.
- **Watch out:** the backlog left the frames alone because the line would jump once the source map is read. Show the place only when it is known, as line numbers do since round 99.
- **Who:** R3, R5, S6; the Aurelia 2 case from both experts.

### 6. Problems says what it leaves out

- **Effort:** S. Panel only.
- **Change:** the existing line `Aurelia warnings appear here while the Timeline records.` also stands below the list in All, only while the Timeline does not record and no warning is listed. The guide stops saying "nothing has to record" without the exception.
- **What stays:** if a warning is the only problem, the tab is still not there. Catching warnings always would need hook bytes and would make Chrome's Console point at our extension for every warning.
- **Who:** S4, the checker. Both experts chose this small version.

### 7. The value gets the room

- **Effort:** S. Panel only.
- **Messaging:** the list starts as wide as in Timeline and Problems (0.6). Today three rows read `{label: "Mai…` beside 780 px of white space (`v2-messaging-messages.png`). A width you dragged stays.
- **Sources pane:** below 260 px the words for the binding mode, `not bound` and `get` are hidden. The tooltip of the row must hold them. Today a value there is one quotation mark (`v2-sources-pane-full-devtools.png`).
- **Who:** V7, S12. Both experts.

### 8. Two facts that are missing

- **Effort:** S. Panel only.
- **Overview:** `Plugins  Cart  Dialogs`, from the list of the Plugins tab, each a link.
- **Timeline, a navigation:** `From /` above Path when the page before is in the recording. The section Payload starts closed there, because it holds only router internals (`v2-timeline-selected-navigation.png`).
- **Not taken:** own lines for parameters and query. They are in the path, and Show in Router has the rest.
- **Who:** V11, V12. Both experts; on the parameters I follow UX.

### 9. Open in editor works without setup on a Vite dev server

- **Effort:** M. Panel only.
- **Problem:** a VS Code user presses Editor and lands in settings about port 63342 (`v2-settings.png`). Vite's dev server can open the editor itself ([source](https://github.com/vitejs/vite/blob/main/packages/vite/src/node/server/index.ts), `/__open-in-editor`). We never use it.
- **Change:** a new entry in Open with: `Dev server (Vite)`. The port and the text about unsigned requests show only when JetBrains is chosen. A choice you made stays. Whether the entry is the default until you choose is question 4.
- **Words:** Vite reports no failure, so for six seconds: `Sent counter.ts:3 to the dev server. Nothing opened? Settings > Editor`
- **Test first:** which path Vite expects, and whether the panel may call it. Nobody tried.
- **Who:** V4, S7. Both experts. The question on the first click, which V4 wants, was refused twice and stays refused.

### 10. The Store opens the file it saved

- **Effort:** S. Panel only.
- **Problem:** Export writes a file, Import shows a text box and cannot open it (`verify/store-import.png`).
- **Change:** a button `Open file…` in that box fills it. If the text holds `[hidden]`, Apply is off: `Some values were hidden when this was saved. Replace [hidden] first.`
- **Also:** `Pin in log` gets a tooltip: `Shows this value after each action, as a column in the log`. This is our answer to "at which action did it go wrong" (R6), and nobody finds it. `store.adoc` says in one sentence why there is no Skip (R7).
- **Not taken:** the words Save and Load. An earlier review kept Export and Import on purpose.
- **Who:** S10; the tooltip from DevEx.

### 11. Log to console in one place, one line for Alt+Enter

- **Effort:** S. Panel only.
- **Problem:** all four critics look for Log to console in a different place each time. Your rule is one control for one action.
- **Change:** it is the first entry of the `…` menu everywhere. The button goes in Messaging (message and channel) and in the leak check. Alt+L stays. For a message this costs one click.
- **The list of shortcuts** gets one line instead of several: `Alt+Enter, any list row: same as a double-click`. The tooltip of a row says where it leads. No key changes.
- **Disagreement:** DevEx wants a button in Services instead and the menu only in Components. That would keep two places, so I follow UX.
- **Who:** R12, V8, A9, S11, A7.

### 12. Three answers that need room in the hook

- **Effort:** M together. Needs hook bytes. By benefit the first two belong near the top; they stand last because they are blocked.
- **In this order:**
  1. **An error names its component** (V6, A3). The red row in Problems and Timeline has an empty Component cell, while the row below says `app` (`v2-timeline-recorded.png`). The code that wraps an event handler already knows the component while DevTools is open and sees the error pass (`src/hook/timeline.ts`, `eventWrapper`). From reading the code this may be small enough for the 118 bytes. Nobody built it.
  2. **The first update has its old value** (R1, V1). `basket.quantity in text: 3 → 1` instead of `in text: 1` (`job4a-updates.png`). Read what the target holds before the first write, and never run a getter of the app. A function that reads a target this way exists (`resultOf` in `updates.ts`).
  3. **Aurelia 1 names the child** (R9): `value in counter-badge.count: 1`.
- **What would have to go:** no dead code is known. The only named reserve is the function with which agents read a value by its path (`valueAt`, about 530 bytes). It cannot move, because both other files are full too, so agents would lose it or something else must shrink first. I would not remove it. Merge repeated code first, measure, build in this order and stop when the room ends.
- **Who:** both experts want all three. They differ on the order: UX puts the old value first, DevEx the component.

## 6. Rejected

| Point | Raised by | Reason |
|---|---|---|
| R6 Difference between two store actions | React | A selection with a second meaning. Pin in log shows the value after every action and finds the guilty one, a range does not. UX would do it as a gesture, DevEx refuses. |
| R7 Skip an action | React | It runs the app's handlers again, with their requests, and shows a state that never existed. Large, and in the full hook. |
| V10, A6 "Components only" at the start, or hiding what renders nothing | Vue, Angular | Refused before. `if showBroken` is often the reason why something is missing. The chip is labelled and remembered. UX now wants it on, DevEx is against it; no new argument. |
| A1 Which service injects which | Angular | The complaint is right. It needs the full hook, and before every service is created the list would be incomplete and look complete. The page says so honestly. The experts' smaller idea, links from a service's state, also has to know in the page which object is a registered service. |
| A10 Watch in the graph, or fitting it at the start | Angular | Refused in every review. Show row leads to the watch, and fitting at 480 px gives text nobody can read. |
| A11 Sort Services, a dash for "does not apply" | Angular | The filter finds a name faster. The details explain the blank cell. One expert wants a dash, the other says it is noise. |
| S3 Fill the Timeline from other logs | small tools | Refused in the last review. Old rows would have no clicks and no causes and look like recorded ones. |
| S8 A key that starts the picker from the page | small tools | DevTools must be open anyway. A key on every page can take one from the app. The experts want two different ways and agree on none. |
| S13 Hide Messaging, move Resources | small tools | You decided the tab order. An empty Messaging tab is the answer to "does anybody subscribe". |
| S11 Right-click on rows of lists | small tools | You allowed it for value rows only. |
| A4 A filter in Validation | Angular | The errors stand on top. Both experts refuse it. The value is question 5. |
| S2 Track updates without asking | small tools | It costs time in every page and marks the whole tree. |

**For the backlog,** from the experts, not checked by anybody: one failing click makes two red rows in the Timeline; the title "Properties 1 watched (1)" has two numbers; the details of Ranked repeat numbers of the row; columns with only dashes in Ranked.

## 7. What we do better

- **It names the line that wrote a value, now in the row itself:** "set from voucher.ts:16" (`job4b-after.png`). In Angular a history of changes is still a wish ([#62748](https://github.com/angular/angular/issues/62748)).
- **It says why a view does not update and what to do** (`job3-reactivity.png`). Three critics say they know nothing like it in their tools.
- **Updates names the click and the method** (`job5-updates.png`). Ember users still ask for a reason ([#1007](https://github.com/emberjs/ember-inspector/issues/1007)).
- **Router names the guard as soon as the tab opens** (`job8-router-opened.png`).
- **The Profiler answers in a sentence and leads to the code** (`job6-stopped.png`, `job6-ranked-selected.png`). Links to the code are an open wish in Angular ([#45887](https://github.com/angular/angular/issues/45887)).
- **The Store** edits values, filters the state and shows its size. Redux users ask for all three ([#1238](https://github.com/reduxjs/redux-devtools/issues/1238), [#989](https://github.com/reduxjs/redux-devtools/issues/989), [#341](https://github.com/reduxjs/redux-devtools/issues/341)).
- **The leak check names the component and the reason** (`v2-memory-leak-result.png`).
- **The picker has a key and keeps the click to itself.** React ([#17298](https://github.com/react/react/issues/17298)) and Vue ([#1177](https://github.com/vuejs/devtools/issues/1177)) users miss this.
- **No package in the app,** Aurelia 1 and 2 in one tool, and an Editor button in a plain browser extension, which Vue's version 9 hides ([docs](https://devtools.vuejs.org/getting-started/open-in-editor)).

**Good enough, leave alone:** finding a component, editing a value, the reason for a redirect, the leak check, the reactivity graph, the tab order.

## 8. Compared with the last review

### Its twelve points

| Point | Today | What the critics still feel |
|---|---|---|
| 1. Ranked shows the own share | **solved** | 95 % is right now. The word "Total" misleads (point 3). |
| 2. Right line numbers | **solved** | Nobody found a wrong line. In an Aurelia 1 bundle it is the right line of the wrong file (point 5). |
| 3. Slow component to its code | **solved** | The React critic now praises it. Wish: the method one step earlier. |
| 4. The activity that froze the page | **solved** | Not mentioned again. |
| 5. Router says who redirected | **solved** | All four praise it. |
| 6. Timeline click to its handler | **solved** | The buttons are there (`v2-timeline-selected.png`). |
| 7. Quieter tree, cleaner search | **partly** | The search is praised. Two critics still see too many `if` rows. |
| 8. Small things | **partly** | The new menu in Services with one entry is criticised twice. Cursor and Windsurf were never tried. |
| 9. Whose handler it was | **solved** | Praised by three. |
| 10. Store and Messaging know the click | **partly** | They do. The Timeline details were forgotten, and framework frames stand above the answer. |
| 11. The row names the last writer | **solved** | Praised by all four, but two say that nobody will find it (point 4). |
| 12. Shift+click opens the editor | **solved, not driven** | The strip offers it (`job1-picking.png`). The next wish is to start from the page. |

Nine solved, three partly, none untouched.

### New complaints

The unobserved field on a component with working bindings, the underline on healthy fields, the word "Total", no time filter in the Profiler, the closed Updates title, the property name missing for interpolated attributes, the logger as the source of an Aurelia 1 warning, the app's own plugin missing in Overview, the navigation payload, the cut preview, the narrow Sources pane, a range or a skip in the Store, Import without a file, the Vite dev server for the editor.

### Already known before this review

- An error names its component, and `type: undefined` in the Aurelia 1 store: both were wishes in our backlog.
- Frames of a bundled library above your own: open in the backlog since round 99.
- Warnings in Problems only while recording: written in the guide and in the last review.

### Complaints that come back

- **Partly built, so rightly back:** one name for one click; Log to console in different places.
- **Refused for lack of room, still right:** the first old value.
- **Refused again:** the default of the tree, watch in the graph, services that use a service, filling the Timeline, right-click on lists.
- **Back with a better argument, so a question for you:** a key for the jump, store rows in the Timeline, going to a route, the value in Validation.

### Do complaints contradict the last review?

Yes, in five places. Here we would go in circles:

1. **Total in Ranked (A2).** The last critics were angry because a parent took the blame for its child. Today's critic wants the children included. Point 3 changes the word, not the number.
2. **Log to console in Services (A9).** The last Angular critic asked for it, we put it into a menu, and today's wants a button. Point 11 sets one place for good.
3. **A key for the jump in the Store (R2).** Two critics once called Enter a trap, and we removed it. Two reviews since then ask for a key.
4. **A mark for a false `if`.** The last review proved that the tree cannot know it. The DevEx expert proposed it again.
5. **Export and Import (S10).** Kept on purpose, criticised again. Point 10 repairs the file and leaves the words.

### Did the jobs get shorter?

| Job | Last review | Today | Better answer? |
|---|---|---|---|
| 1 Component | 2 | 2 | same |
| 2 Value | 3 | 3 | same |
| 3 Not updated | 3 | 3 | same |
| 4 Who wrote it | 6 | **5** | yes, in the row and not only in the Console |
| 5 Rendered again | 4 | 4 | yes, old and new value on the screen from the second click on |
| 6 Slow | 4, wrong component first | **3** | yes, right and in a sentence |
| 7 Store | 3 | 3 | same |
| 8 Route | 2 | **1** | yes, with the guard |
| 9 Find | 0 to 1 | 0 to 1 | same |
| 10 Editor | 3 | 3 | Shift+click should make it 2; not driven |

Three jobs got shorter, as foretold. With today's points the method in job 6 comes after 3 clicks instead of 5. The other nine stay as long as they are; the gain is in doubt saved, not in clicks. That is a sign that the tool is close to done here.

## 9. Questions for the user

Questions 1 to 3 and 5 concern things that earlier reviews refused. I do not reopen them myself.

1. **May Alt+Enter jump to a state in the Store?** Refused in the last review, because Alt+Enter never changes the page. New argument: walking through the history costs Enter, Tab, Enter, Esc for every step, and it is the one job where Redux is clearly faster. Selecting a row stays harmless, and a double-click does nothing. Both experts want it. *I would allow only this key: `Jump to state (Alt+Enter in the list)`.*
2. **May store actions be rows in the Timeline while it records?** Refused in every review, because the Store is a log itself. New arguments: an action after a request or a timer has no row at all; Show in Timeline jumps to the nearest row, which can be the wrong one; and since round 99 the panel has the action and its click, so it probably needs no hook bytes. Both experts want it. *I would do it, only if it really needs none.*
3. **May the button of a route without parameters go there at once?** On 26 December a second Go button was refused. New argument: this is the same button, `Navigate` instead of `Use in Navigate`. With a parameter it fills the field as today. A double-click also stays as it is, so nobody loses the state of the app by accident. Both experts want it. *I would do it.*
4. **May the Vite dev server be the editor until somebody chooses one?** Today it is JetBrains. The new default helps VS Code users and shows a short message on success, because Vite reports no failure. If you allow that, one for all editors would be consistent. *I would do both, after a try with your own IDE.*
5. **May Validation show the value in the place of the rule?** Refused three times. New argument: the last wishes added columns; this one replaces a column that mostly repeats the message ("Name is required." and "required"). It must fit into 134 bytes. Both experts want it. *I would do it if it fits, and otherwise never ask again.*
6. **What comes next?** *My proposal: points 1 to 8 and 10, 11 as one small round, 9 after your answer, 12 only after somebody has found the bytes.* After that I would not run a fifth review of this kind. A few real Aurelia developers would tell us more.

## 10. What nobody checked

- **The other tools were not run.** All their step numbers are estimates. I read versions, 34 issues and eight pages or source files again, not every link.
- **No real users were asked.**
- **Hook bytes.** Nobody built the three parts of point 12. That the first may fit is a guess from the code. My try to list the size of each part of the hook failed.
- **The Vite way to the editor.** The address exists in Vite's source. Nobody called it from the panel, and nobody opened JetBrains, VS Code, Cursor or Windsurf.
- **Shift+click in the picker** was seen in the strip and not driven.
- **An action after a timer or a request** has no Timeline row by the code. That case was not run.
- **Whether store rows in the Timeline need no hook bytes** is likely, not proven.
- **The jobs on Aurelia 1.** The ten jobs ran on Aurelia 2 only.
- **Real DevTools.** Everything ran headless. Tooltips, screen readers and high contrast were not seen. Much of point 4 is a tooltip.
- **Large real apps.** The largest page had 522 components.
- **Agent tools** were not judged.
