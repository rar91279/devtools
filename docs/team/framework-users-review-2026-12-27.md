# Aurelia DevTools, grilled a second time

27 December 2026, build 1c7b1df6. Nothing in the repository was changed.

**How it was done.** Four critics judged our tool as people who normally use React, Vue, Angular or a small framework (Svelte, Ember and others). They had 204 pictures of the running extension, the source and the guide. They did not know the review of 26 December. A checker drove the doubtful points in the running build. A UX expert and a DevEx expert argued each point. I decided. I was the only one who knew the earlier decisions, and I drove four open questions myself.

**The critics are roles played by AI agents, not real users.** The quotes are their words. Complaints of real users are only in section 3, with links. Nobody ran the other tools.

Effort: **S** small, **M** medium, **L** large. "Hook" is the script we put into the page. `hook.js` has 24 of 260,000 bytes left and `hook-agents.js` 20 of 30,000. A point that adds to them needs room first. Picture names such as `job8-history.png` are in the folder `shots` next to this report.

## 1. The verdict

1. All four would stay with our tool; yesterday the React critic would have gone back for profiling.
2. All four name the same worst fault, and they are right: the inspector shows old values and does not say so, and Refresh does not help.
3. The twelve groups of round 97 are all visible: four are solved and eight only partly, mostly because an answer is there but still not where people look.
4. The everyday jobs did not get shorter; the answers at their end got better.
5. I accept 12 groups: nine need no room in the hook, three do, and one of these is a fault found while judging: a component inside an open dialog cannot be inspected at all.

## 2. What each critic said

### The React user

> "An inspector that shows a wrong value without a hint is worse than console.log."

> "I ask why it re-rendered and get 'after click button.save'. I know, I clicked it."

> "I stop trusting my hand and read every row again." (different buttons in each section)

**Final verdict:** "No, I would not switch back: the reactivity view, pause on change, the leak check and one panel for everything answer questions that my React tools leave to me. But I would keep console.log at hand until an open object shows its current value, because one stale number costs more trust than ten good features earn."

### The Vue user

> "Three answers on one screen. Which one do I believe?" (value 1, `doubled` 0, Updates says 2)

> "'Longest script: click -> slowClick() (300 ms)'. Great, where is it?"

> "A dotted underline is not a message. I would have left."

**Final verdict:** "No, I would not switch back: for 'why did this not update', 'why did this route not open' and leaks, this tool answers in sentences where mine gives me a graph or nothing. But V1 and V2 come first, because an inspector that shows an old value, even after Refresh, costs all the trust the rest has earned." (V1 and V2 are the old values, point 1 below.)

### The Angular user

> "I ask who changed this and I get 'counter.value: 0 -> 1'. Thanks, I can count."

> "The required name field was never validated, and your tab tells me 0 errors, 'No errors.' That reads as valid."

> "I read 'none' and think it is dead code." (a service used only by other services)

**Final verdict:** "No, I would not switch back: router history, Updates with causes, the wider profiler and the leak check answer questions Angular DevTools leaves to me. But until nested values are live (A1) I would check every value in the Console, and that costs the trust the rest has earned."

### The user of small tools (Svelte, Solid, Ember, Preact, Lit)

> "An inspector that lies is worse than console.log, because I will now debug a bug that is not there."

> "Best feature in the tool, worst signposting." (Reactivity)

> "I press Enter to open a row, not to travel in time." (Store)

**Final verdict:** "No, I would not switch back: my own tools need a plugin, are half finished or have just been deprecated, and none of them tells me why a view does not update or which line wrote a value. But I will not trust this one until a nested value on the screen is the value in the page."

### Where we were plainly wrong

- **Old values shown as true.** The checker saw it for values inside objects, for computed values on Aurelia 1 and 2, for fields without an observer and for a field the view writes. One observed property is enough to switch off the regular read of all the others (`src/hook/watch.ts:32-48`). The panel even knows that a computed value is out of date and leaves the old number on the screen (`src/sidebar/components/inspector-view.ts:999`).
- **An open dialog is out of reach.** I drove it on Aurelia 2. The picker outlines `fixture-dialog`, the click ends the picker, and nothing is selected (`judge-dialog-picked.png`). The component is not in the tree and Ctrl+K says "No matching command". There is no message. An ordinary component picked in the same run was selected. The guide says the picker "also works inside an open modal dialog".
- **A failed navigation should be red and is grey.** The code asks for red. A later CSS rule wins (`router-tab.css:198`, `.history-extra` below it).
- **A promise of the last review is not kept in the normal case.** It asked for Sources and Editor beside the longest script. They appear only when Chrome knows the file. For a handler bound with `click.trigger`, the usual one, it does not.
- **Our own hint led into a trap.** Round 97 added the tooltip "Double-click or press Enter to jump to this state". Enter on the first row then put the store count of the running page from 2 back to 0.

### Where the critics were wrong or went too far

- "The Profiler never says why": the activity is named `click → increment()` and each line names its property. Only the values are missing.
- "Nothing on the screen says so" about the Store cause: a tooltip does. But only a tooltip.
- "The API has no way to say my data changed": registering the plugin again updates the shown panel in about a second. This is not documented.
- "Not even a hint" about the missing writer: the guide says it. The Console does not.
- The React tree comparison is weak. React hides plain HTML elements; our tree never lists them.
- `v2-components-first-open.png` is a test page with one `if` per test case. A normal app has fewer.
- "Service state is a second-class inspector": it was the one place that showed the right values.
- The picker is not "unlabelled". It has a name, but no visible text.
- NgRx is not at 6.0.0-beta.3, as the Angular critic wrote. The current version of its DevTools package is 22.0.1.

## 3. The other tools today

Versions were read from the npm registry, changelogs or releases. Numbers in brackets are reactions on the issue. I read the issue numbers again on 27 December 2026; other claims come from the critics' sources.

### React DevTools: 8.0.1, 14 December 2026

- **New this year:** Suspense tab on by default, the Timeline profiler tab removed in favour of tracks in Chrome's Performance panel, a React pane in Elements, search in the Profiler. [Changelog](https://github.com/react/react/blob/main/packages/react-devtools/CHANGELOG.md)
- **Loved:** the selected element is read about once a second, with the nested values you opened ([overview](https://github.com/react/react/blob/main/packages/react-devtools/OVERVIEW.md)). "Why did this render?" names the changed props, state, hooks or context ([source](https://github.com/react/react/blob/main/packages/react-devtools-shared/src/devtools/views/Profiler/WhatChanged.js)). Tracks name the component and method behind a cascading update ([docs](https://react.dev/reference/dev-tools/react-performance-tracks)).
- **Hated:** store crash "Cannot remove node" ([#33738](https://github.com/react/react/issues/33738), 74). Source map noise ([#32339](https://github.com/react/react/issues/32339), 56). Profiling a complex app fails on message size ([#25415](https://github.com/react/react/issues/25415), 32). Freezes in 8.0.0 ([#37649](https://github.com/react/react/issues/37649), 7). Selection lost on navigation ([#38463](https://github.com/react/react/issues/38463)).

### Redux DevTools: extension 3.2.12, 17 October 2026

- **New:** reconnects and iframe stores; mostly maintenance. [Releases](https://github.com/reduxjs/redux-devtools/releases)
- **Loved:** the call stack of an action, off by default ([docs](https://github.com/reduxjs/redux-devtools/blob/main/extension/docs/Features/Trace.md)). Jump as its own button on the row ([source](https://github.com/reduxjs/redux-devtools/blob/main/packages/redux-devtools-inspector-monitor/src/ActionListRow.tsx)).
- **Hated:** no selector debugging ([#352](https://github.com/reduxjs/redux-devtools/issues/352), 37). No way to remove a store ([#366](https://github.com/reduxjs/redux-devtools/issues/366), 28). The list no longer follows the newest action ([#1081](https://github.com/reduxjs/redux-devtools/issues/1081), 17). A value cannot be edited without a reducer ([#1238](https://github.com/reduxjs/redux-devtools/issues/1238), 13).

### TanStack: devtools 0.17.2 and react-devtools 0.10.17, 17 December 2026

- **Loved:** the Query tool filters, searches and edits cached data ([docs](https://tanstack.com/query/latest/docs/framework/react/devtools)).
- **Hated:** router devtools slow an app with many routes ([#6729](https://github.com/TanStack/router/issues/6729)) and crash on a BigInt ([#8768](https://github.com/TanStack/router/issues/8768)). Click-to-source hangs ([#451](https://github.com/TanStack/devtools/issues/451), 4). Users ask for one tool for query and router ([discussion 7737](https://github.com/TanStack/query/discussions/7737)).

### Vue DevTools: 8.2.1 stable, 9.0.0-rc.6 of 11 December 2026

- **New in v9:** a rewrite, a reactivity graph, a command palette and a Recompute action. Its notes give about 175 ms until an inspected state update is painted. [Release](https://github.com/vuejs/devtools/releases/tag/v9.0.0-beta.0)
- **Loved:** nested state is live and can be edited ([release](https://github.com/vuejs/devtools/releases/tag/v9.0.0-beta.0)). Plugins refresh their own panels ([plugin API](https://devtools-v6.vuejs.org/plugin/api-reference.html)).
- **Hated:** the Vue tab is missing ([#652](https://github.com/vuejs/devtools/issues/652), 18) or broken after an Edge update ([#994](https://github.com/vuejs/devtools/issues/994), 18). The timeline was too heavy to stop ([#901](https://github.com/vuejs/devtools/issues/901), closed). The picker also triggers the page's button ([#1177](https://github.com/vuejs/devtools/issues/1177)). The v9 browser extension cannot open the editor ([docs](https://devtools.vuejs.org/getting-started/open-in-editor)).

### Nuxt DevTools 4.4.0, 22 December 2026, and Pinia 4.1.1, 16 December 2026

- **Loved:** each route with its layout and middleware ([features](https://devtools.nuxt.com/guide/features)). In Pinia, each action is a Timeline row ([source](https://github.com/vuejs/pinia/blob/v4/packages/pinia/src/devtools/plugin.ts)).
- **Hated:** no way to find unused components ([#358](https://github.com/nuxt/devtools/issues/358), 42). The component inspector does nothing for some users ([#1190](https://github.com/nuxt/devtools/issues/1190)). Pinia stores look empty ([#724](https://github.com/nuxt/devtools/issues/724), 30 comments).

### Angular DevTools: 1.23.0, December 2026 ([manifest](https://github.com/angular/angular/blob/main/devtools/projects/shell-browser/src/manifest/manifest.chrome.json))

- **New this year:** watch and breakpoint on signals ([docs](https://angular.dev/tools/devtools/signals)), an experimental analyzer for change detection ([#70254](https://github.com/angular/angular/pull/70254)).
- **Loved:** the signal graph with search and source links ([docs](https://angular.dev/tools/devtools/signals)), the injector path ([docs](https://angular.dev/tools/devtools/injectors)), the route tree with guards ([docs](https://angular.dev/tools/devtools/router)).
- **Hated:** debugging stores and services is weak ([#62743](https://github.com/angular/angular/issues/62743)). Framework signals flood the graph ([#65894](https://github.com/angular/angular/issues/65894)). No links from the profiler to components and hooks ([#45887](https://github.com/angular/angular/issues/45887), open since 2022). No timeline of value changes ([#62748](https://github.com/angular/angular/issues/62748)).

### NgRx Store DevTools: 22.0.1, 10 September 2026 ([npm](https://www.npmjs.com/package/@ngrx/store-devtools))

- It uses the Redux extension, so the likes and dislikes above apply. The Trace tab did not work with NgRx for a time ([#3517](https://github.com/ngrx/platform/issues/3517), closed).

### Svelte, Solid, Ember, Preact, Lit, Chrome

- **Svelte:** the old extension is deprecated ([README](https://github.com/sveltejs/svelte-devtools)). The new vite-devtools-svelte 0.11.1 (24 November 2026) is in early development ([site](https://sveltejs.github.io/vite-devtools-svelte/)). Loved: point, see the file, click, the editor opens ([docs](https://github.com/sveltejs/vite-plugin-svelte/blob/main/docs/inspector.md)); `$inspect` logs a stack trace on a change ([docs](https://svelte.dev/docs/svelte/$inspect)). Hated: the agent server cannot be turned off ([#263](https://github.com/sveltejs/vite-devtools-svelte/issues/263), 3).
- **Solid DevTools 0.34.5** (21 January 2026). Loved: the reactivity graph ([README](https://github.com/thetarnav/solid-devtools#readme)). Hated: no Vite 8 support ([#361](https://github.com/thetarnav/solid-devtools/issues/361), 12).
- **Ember Inspector 4.17.0** (24 April 2026) opens components in the editor ([releases](https://github.com/emberjs/ember-inspector/releases)). Missing since 2019: "why did this rerender" ([#1007](https://github.com/emberjs/ember-inspector/issues/1007)).
- **Preact DevTools:** the newest GitHub release is 4.7.2 of April 2024 ([releases](https://github.com/preactjs/preact-devtools/releases)); the critic saw a commit for 5.1.0 ([commits](https://github.com/preactjs/preact-devtools/commits)). Hated: fixed widths ([#483](https://github.com/preactjs/preact-devtools/issues/483), 7), no name of the changed hook ([#141](https://github.com/preactjs/preact-devtools/issues/141), 4).
- **Lit:** the critic found no official tool. A third-party one is [Lit DevTools](https://github.com/oddcelot/lit-devtools).
- **Chrome DevTools:** notes for Chrome 151 were the newest found ([notes](https://developer.chrome.com/blog/new-in-devtools-151)). Chrome 150 can collapse CSS rules that do not contribute ([notes](https://developer.chrome.com/blog/new-in-devtools-150)). Frameworks can draw their own tracks ([docs](https://developer.chrome.com/docs/devtools/performance/extension)).

## 4. The everyday jobs

**Our numbers were driven** from a cold panel. They count clicks in DevTools plus the click that picks an element. Clicks a user makes in the app anyway are left out, as in the last review, so the two can be compared. `evidence.md` counts those too.

**Their numbers are my estimates.** The way is documented at the link, the number is not. They assume that the tool is installed and open.

| Job | Ours, driven | Theirs: way documented, number estimated | Who is better |
|---|---|---|---|
| 1. Component of an element | 2 clicks, or Alt+P and 1 click; **not possible in an open dialog** | Angular: inspect icon and click, about 2 ([docs](https://angular.dev/tools/devtools/component)) | equal, except in dialogs |
| 2. See and change a value | 3 clicks, type, Enter; **a value inside an object may be old** | React: click, then edit, about 3; the value stays current ([overview](https://github.com/react/react/blob/main/packages/react-devtools/OVERVIEW.md)) | theirs, until point 1 is fixed |
| 3. Why did the view not update | 3 clicks, the answer is a sentence with the fix | Angular: pick, open the signal graph, look for the missing edge, about 3 ([docs](https://angular.dev/tools/devtools/signals)) | ours, once you find it |
| 4. Which line changed a value | 6 clicks, ends in `Basket.settle (voucher.ts:16:10`; **no line when a binding wrote it** | Svelte: one line of code, then the Console ([docs](https://svelte.dev/docs/svelte/$inspect)) | Svelte for steps; ours needs no code change |
| 5. Why did it render again | 4 clicks, or 3 and Alt+U | React: record, stop, choose the component, about 4, after switching the option on ([source](https://github.com/react/react/blob/main/packages/react-devtools-shared/src/devtools/views/Profiler/WhatChanged.js)) | ours, with the click and the value |
| 6. What is slow in a click | 3 clicks, the slow click is selected and named; no way to its code | React: record in Chrome, read the bars, about 3 ([docs](https://react.dev/reference/dev-tools/react-performance-tracks)) | equal |
| 7. What did an action change, go back | 3 clicks; the latest change shows after 1 | Redux: Jump on the row, about 1 to 2 ([source](https://github.com/reduxjs/redux-devtools/blob/main/packages/redux-devtools-inspector-monitor/src/ActionListRow.tsx)) | theirs by a click |
| 8. Why was a route not reached | 3 clicks, ends in a full sentence and the guard | Angular documents guards but no history ([docs](https://angular.dev/tools/devtools/router)); no number possible | ours |
| 9. Find one of 2,025 components | no click: Ctrl+K, name, Enter | Angular: search above the tree, about 1 click and the name ([docs](https://angular.dev/tools/devtools/component)) | ours |
| 10. From the page to the editor | 3 clicks, or 1 click and 2 shortcuts; the Editor button was not pressed | Svelte: hold a key, 1 click, needs a Vite plugin ([docs](https://github.com/sveltejs/vite-plugin-svelte/blob/main/docs/inspector.md)) | theirs |

## 5. Accepted: 12 points, best value first

R = React critic, V = Vue, A = Angular, S = small tools. Several points change written specs and pages of the guide, which have to follow.

### 1. A value on the screen is the value in the page

- **Effort:** M. Panel only and no hook room, by the DevEx expert's reading of the code.
- **Problem:** Properties says `quantity 3`, Updates on the same screen says 1, and the page says 1 (`job4-updates-after.png`). Computed says `doubled: 0` beside value 1 (`verify-computed-stale-v2.png`). Refresh reads only the tree.
- **Change:** while the inspector is shown, compare the selected component once a second: one-line previews, open objects and arrays, plain fields and Computed. Keep today's instant updates beside it. Open rows stay open, a field being edited is left alone, and a getter shown as `(…)` is never run. Refresh reads the selected component as well as the tree.
- **Words:** none on the screen. Guide, one rule instead of two: `Shown values follow the page within a second.`
- **Watch:** measure the cost on a component with a very large object. If it is slow, compare only the rows in view.
- **Who:** all four critics (R1, V1, V2, A1, S1). Both experts put it first. The checker found the other three kinds of old values.

### 2. The component in an open dialog can be inspected

- **Effort:** M. **Needs room in `hook.js`**; the size was not measured.
- **Problem:** the pick ends without a selection and without a word. The tree and Ctrl+K do not know the component. The name in Plugins > Dialogs is dead text (`v2-plugins-dialogs-open.png`).
- **Change:** list the component of an open dialog in the tree, under its app. The picker and Ctrl+K then work by themselves. In the Dialogs table the name becomes a link.
- **Words:** muted beside the tree row: `dialog`. Tooltip of the link: `Select fixture-dialog in Components`.
- **Who:** the Vue critic saw the dead text (V10). DevEx argued that the picker and Ctrl+K reach it anyway, and UX said to check the tree first. I checked: neither way works. That makes a small wish a real gap. Aurelia 1 was not tried.

### 3. From the slow handler to its code

- **Effort:** M, panel only.
- **Problem:** `Longest script: click → slowClick() (301 ms)` is dead text (`job6-stopped.png`).
- **Change:** when the script is a plain method call and its component is known, show the usual Sources and Editor buttons, for a long frame and for a slow interaction. A long frame takes the component from the one slow interaction it overlaps. If none or more than one overlaps, show no buttons: a wrong link would be worse.
- **Words:** tooltip `Open slowClick() of app in Sources`.
- **Who:** all four critics (R5, V4, A5, S12). Both experts.

### 4. Router History shows the reason at first sight

- **Effort:** S, panel only.
- **Problem:** `redirected to orders...` is cut before "by a guard", beside a half empty Path column (`job8-history.png`). A failure looks like any other row. The right side describes a page nobody asked about. A navigation to the home route has no name.
- **Change:**
  - Details gets the free width, Path what it needs. The words stay as they are.
  - Failed rows are red, as the code intended. Redirects stay grey: a guard that works is no error.
  - History opens with the newest navigation selected. If that one is only the target of a redirect just before it, the redirected row is selected.
  - Paths always start with a slash: `/`, `/about`, `/users/fail`.
  - A Config entry without a value, and a "Hooks (0)" section that only says "No hooks", are hidden.
- **Who:** all four critics (R9, V8, A11, A12, S7). UX wanted the newest row always, DevEx the redirected one. I follow DevEx, because it answers the job one click earlier. DevEx wanted new words, `guard → orders`. I keep yesterday's words and give them room.

### 5. The dotted name leads to its explanation

- **Effort:** S, panel only.
- **Problem:** all four critics still miss the answer to "why does my view not update". It is in a closed section without a mark (`job3-picked.png`). A second fault, found by DevEx and confirmed by me: on `counter`, `note` is dotted, but the open Reactivity section does not mention it, because it lists unobserved fields only when it has nothing else to show.
- **Change:** a click or Enter on a dotted name opens Reactivity at the sentence for that name. The sentence is there for every dotted name you click. In addition the closed header gets a mark, but only when the component has unobserved state and nothing observed at all.
- **Words:** `Reactivity (1 not observed)`. The sentence stays: `method: not observed. Changing it does not update the view. Bind it directly, make it @observable, or @watch it.`
- **Who:** R8, V7, A8, S5. The critics want the number always. Both experts refuse: `counter` is healthy and has two dotted names, so the mark would be ignored within a day. The narrow mark is my compromise. By the data I read, the faulty `delivery-picker` gets it, and `counter` and `app` do not.

### 6. "Log changes" names the writer behind a binding

- **Effort:** M. **Needs room in `hook.js`.**
- **Problem:** a value that arrives through a two-way binding logs only `counter.value: 0 → 1` and links to our own script (`job4b-console-full-devtools.png`). This is the usual case for a bindable. We dropped the line on purpose, because it belongs to the source of the binding.
- **Words:** first line `counter.value: 3 → 4 through a binding`, second line `at App.increment (app.ts:101:5)`. If no line of the app is found, print what we print today and claim nothing.
- **Watch:** test a parent property with the same name. That was the reason for dropping it.
- **Who:** all four critics (R2, V5, A2, S3). UX wanted only the name of the source, `from app.counter (two-way)`. I follow DevEx: a line ends the search, a name starts the next one.

### 7. No screen says "all clear" or "complete" when it is not

- **Effort:** S for the first two, panel only. M for Validation, in `hook-plugins.js`, which has 973 bytes left. No room in `hook.js` expected.
- **Profiler, Ranked:** puts 0.4 ms first after a click of 300 ms (`v2-profiler-ranked-all.png`). Only when a handler or long frame lasts longer than the first row, one line above the table: `Not ranked: click → slowClick() 300 ms`. The name opens that activity. Tooltip of Total: `Hooks and updates. Event handlers are not included.`
- **Validation:** says "No errors." before anything was validated (`v2-plugins-on-validation-first-open.png`). Until there is a result: `Not validated yet.` and no zero. If that cannot be known for certain: `No errors reported.`
- **Services:** `Used by components (none)` cannot be opened, and the limit is only in a tooltip (`v2-services-selected.png`). When it is empty, one muted line replaces it: `No component injects it. Services are not checked.`
- **Who:** V3, A3, A4, A7. The experts agree on the substance.

### 8. Reading the Store log never changes the page

- **Effort:** S, panel only.
- **Change:** Enter and double-click no longer jump. Enter selects, as in the other lists. The button `Jump to state` stays the only way. The tooltip about Enter and double-click goes.
- **Not taken:** Alt+Enter as a new shortcut for the jump, and one meaning of Alt+Enter in all tabs. It changes nothing on the page there.
- **Who:** R13, S9. Both experts.

### 9. No dead ends between Store, Messaging and Timeline

- **Effort:** S, panel only.
- **Origin of an action:** `a template binding or other framework code` answers nothing. When no cause is known, add behind it: `Record the Timeline and repeat to see the event.` In it, `Record the Timeline` is a link that starts the recording; you stay in the Store. The tooltip goes. Messaging gets the same line, only for a message without a line of app code.
- **Show in Timeline:** hidden when the Timeline has no row near the action. Today it can open an empty tab. Tooltip: `Show the event nearest to this action`.
- **Row name:** `click → dispatch increment` in place of `click → {'type':'increment'}`. The full text goes into the tooltip.
- **Who:** R6, R7, V6, A9, S4. UX wants the cause always, without a recording. That is the better end state, but it costs hook room and listeners in every page. It stays first on the waiting list.

### 10. One set of buttons and names

- **Effort:** M, panel only. It follows your rule: the same action uses the same control, words and shortcut.
- **Rows with a value:** on hover or focus, Copy and then `…` at the right end. Computed gets Copy; its Sources and Editor stand before it and also show only on hover. Plugin rows get Copy. Payload rows in Messaging, Timeline and Store get `…` with `Log to console`. Controller and Scope rows stay without buttons.
- **Messages:** `Log payload` becomes `Log to console`, tooltip `Log the payload to the console`. `Copy as JSON` and `Exclude this message` move into `…`, as on a component and an event.
- **Timeline:** Save and Load move into `…`, as you decided for the Profiler. The Store keeps `Export` and `Import…`, because it puts a state back into the page and is no recording.
- **Who:** R10, R11, V9, A14, S8. UX wanted Copy on Controller rows too. I follow DevEx: those are internals.

### 11. Updates says the method and the result

- **Effort:** M. **Needs room in `hook.js`**, after points 2 and 6.
- **Problem:** three lines repeat the same time and `after click button.increment-btn`, which the user just clicked. One of them shows source text instead of a value (`v2-components-updates-on.png`).
- **Words:** one head line per cause, `12:08:01.926 click → increment()`, with its lines below: `text ← value 1` and `span.title ← "Doubled: 2"`. The template text and the element go into tooltips. Without a readable handler the element name stays.
- **Not taken:** an old value for the first write. Nobody recorded it.
- **Who:** R3, V12. The head line is an idea of the UX expert and needs no hook room. The last review left the values out for lack of room; they come back now.

### 12. Less to read past

- **Effort:** S each, panel or guide only.
- **Computed open by default,** after point 1, or everybody sees old numbers. A stored choice stays. (S6; Dependency injection is question 1.)
- **i18n on Aurelia 1:** 25 of 27 keys belong to the library and are red (`v1-i18n.png`). Hide them behind the known `Framework` chip, tooltip `Show the 25 keys of aurelia-i18n`. A key the app defines or translates is always shown. (S10)
- **Resources, Used in:** one row per name: `counter · 2 instances · 2 rendered`, tooltip `Select the first counter in Components`. (A13, S13)
- **Profiler:** tooltip of the time in the list: `2.8 ms from the first event to the last update. The rows on the right show each part.` The second time, `303 ms frame`, moves into it. While Slow interactions is shown, the Waterfall and Ranked buttons are hidden; today Ranked is lit there. (V14 and both experts)
- **Plugin guide:** `Your data changed? Dispatch aurelia-devtools-plugin-register again with the same id. An open panel is read again within a second.` With a test that keeps it true. (V11)

### What needs room in the hook

- **`hook.js`, in this order:** the dialog component (2), the writer behind a binding (6), handler and result in Updates (11).
- **`hook-agents.js`:** none of the twelve needs it for the panel. It needs room if agents are to get the same new words, and for the known open item that an agent learns the longest frame.
- **Next in line, not accepted now:** the cause of store actions and messages without a Timeline recording.

## 6. Rejected

| Point | Raised by | Reason |
|---|---|---|
| R4 Values on each binding line of the Profiler | React | The Profiler answers how long, Updates answers which value. After 200 runs one old and new value says little. Both experts refuse. |
| R7, V6 Store actions as Timeline rows | React, Vue | Rejected yesterday too. The click already has a row and the Store is itself an ordered log. Large, and in the full hook. Point 9 repairs the button and the name. |
| R6, S4 The cause of every action without a recording | React, small tools | Not now: hook room and listeners in every page. Next in line. |
| R8, V7, A8, S5 A number of unobserved fields in every header | all four | Healthy components would carry it all the time. See point 5. |
| R12 "Components only" on at the start | React | The experts disagree. `if` and `repeat` often are the reason why a component is missing, as the last review said. The chip is one click and is labelled. |
| R14 Right-click opens the row menu | React | A context menu is ruled out by you. See question 2. |
| A3 Value and state for each field in Validation | Angular | Rejected yesterday. We just removed the "Validated" column because it was wrong. |
| A6 Watch and nested edits in Services | Angular | Large, in the full hook. The same value can be watched from a component that injects the service. |
| A10 Search and watch inside the graph | Angular | Rejected yesterday. Still nobody has shown a crowded graph. First add a component with 40 properties to the test app and look. |
| V13 A message when the picker misses | Vue | While picking, the eyes are on the page. No box there already means no component. UX refuses, DevEx would do it; no harm was shown. |
| S2 Alt+click in the picker opens the editor | small tools | Rejected yesterday, no new argument. One click and two shortcuts do it. |
| S9 One meaning of Alt+Enter everywhere | small tools | It opens what the row is about and never changes the page. |
| S11 Hide a tab | small tools | Needs a hidden menu, a setting and a way back. Nobody was seen getting lost. |
| Two ideas of the UX expert: one heading rule in the Store, less repetition in a Timeline payload. One of DevEx: plain values before services in the Sources pane | experts | Fair, but small, and each rests on one or two pictures. For the backlog. |

## 7. What we do better

- **It says why a view does not update, and how to fix it,** in one sentence (`job3-reactivity.png`). The critics found no such text in the documents of the other tools.
- **It names the line that wrote a value,** without a change to the app, when app code wrote it (`job4c-console-full-devtools.png`). Svelte's new tool says that "Which write changed a value is not recorded" ([site](https://sveltejs.github.io/vite-devtools-svelte/)).
- **Updates names the click for each change** without a Timeline recording (`job5-updates.png`). Ember users have asked for a rerender reason since 2019 ([#1007](https://github.com/emberjs/ember-inspector/issues/1007)).
- **The leak check names the component, the listener and the hook that added it** (`v2-memory-leak-check-result.png`).
- **Router History tells why a navigation ended elsewhere,** and Check match tests a path without going there (`job8-row-selected.png`, `v2-router-check-match.png`).
- **The slow click is selected and named after Stop** (`job6-stopped.png`), now with the right method.
- **One of 2,025 components without a click** (`job9-palette.png`).
- **A filter for unused resources** on the current page. It is a much wanted feature in Nuxt DevTools ([#358](https://github.com/nuxt/devtools/issues/358), 42).
- **Nothing sits on the page,** and the picker does not press the page's button. Vue has an open bug for that ([#1177](https://github.com/vuejs/devtools/issues/1177)).
- **No change to the app,** Aurelia 1 and 2 in one tool, and an Editor button in the plain browser extension, which Vue v9 does not have ([docs](https://devtools.vuejs.org/getting-started/open-in-editor)).

## 8. Compared with the review of 26 December

### The twelve groups

| Group of 26 December | Today | What the critics still feel |
|---|---|---|
| 1. Profiler never names the wrong handler | **solved** | Nobody found a wrong name. |
| 2. Say why the view does not update | **partly** | All four: the sentence is there, the closed section still hides it. |
| 3. Router History explains itself | **partly** | The wrong route data is gone. The reason is still cut, and the first view shows another page. |
| 4. Nothing false or old | **partly** | Dialogs and the "Validated" column are right now. "No errors." before a validation remains. |
| 5. Timeline rows get names | **solved** | The names help. One new ugly name: `click → {'type':'increment'}`. |
| 6. The slow part gets the big bar | **solved** | The bar and the name are there. The promised way to the code is missing for `click.trigger` handlers. |
| 7. Log changes names the line | **partly** | Works for app code. All four: nothing when a binding wrote the value. |
| 8. Getters beside the state | **partly** | Computed is in the right place, but closed, with other buttons, and with old values. |
| 9. What is on looks on | **solved** | Not mentioned again. |
| 10. "Used by" says what it counts | **partly** | Clear with entries. With none it still reads as dead code. |
| 11. A quieter tree, list items told apart | **partly** | `user-card John Doe` works and the links are gone. React still finds too many `if` rows. |
| 12. Small words and widths | **partly** | Most are gone. The new Store words are called "no answer", and the Enter tooltip led to a new complaint. |

Four solved, eight partly, none untouched.

### New complaints

Old values in the inspector, the open dialog, Ranked without handlers, "Used by (none)", "No errors." before a validation, the library's i18n keys, Dependency injection before Computed, equal rows in Used in, two times for one navigation, the empty path, different buttons on rows, right-click, the silent picker, Enter in the Store. The old values are not new in the code: the last review simply did not look. It said that a value is changed in three clicks and never asked whether the shown value is true.

### Complaints that come back

- **Partly built, so rightly back:** the closed Reactivity section, the cut reason in History, the writer of a value.
- **Rejected then, accepted now:** the result text in Updates. The reason was only the missing room.
- **Rejected twice:** Store rows in the Timeline, search in the graph, value and state columns in Validation, Alt+click to the editor, an event for plugins.
- **Rejected then, half accepted now:** the cause of a store action. Clearer words were not enough, so the next step gets a link.

### Are we going in circles?

In two places we were close to it:

1. **Enter in the Store.** Yesterday the React critic wanted the jump to be easier to reach, so we advertised Enter and double-click in a tooltip. Today the React and small-tools critics call Enter a trap. The two wishes contradict each other. Decision: the visible button only. This should not be opened again without a real user's report.
2. **State in Validation.** Yesterday the Vue critic proved the "Validated" column wrong and we removed it. Today the Angular critic asks for a state per field. We do not put it back. One honest sentence replaces it.

Two more wishes pull against each other without a contradiction: more marks in headers against less noise, and fewer rows in the tree against seeing why something is missing. Points 5 and R12 show where I drew the line.

### Did the jobs get shorter?

No. Counted the same way:

| Job | 26 December | Today | Better answer? |
|---|---|---|---|
| 1 | 2 | 2 | same |
| 2 | 3 | 3 | same |
| 3 | 2 and a hidden hover | 3, no hover | yes, a sentence on the screen |
| 4 | 5, ended in the fourth stack frame | 6, ends in the method and line; the tested value lay one level deeper | yes |
| 5 | 3 and Alt+U | 3 and Alt+U | same |
| 6 | 3, wrong after two quick clicks | 3, right and preselected | yes |
| 7 | 3 | 3 | same |
| 8 | 3 | 3 | yes, full sentence and the guard |
| 9 | 0 | 0 | same |
| 10 | 3 | 3 | same |

With today's points, job 8 should drop to 2 clicks, and job 6 gets a last click that ends in the code. The others stay as long as they are.

## 9. Questions for the user

1. **Dependency injection closed by default?** On 18 December 2026 you decided that it stays open when the component injects something. New argument: Computed now stands beside Properties, and in the picture of a selected `counter` Dependency injection takes a large part of the pane, repeats `ea` from Properties and repeats the path above it, while `doubled` is folded away (`v2-components-selected.png`). The header would keep its count, `Dependency injection (1)`, and a stored choice stays. Both experts want it closed. *I would close it.*
2. **Right-click on a value opens the menu that is already there?** You ruled out any context menu, so I rejected it. New argument: it is no new menu and no entry in Chrome's own menu. The row menu already opens with `…`, Shift+F10 and the context-menu key, and right-click already works on our column headers. Only the row itself was left out. Both experts want it. *I would allow only this.*
3. **Next round:** these 12 points, with room in `hook.js` and `hook-agents.js` first? If it gets too large, points 1 to 5 and 8 are the best part.

## 10. What nobody checked

- **The other tools were not run.** Their step numbers are estimates.
- **No real users were asked.** Four AI roles that agree are weaker than four people.
- **Dialogs on Aurelia 1,** two dialogs at once and dialogs in the Elements pane were not tried. The size of the fix in the hook is unknown.
- **The cost of reading the selected component every second** in a large app. That point 1 needs no hook room is read in code, not built.
- **The mark "1 not observed"** was judged on the start page of the Aurelia 2 test app and one faulty component. Count it in a real app before it ships. If more than about one component in ten carries it, leave it out.
- **Whether the panel can always find the component of a long frame** (point 3), and whether Validation can know "not validated yet" for a form that was used before DevTools opened (point 7).
- **Whether starting the Timeline from the Store** is understood as "do it again now" (point 9).
- **A component with 40 properties** in the inspector or in the graph.
- **The Editor button** was never pressed; no IDE may be contacted.
- **What Chrome shows on a right-click** in our panel. Headless Chrome cannot show it.
- **Real DevTools:** everything here ran headless. Screen readers, high contrast and other window sizes were not part of it.
- **Agent tools** were not judged this time.
- **Sources of the critics:** I read the issue numbers and versions again and opened most tool pages only to see that they exist. I did not read every linked page.
