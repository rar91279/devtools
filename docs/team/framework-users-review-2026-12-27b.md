# Aurelia DevTools, grilled a third time

27 December 2026, build 7d7e51db. Nothing in the repository was changed.

**How it was done.** Four critics judged our tool as people who normally use React, Vue, Angular or a small framework (Svelte, Solid, Ember and others). They had pictures of the running extension, the source and the guide. They did not know the earlier reviews. A checker tested every point against the running build or the code. A UX expert and a DevEx expert argued each one. I decided. I was the only one who knew the earlier decisions, and I looked at pictures and code again wherever a decision depended on them.

**The critics are roles played by AI agents, not real users.** The quotes are their words. Complaints of real users are only in section 3, with links. Nobody ran the other tools.

Effort: **S** small, **M** medium, **L** large. "Hook" is the script we put into the page. `hook.js` has 1,064 of 260,000 bytes left. The planned round 99 needs up to about 750 of them for watching values, so about 300 remain. Picture names such as `job8-history.png` are in the folder `shots` next to this report.

## 1. The verdict

1. All four would stay with our tool, as in the last review.
2. They found two real faults that we had not seen: Ranked in the Profiler counts time twice and puts the wrong component first, and links from messages and errors show line numbers that are not in the file.
3. Old values, the open dialog and the hidden reason for "the view does not update" are solved: nobody complains about them any more, and all four critics now name that reason first among our strengths.
4. One everyday job got a step shorter (why was a route not reached); the others are as long as before.
5. I accept 12 groups. Eight need no room in the hook. The first three repair the Profiler and the line numbers and are worth more than the other nine together.

## 2. What each critic said

### The React user

> "One component burns 149 of 157 ms, and your profiler tells me it is '48 % of all component time'."

> "That file has 29 lines." (about `counter.ts:73`)

> "Same extension, same click, two levels of knowledge." (Updates names the click, Store does not)

**Final verdict:** "No, I would not switch back: for 'why did this not update' and 'who changed this' it beats what I had, and Store fixes things Redux DevTools users have asked for over years. But I would not trust the Profiler yet, because its percentage is wrong, the parent takes the blame for its child, and the slow component has no way to its code."

### The Vue user

> "A devtool that prints a wrong line in my own file has lied to me, and I will paste that line into a ticket before I ever click it."

> "I asked for /invoices and got /orders. I open Router and it proudly shows me orders."

> "A button, to compare a string with five routes that are on the screen right below." (Check match)

**Final verdict:** "For an Aurelia app I would not switch back: the reactivity explanation, the store diffs, the guard history and the real profiler answer questions that Vue and Nuxt DevTools leave to me. What I miss every day is the short way."

### The Angular user

> "A profiler that cannot add up is worse than none, because I will go and optimise the wrong component."

> "By WHICH guard?"

> "The tool knows the handler and leaves me to search the whole code base for 'apply('."

**Final verdict:** "No, I would not switch back: for 'why did this not update', 'who wrote this' and 'why did I land on this route' this tool answers in two to five clicks what Angular DevTools does not answer at all. [...] I am angry about a Ranked view that says 48 % where 95 % is true."

### The user of small tools (Svelte, Solid, Ember, Preact, Lit)

> "I found the culprit after four clicks. Now where is it?"

> "I do this fifty times a day." (page to editor, three steps)

> "The panel knows who changed a value and tells only the Console."

**Final verdict:** "No, I would not switch back: for 'why did this not update', 'what did this click write' and 'what leaks' this beats every small tool I use. [...] I would keep complaining about the Profiler until Ranked stops counting child time twice and links to the code, because today it names the wrong component first."

### Where we were plainly wrong

- **Ranked is wrong.** `price-tag` took 149 of 157 ms, but `app` stands first and `price-tag` gets "48 %". The right share is about 95 %. The time of a child is added to the parent again (`src/shared/profile.ts`, `rankComponents`). Our guide promises the opposite: "without child components" (`profiler.adoc:167`). The last two reviews looked at this view and missed it.
- **Wrong line numbers.** Messaging says `counter.ts:73`; the file has 29 lines and the call is on line 23. Problems says `app.ts:170`; the line is 138. The click opens the right line, so only the text is wrong. That makes it worse, because nobody sees the mistake.
- **"From the slow handler to its code" works only from 200 ms on.** The last review asked for these buttons. They need an entry in Slow interactions, and that list starts at 200 ms (`src/hook/interactions.ts:103`). The click in `job6-stopped.png` was a real one with a script of 158 ms, and it has no Sources or Editor button. I found this while judging.
- **"Which file writes this?" stops one step short.** Updates says `click → apply()` below a component that has no `apply()`. The component name is worked out in the hook at that moment and then thrown away (`src/hook/timeline.ts:485`).
- **The guide promises an Editor button** in the detail of a Timeline event (`open-in-editor.adoc:5`). Rows of clicks have none.

### Where the critics, or our experts, were wrong or went too far

- **"An `if` without rows below it is false."** Not so. On the page with plugins, `if pluginsOn` is true and has no child rows (`v2-dialog-selected.png`), because the tree lists components and not HTML. A mark or a tooltip "nothing is rendered", as proposed by a critic and both experts, would lie.
- **"Components only should remember its choice."** It already does; it is a stored setting.
- "The answer is not in the panel" (who wrote the value): it is, in the Timeline, when it was recording: "Set from voucher.ts:16". But nothing on the row says so.
- "It talks to port 63342 at the first click": without a known project folder it opens Settings instead.
- "The Overview does not say the route": it does on every page except the start page.
- "I have to close the graph and find the row again": the box has a button Show row that does it.
- The right share in Ranked is about 95 %, not 97 % as the React critic wrote.
- Two of the quoted complaints about other tools are closed: React [#23114](https://github.com/facebook/react/issues/23114) and Nuxt [#1153](https://github.com/nuxt/devtools/issues/1153).

## 3. The other tools today

Versions come from the npm registry, release pages or manifests. Numbers in brackets are reactions. I read versions and issue numbers again on 27 December 2026. Statements without their own check come from the critics and carry their source.

### React DevTools 8.0.1, 14 December 2026

- **New this year:** Suspense tab on by default, the Timeline profiler tab removed in favour of tracks in Chrome's Performance panel, hotkeys for profiling, search in the commit view. [Changelog](https://raw.githubusercontent.com/facebook/react/main/packages/react-devtools/CHANGELOG.md)
- **Loved:** the ranked chart uses each component's own time ([source](https://raw.githubusercontent.com/facebook/react/main/packages/react-devtools-shared/src/devtools/views/Profiler/RankedChartBuilder.js)). The source line is resolved through the source map ([source](https://raw.githubusercontent.com/facebook/react/main/packages/react-devtools-shared/src/devtools/views/Components/InspectedElementSourcePanel.js)). A cascading update names the method that scheduled it ([docs](https://react.dev/reference/dev-tools/react-performance-tracks)).
- **Hated:** the crash "Cannot remove node" ([#33738](https://github.com/facebook/react/issues/33738), 74). No shortcut for the picker ([#17298](https://github.com/facebook/react/issues/17298), 20). The profiler does not say enough about causes ([#22274](https://github.com/facebook/react/issues/22274), 16). 8.0.0 freezes when source maps are missing ([#37649](https://github.com/facebook/react/issues/37649), 7). Selection and profile lost on navigation in 8.0.0 ([#38463](https://github.com/facebook/react/issues/38463)); the changelog of 8.0.1 names a fix for navigations inside one document.

### Redux DevTools: extension 3.2.12, 17 October 2026

- Mostly maintenance; the release before was from April 2025. [Releases](https://github.com/reduxjs/redux-devtools/releases)
- **Loved:** Jump and Skip on the action row ([source](https://raw.githubusercontent.com/reduxjs/redux-devtools/main/packages/redux-devtools-inspector-monitor/src/ActionListRow.tsx)). The call stack of an action, off by default ([docs](https://raw.githubusercontent.com/reduxjs/redux-devtools/main/extension/docs/Features/Trace.md)).
- **Hated:** no way to debug selectors ([#352](https://github.com/reduxjs/redux-devtools/issues/352), 37). No store size ([#341](https://github.com/reduxjs/redux-devtools/issues/341), 22). It does not follow the newest state ([#1081](https://github.com/reduxjs/redux-devtools/issues/1081), 17). No direct edit ([#1238](https://github.com/reduxjs/redux-devtools/issues/1238), 13). It hangs or crashes ([#452](https://github.com/reduxjs/redux-devtools/issues/452), 10).

### TanStack: devtools 0.17.2 and react-devtools 0.10.17, 17 December 2026

- **Loved:** hold a hotkey, click an element, the editor opens; the hotkey can be changed ([docs](https://tanstack.com/devtools/latest/docs/source-inspector)).
- **Hated:** trouble with the Cloudflare plugin for Vite ([#375](https://github.com/TanStack/devtools/issues/375), 5). Click-to-source hangs ([#451](https://github.com/TanStack/devtools/issues/451), 4). Two instances of Solid ([#183](https://github.com/TanStack/devtools/issues/183), 3). The router tool slows apps with many routes ([#6729](https://github.com/TanStack/router/issues/6729)).

### Vue DevTools: 8.2.1 stable, 9.0.0-rc.6 of 11 December 2026

- **Loved:** a typed path shows the matching routes, and the timeline records while its tab is open ([features](https://devtools.vuejs.org/getting-started/features)). The Vite plugin opens the editor without setup in the panel; `LAUNCH_EDITOR` chooses another one ([docs](https://devtools.vuejs.org/getting-started/open-in-editor)).
- **Hated:** the Vue tab is missing ([#652](https://github.com/vuejs/devtools/issues/652), 18) or broken after an Edge update ([#994](https://github.com/vuejs/devtools/issues/994), 18). The picker also presses the page's button ([#1177](https://github.com/vuejs/devtools/issues/1177)). The panel resets on navigation ([#1189](https://github.com/vuejs/devtools/issues/1189)) and gets slower with each one ([#1193](https://github.com/vuejs/devtools/issues/1193)). The browser extension of v9 cannot open an editor ([docs](https://devtools.vuejs.org/getting-started/open-in-editor)).

### Nuxt DevTools 4.4.0, 22 December 2026, and Pinia 4.1.1, 16 December 2026

- **Loved:** an overview with versions, update hint, counts and load time; pages with layout and middleware ([features](https://devtools.nuxt.com/guide/features)).
- **Hated:** no way to find unused components ([#358](https://github.com/nuxt/devtools/issues/358), 42). Pinia stores look empty ([#724](https://github.com/nuxt/devtools/issues/724), 6 and 30 comments). The inspector does not work in 4.3 ([#1190](https://github.com/nuxt/devtools/issues/1190)). Pinia's wish list is still open ([#732](https://github.com/vuejs/pinia/issues/732), 24); the Vue critic read time travel and the component behind an action there as not done.

### Angular DevTools 1.23.0 ([manifest](https://raw.githubusercontent.com/angular/angular/main/devtools/projects/shell-browser/src/manifest/manifest.chrome.json)); NgRx Store DevTools 22.0.1, 10 September 2026 ([npm](https://www.npmjs.com/package/@ngrx/store-devtools))

- **Loved:** the signal graph with search, Watch and breakpoints ([docs](https://angular.dev/tools/devtools/signals)). One button logs a service to the console ([docs](https://angular.dev/tools/devtools/injectors)). Routes with guards ([docs](https://angular.dev/tools/devtools/router)).
- **Hated:** framework signals flood the graph ([#65894](https://github.com/angular/angular/issues/65894), 3). Stores in services are hard to debug ([#62743](https://github.com/angular/angular/issues/62743), 3). No links from the profiler to the code ([#45887](https://github.com/angular/angular/issues/45887), open, 29 comments). No history of value changes ([#62748](https://github.com/angular/angular/issues/62748)). 3.3 of 5 stars from 26 ratings on Firefox ([page](https://addons.mozilla.org/en-US/firefox/addon/angular-devtools/)).
- NgRx uses the Redux extension, so its likes and dislikes apply. Hot reload doubles the store ([#2897](https://github.com/ngrx/platform/issues/2897), 10).

### Svelte, Solid, Ember, Preact, Lit, Qwik, Chrome

- **Svelte:** the old extension is deprecated ([README](https://github.com/sveltejs/svelte-devtools)). The new vite-devtools-svelte is at 0.11.1, 24 November 2026 ([releases](https://github.com/sveltejs/vite-devtools-svelte/releases)). Loved: Alt+X, click, the editor opens ([docs](https://github.com/sveltejs/vite-plugin-svelte/blob/main/docs/inspector.md)). Hated: the agent server cannot be turned off ([#263](https://github.com/sveltejs/vite-devtools-svelte/issues/263), 3); the panel stays "Not authorized" ([#262](https://github.com/sveltejs/vite-devtools-svelte/issues/262)).
- **Solid:** solid-devtools 0.34.5 of 21 January 2026. No Vite 8 support ([#361](https://github.com/thetarnav/solid-devtools/issues/361), 12). Solid 2 itself can name the click behind a write, when switched on ([its own notes](https://unpkg.com/solid-js@2.0.5/skills/reactivity-diagnostics/SKILL.md)).
- **Ember Inspector 4.17.0,** 24 April 2026 ([releases](https://github.com/emberjs/ember-inspector/releases)). "Why did this rerender" is still a wish ([#1007](https://github.com/emberjs/ember-inspector/issues/1007), 4) and an open pull request ([#2776](https://github.com/emberjs/ember-inspector/pull/2776)).
- **Preact DevTools:** the last GitHub release is 4.7.2 of April 2024 ([releases](https://github.com/preactjs/preact-devtools/releases)). Fixed widths ([#483](https://github.com/preactjs/preact-devtools/issues/483), 7).
- **Lit:** no official tool found. The unofficial Lit Inspector 0.29.0 has no ratings yet ([page](https://addons.mozilla.org/firefox/addon/lit-inspector/)).
- **Qwik:** a Vite plugin in the main repository ([README](https://github.com/QwikDev/devtools)); the critic found little about it.
- **Chrome 152:** a badge for custom elements ([notes](https://developer.chrome.com/blog/new-in-devtools-152)). Frameworks can draw their own tracks ([docs](https://developer.chrome.com/docs/devtools/performance/extension)).

## 4. The everyday jobs

**Our numbers were driven** from a cold panel on Aurelia 2. They count clicks in DevTools plus the click that picks an element. Clicks a user makes in the app anyway are left out, as in both earlier reviews.

**Their numbers are my estimates.** The way is documented at the link, the number is not. They assume that the tool is installed and open.

| Job | Ours, driven | Theirs: way documented, **number estimated** | Better |
|---|---|---|---|
| 1. Component of an element | 2 | Angular, about 2 ([docs](https://angular.dev/tools/devtools/component)) | equal |
| 2. See and change a value | 3, type, Enter | React, about 3 ([overview](https://github.com/facebook/react/blob/main/packages/react-devtools/OVERVIEW.md)) | equal |
| 3. Why did the view not update | 3, and the closed section already says "1 not observed" | Angular, about 3, then look for the missing arrow ([docs](https://angular.dev/tools/devtools/signals)) | ours |
| 4. Which line changed a value | 6, ends in Chrome's Console with `voucher.ts:16` | Svelte: one line in the code, then the Console ([docs](https://svelte.dev/docs/svelte/$inspect)) | theirs in steps; ours needs no change in the code |
| 5. Why did it render again | 4 | React: record, stop, choose, about 4 ([source](https://raw.githubusercontent.com/facebook/react/main/packages/react-devtools-shared/src/devtools/views/Profiler/SidebarSelectedFiberInfo.js)) | ours, it names the click and the values |
| 6. Which component is slow in a click | 4, **wrong component first**, no way to its code | React: record, stop, ranked chart, about 4 ([source](https://raw.githubusercontent.com/facebook/react/main/packages/react-devtools-shared/src/devtools/views/Profiler/RankedChartBuilder.js)) | **theirs** |
| 7. What did an action change, go back | 3; the newest change shows after 1 | Redux: Jump on the row, about 1 to 2 ([source](https://raw.githubusercontent.com/reduxjs/redux-devtools/main/packages/redux-devtools-inspector-monitor/src/ActionListRow.tsx)) | theirs by a click |
| 8. Why was a route not reached | 2, ends in a sentence | Angular documents guards but no history ([docs](https://angular.dev/tools/devtools/router)); no number possible | ours |
| 9. Find one of 522 components | 0 to 1: Ctrl+K, name, Enter | Angular, about 1 ([docs](https://angular.dev/tools/devtools/component)) | equal |
| 10. From the page to the editor | 3 | Svelte: hold a key, 1 click, needs a Vite plugin ([docs](https://github.com/sveltejs/vite-plugin-svelte/blob/main/docs/inspector.md)) | theirs |

Job 9: the run needed one click to give the panel the focus, because a script had opened it. After a real click on the Aurelia tab it may not be needed; nobody tried.

## 5. Accepted: 12 points, best value first

R = React critic, V = Vue, A = Angular, S = small tools. Specs and guide pages have to follow.

### Group 1: numbers you can trust (panel only, first)

#### 1. Ranked shows each component's own share

- **Effort:** S. No hook bytes.
- **Problem:** see section 2. The order, the bar and the percentage are all wrong.
- **Change:** take the time of the component rows that ran inside an update away from that update. When a component wrote several times in one activity, its update is stored as one bar and the result is close but not exact; the tooltip says so. The share is left out where waiting is longer than working: `slow-panel` waits 1,601 ms and today reads "8 % of all component time".
- **Words:** the sentence stays: `95 % of all component time in this activity`. Tooltip of Total for such a row: `Approximate: several updates were joined.`
- **Test:** a parent update around slow children.
- **Who:** R1, A1, S1; the missing rule for waiting came from both experts. Both put it first.

#### 2. A line number is the line in your file, or it is not shown

- **Effort:** M. No hook bytes.
- **Problem:** see section 2. It concerns Published from, Dispatched from, the Problems list and its stack, and Errors in the inspector.
- **Change:** one shared label that asks the same lookup as the click. Only rows on the screen, answers are kept, nothing waits for it.
- **Words:** first `counter.ts`, then `counter.ts:23`. If a source map exists but cannot be read, the file name stays alone. A file without a source map keeps its line, because that line is real; the experts wanted to hide it there too.
- **Also:** once the original file is known, fold framework frames by it. On Aurelia 1 this can hide the four frames around `App.addTodo` (`v1-store-actions.png`).
- **Left over:** names of unnamed subscribers in Messaging are built in the hook and still hold the wrong line.
- **Who:** R2, V1. The checker found Errors, UX the folding.

#### 3. From the slow component to its code

- **Effort:** M. No hook bytes. After point 1, or it names the wrong component.
- **Problem:** after Stop there is a wall of rows of 0.1 ms. The slow component is behind Ranked, and there its detail has no Sources, no Editor and no reason. "Average update <0.1 ms" beside 149 ms points away from the cause.
- **Change and words:**
  - Detail of the long frame, when one component took at least half of it: `Most time in: price-tag, 149 ms in 30 instances`. The name opens Ranked with that row.
  - Detail of a component in Ranked, when one step took at least half of its own time: `Slowest step: binding(), <time> in 30 calls`. `Average update` goes when updates are less than a tenth of the total.
  - The usual Sources and Editor buttons, for that step, else for the class.
  - `Show in Timeline` is hidden when the Timeline has nothing there, as in the Store.
- **Not taken:** opening on Ranked. For a slow handler the Waterfall is the right view.
- **Who:** R3, S2, V6, A6, S3. UX found the empty Show in Timeline.

#### 4. After Stop, the activity that froze the page is selected

- **Effort:** S. No hook bytes, unless the panel cannot tell an unfinished row; then a few.
- **Problem:** a timer that waits 987 ms is selected, not the click that blocked the page for 301 ms. The same activity says 987 ms in the list and 1,601 ms in its rows (`v2-profiler-recorded.png`).
- **Change:** choose by working time; waiting decides only between equals. Select the longest row, not the first. The activity ends where its last row ends.
- **Words:** in the detail and the tooltip of an unfinished row: `still waiting at Stop`.
- **Not now:** a new activity for each click or navigation while an old one waits. The complaint is right, but it needs hook room.
- **Who:** R4, A7. Both experts.

### Group 2: the answer where you look (panel only)

#### 5. Router says at once that you were redirected, and by whom

- **Effort:** S for each of the two parts. No hook bytes.
- **Problem:** Router opens on the page you landed on, as if all were well (`job8-router-opened.png`). History says "by a guard" but not which.
- **Change and words:**
  - When the last navigation was redirected, cancelled or failed, one line under the Navigate field on Routes: `/invoices redirected to orders by canLoad of invoice-list`. It links to its History row and goes with the next normal navigation.
  - The hook is named only for a redirect, and only when exactly one `canLoad` of that route and its parents exists. Otherwise it stays `by a guard`. For "returned false" nothing is named, because the page you left may have refused.
  - The route check runs while you type and shows its sentence under the field. The button `Check match` and Shift+Enter go. An empty field shows nothing.
- **Who:** V5, A10, S9, V7. DevEx wanted the line in the detail of the route; I follow UX, because the detail changes with every click. I rejected the guard's name on 26 December as too large; naming it only in the sure case is cheap.

#### 6. A click in the Timeline leads to its handler

- **Effort:** M. No hook bytes.
- **Problem:** the row says `click → increment()`, but the buttons lead to the element you just clicked.
- **Change:** Sources and Editor (Alt+O, Alt+Shift+O) when the handler is a plain call and the component has that method, as in the Profiler. Otherwise no buttons. The guide already promises them.
- **Words:** tooltip `Open increment() of counter in Sources`.
- **Not taken:** moving Elements into the menu; it stands in every other head.
- **Who:** V3. Both experts.

#### 7. A quieter tree, a cleaner search

- **Effort:** S. No hook bytes.
- **Tree:** the names `if`, `repeat`, `promise`, `then`, `au-slot` and so on get the grey of their condition. Components and attributes keep the colour. No row disappears, no badge, no new default, and nothing says that an `if` is false.
- **Find component:** when one match is left and nothing is selected, it is selected; the focus stays in the field. A selection you already have is never replaced.
- **Ctrl+K:** the router's link attributes leave the list while the field is empty, as they left the tree. Typed, they are still found.
- **Who:** R12, V8, S6; R9; R10, A12. For the search I follow DevEx: a selection that jumps while you compare would cost more than one Enter.

#### 8. Small things that cost a look

- **Effort:** S each. No hook bytes expected.
- **Validation in the inspector** appears only when the component has something to validate. Today `nav-bar` has the heading too. (S11)
- **Services:** the container tree is as high as its rows, at most 35 %, until you drag the divider. (A13)
- **Services:** `Log to console` (Alt+L) in a `…` menu of a created service. That it needs no hook code is likely, not proven. (A11)
- **Updates after Turn on:** `Repeat the action to see its updates.` (V10)
- **Settings > Editor:** `Cursor` and `Windsurf` in the list. Try both links in the real editors first. (V12)

### Group 3: the cause, by name (needs room in the hook, in this order)

These four compete for the roughly 300 bytes that round 99 leaves. Only the first and the last are surely small. Measure each before building, and drop from the end.

#### 9. Updates says whose handler it was

- **Effort:** S to M. Few bytes: the hook already has the component at hand and drops it.
- **Words:** `click → voucher-box.apply()`. When it is the selected component itself, `click → increment()` as today. `voucher-box` selects that component. On hover the line has the same Sources and Editor icons as a getter.
- **Who:** R5, A5, S4. DevEx calls it the best use of the bytes.

#### 10. Store and Messaging know the click without a recording

- **Effort:** M. Bytes not measured. Build it together with point 9 on one cause object.
- **Problem:** the normal way to dispatch is from a template. There the section says "a template binding or other framework code" and asks you to repeat what you did. Even while the Timeline records, both sentences stand above each other.
- **Words:** `click → dispatch removeLine in basket`, the component as a link. It replaces both sentences. Updates uses the same words; today one click has three names in three tabs.
- **Condition:** it follows every handled event in every page while DevTools is open. Measure that. If it costs too much, do it only while Track updates is on; then it is almost free.
- **Who:** R7, V4, S5. All three reviews contain this complaint. The last one put it first on the waiting list.

#### 11. The watched row names the last writer

- **Effort:** M. Bytes not measured. It belongs into the planned group F of round 99, because that group changes the same code.
- **Problem:** the row says "logs changes" and stays silent when something changed. The line stands in another DevTools tab (`job4b-after.png`).
- **Words:** `logs changes` until the first change, then `set from voucher.ts:16` in the same place, as a link. Tooltip `3 → 1, Basket.settle. Also in the Console.` When no line is known, as on Aurelia 1, `logs changes` stays.
- **If there is no room:** only a tooltip on `logs changes`: `Changes are in the Console, with the line that made them.`
- **Who:** V2, S4. Both experts.

#### 12. Shift+click in the picker opens the editor

- **Effort:** S. A few bytes.
- **Change:** the page also tells whether Shift was held. The component is selected and opens in the editor. Three steps become two.
- **Words** in the picker strip: `Click a component on the page. Shift+click opens it in the editor. Esc to cancel.`
- **Who:** S8. I rejected a hidden Alt+click twice. New arguments: Shift+click already means "open in the editor" on stack frames, and the strip says it, so it is not hidden. Both experts now want it.

### Already planned, not counted here

- **R6, A3** Log changes and Pause are missing on a value that is not observed: group F of round 99 adds them there. Your decision is that the click creates the observer; DevEx argued against that and I leave it. Where it is impossible, the planned tooltip should use the reason that the hook already sends and nobody shows.
- **A4** the same for values of services: group F.
- **A8** search in the reactivity graph: group E.
- **Part of R11:** Load and Close, Scope chain: groups B and C.

## 6. Rejected

| Point | Raised by | Reason |
|---|---|---|
| R13 Alt+Enter jumps to a store state | React | **We would go in circles.** The last review removed Enter as a trap and also refused Alt+Enter: it never changes the page anywhere. No real user asked. Both experts would do it. |
| V9, S7 Right-click on rows of lists and trees | Vue, small tools | You allowed it for value rows only; every other context menu stays ruled out. The actions stand in the head of the selected row. |
| V11 Store actions in the Timeline | Vue | Rejected in both earlier reviews. The Store is an ordered log itself. Point 10 gives the missing link from the other side. |
| A2 Which services use a service | Angular | A fair wish, not now: it needs hook room after points 9 to 12, and the page says honestly that services are not checked. |
| A8 Watch inside the graph | Angular | Rejected twice. Show row leads to the row where it works. |
| A9 Filter, value and state in Validation | Angular | Value and state were rejected twice. The Errors table stands on top and names the field. Nobody has seen a form with 90 fields here. |
| R4 A new activity for each event | React | Right, but hook room. Point 4 takes most of the pain. |
| S10, V10 One way to start all logs, or filling the Timeline from other logs | small tools, Vue | Timeline and Profiler cost time in the page, Messaging and Store do not. A timeline without its clicks would mislead. Warnings in Problems from the start: good, but hook room. |
| R11 Save and Load in the Store, one place for Log to console | React | Decided in the last review: the Store puts a state back into the page and is no recording. Import opens a text field, not a file. |
| S13 Open on Components | small tools | You decided for Overview on 19 December. It happens once. |
| V13 More facts on the Overview | Vue | An update hint needs an outside request. A start time without a measurement helps nobody. |
| V14 Own tabs for all plugins | Vue | You decided on 18 December: own tabs only for well-known plugins. No plugin author asked. |
| V12 A visible "opened" message, a question at the first click | Vue | The editor coming to the front is the message; failures are shown. The question was rejected before. |
| S12 Shorten the raw Controller list | small tools | It is in Internals, closed, and raw on purpose. |
| S14 Menus with one item | small tools | The same place in every row is worth more than a click. For the two toolbars it is a matter of taste. |
| A mark for a false `if`, or hiding template rows by default | React, small tools | The tree does not know it, see section 2. Hidden rows would take away "why is this not on the page". |

**For the backlog,** from the two experts, not checked by anybody: a thrown error names its component; the leak check leads to the hook that added the listener; Reactivity names the method the template calls; Aurelia 1 hides `type: undefined` in the Store; an open list follows the page faster than once a second.

## 7. What we do better

- **It says why a view does not update, before you ask.** The closed section reads "Reactivity (1 not observed)", one click gives the cause and the fix (`job3-picked.png`, `job3-reactivity.png`). All four critics praise it.
- **It names the line that wrote a value,** without a change in the app (`job4b-console.png`). In Angular a history of changes is still a wish ([#62748](https://github.com/angular/angular/issues/62748)).
- **Updates names the click and every value it wrote** (`job5-updates.png`). Ember users have asked for this for years ([#1007](https://github.com/emberjs/ember-inspector/issues/1007)).
- **The Store opens on the newest action with its changes,** and lets you edit and filter the state and see its size from 100 KB on (`job7-opened.png`). Redux users ask for these ([#1081](https://github.com/reduxjs/redux-devtools/issues/1081), [#1238](https://github.com/reduxjs/redux-devtools/issues/1238), [#341](https://github.com/reduxjs/redux-devtools/issues/341)).
- **Router History explains a redirect in a sentence** (`job8-history.png`). The critics found no such log in the other tools.
- **The leak check names the component, the listener and the hook** (`v2-memory-leak-result.png`).
- **Resources shows what is not in use.** For Nuxt this is an open wish with 42 reactions ([#358](https://github.com/nuxt/devtools/issues/358)).
- **The picker has a shortcut and does not press the page's button.** React ([#17298](https://github.com/facebook/react/issues/17298)) and Vue ([#1177](https://github.com/vuejs/devtools/issues/1177)) users miss this.
- **No package in the app,** Aurelia 1 and 2 in one tool, and an Editor button in a plain browser extension.

**Good enough, leave alone:** finding a component, seeing and editing a value, dialogs, dark theme and keyboard, the leak check, the tab order.

## 8. Compared with the earlier review of 27 December

### Its twelve points

| Point | Today | What the critics still feel |
|---|---|---|
| 1. Values follow the page | **solved** | Nobody mentions old values. Open lists follow within 0.4 to 1 second. |
| 2. Open dialogs | **solved** | On both Aurelia versions the dialog is in the tree and can be selected. |
| 3. Slow handler to its code | **partly** | Works from 200 ms on. A slow component has no way to its code (point 3). |
| 4. Router History at first sight | **solved** | The reason is readable and selected. New wish: the same on the first view, and the guard's name. |
| 5. Dotted name explained | **solved** | Now our most praised feature. |
| 6. Writer behind a binding | **not tested** | It is built. This time only a value written by app code was tried. |
| 7. No false "all clear" | **solved** | The new sentences are there. The wrong percentage in Ranked is another fault. |
| 8. Reading the Store changes nothing | **solved** | One critic now misses a key for the jump. |
| 9. No dead ends in the Store | **partly** | The link to record is there. Three critics still call the answer useless (point 10). |
| 10. One set of buttons | **partly** | Value rows are equal. Heads and menus still differ. |
| 11. Updates: method and result | **partly** | Good, but without the component (point 9), and the old value is only in a tooltip. |
| 12. Less to read past | **solved** | None of its items came back. |

Seven solved, four partly, one not tested.

### New complaints

Ranked counts twice, wrong line numbers, the slow component without a way to its code, the preselected waiting activity and its two times, a Timeline event without its handler, the redirect missing on Routes, Check match as a button, the single match that is not selected, links in Ctrl+K, the empty Validation section, the high container tree, menus with one item, Cursor and Windsurf. The first two are old in the code. The earlier reviews looked at these screens and did not calculate or count lines.

### Complaints that come back

- **Partly built, so rightly back:** the cause of a store action (third time), the owner of a handler, the writer of a value.
- **Rejected then, accepted now:** the guard's name, in the sure case; the picker that opens the editor; grey instead of hidden template rows.
- **Rejected again:** store rows in the Timeline, watch in the graph, value and state in Validation, right-click on lists, Overview first, plugins with own tabs, services that use a service.

### Do complaints contradict the last review?

Yes, in four places:

1. **Key for the jump in the Store (R13).** The last review removed Enter because two critics called it a trap. Today one asks for a key again. Kept as it is.
2. **The arrow in Updates (R8).** You decided `value → text`, and the old value went into the tooltip because of it. The React critic wants old and new with an arrow. This is question 1.
3. **Export and Import in the Store (R11).** The last review kept the words on purpose.
4. **State in Validation (A9).** We removed a wrong column on the wish of one critic; another wants one back.

A pattern to know: every round four new critics find about 13 points each. The big ones get fewer, the small ones do not. After points 1 to 5 a fourth review of this kind would mostly return matters of taste. A few real users would tell us more.

### Did the jobs get shorter?

| Job | 26 Dec | 27 Dec, first | Today | Better answer? |
|---|---|---|---|---|
| 1 Component | 2 | 2 | 2 | yes, also in dialogs |
| 2 Value | 3 | 3 | 3 | yes, always current |
| 3 Not updated | 2 and a hidden hover | 3 | 3 | yes, visible one click earlier |
| 4 Who wrote it | 5 | 6 | 6 | same |
| 5 Rendered again | 4 | 4 | 4 | yes, method and values |
| 6 Slow | 3 | 3 | 4 | **another test:** a slow component, not a slow handler. The first answer is wrong |
| 7 Store | 3 | 3 | 3 | same |
| 8 Route | 3 | 3 | **2** | yes |
| 9 Find | 0 | 0 | 0 to 1 | same |
| 10 Editor | 3 | 3 | 3 | same |

One job got shorter, as the last review foretold. With today's points: job 4 from 6 to 5, job 6 from 4 to 3 and with the right answer, job 8 from 2 to 1, job 10 from 3 to 2.

## 9. Questions for the user

1. **May an update show the old value on the screen?** You decided `value → text`, so the old value stands in the tooltip. New argument: in the Store and the Console the arrow means "before and after" (`count: 2 → 3`), in Updates it means "written to". One sign has two meanings, and the old value is what people came for. Both experts want it changed. It costs no hook bytes. Possible: `value in text: 1 → 2`. *I would do it, because the sign then means the same everywhere.*
2. **May Ctrl+K start a recording and find services?** On 19 December you decided: tabs and switches only, no tab actions. New argument: recording takes two clicks in every profiling run, and people in large apps jump to services as often as to components; today `AuthService` answers "No commands match". It would be `Record a profile`, `Record the Timeline`, and services only once something is typed. Both experts want it. *I would allow exactly this.*
3. **Do these points go into round 99?** My proposal: points 1 to 4 as a new first group, because the numbers are wrong today; 5 to 8 as a second; 9 to 12 after group F, as far as the bytes reach.

## 10. What nobody checked

- **The other tools were not run.** Their step numbers are estimates. I read versions, issue numbers and the main pages again, not every linked page.
- **No real users were asked.**
- **The exact time of `binding()`** in the slow example. The critics wrote 147 and 148 ms; nobody measured it.
- **How exact Ranked gets** without a change in the hook when a component writes several times in one activity.
- **The bytes** for points 9 to 12 and the cost of following every event for point 10.
- **Where a click on a stack line lands on Aurelia 1,** and whether its frames can be mapped there.
- **The log for a value that a binding wrote** (point 6 of the last review) was not tried again.
- **Links of Cursor and Windsurf** in the real editors. The Editor button was tried only with a test server.
- **Whether all hooks that can redirect** are in the list we would use to name the guard, and how it is on Aurelia 1.
- **The ten jobs on Aurelia 1.** They ran on Aurelia 2 only.
- **Real DevTools:** everything ran headless. Tooltips, screen readers and high contrast were not seen.
- **Agent tools** were not judged.
