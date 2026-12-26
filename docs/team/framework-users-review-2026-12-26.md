# Aurelia DevTools, grilled by users of other frameworks

26 December 2026, build 8b7b0666. Nothing in the repository was changed.

**How it was done.** Four critics judged our tool as people who normally use React, Vue, Angular or a small framework (Svelte, Ember and others). They worked from 163 pictures of the running extension, the source and the guide. A checker drove the doubtful points in the running build. A UX expert and a DevEx expert argued each point. I decided, and I was the only one who knew the earlier decisions.

**The critics are roles played by AI agents, not real users.** The quotes are their words. Complaints from real users are only in section 3, with links. Nobody ran the other tools: what is said about them comes from their documentation, source and issue lists.

Words used for effort: **S** is a small change, **M** a medium one, **L** a large one. "Hook" is the script we put into the page. It has 4 bytes left (259,996 of 260,000), so anything that adds to it needs room first. The pictures it names are not in the repository.

## 1. The verdict

1. None of the four would switch back in general, but the React critic would for profiling, and the Angular critic does not trust our Profiler either.
2. They are right about the worst point: after two quick clicks our Profiler blames the wrong method for the slow time, and all four found it.
3. Most other complaints are not about missing features: we have the answer and show it in a tooltip, a last line or a closed section.
4. In several places the tool states something false or old, for example "No dialog is open." while a dialog is open.
5. I accept 12 groups of changes; ten need no room in the hook, one needs it, and one needs it for half of its content.

## 2. What each critic said

### The React user

> "A profiler that points at innocent code is worse than none."

> "You did the hard part and then hid it." (why a view does not update)

> "Eight DOM event rows, all but one named exactly 'click'."

> "Position is not identity. This is the first thing I miss from React." (five equal `user-card` rows)

**Final verdict:** "No, I would not switch back for components, state and routing [...] I would switch back for profiling today, because a profiler that names the wrong handler (R1) loses my trust on the first day."

### The Vue user

> "This is the number one reactivity bug, you detect it, and then you hide the answer."

> "The dialog is in front of my face and your panel tells me there is none."

> "I click the red-flag row 'users/fail' in History. The details show Final path users/1 and id 1. That is the page I am on, not the one that failed."

> "One of them is lying to me." (a field with an error, marked "Validated: no")

**Final verdict:** "No, I would not switch back [...] But it often has the right answer and puts it where I do not look, in a tooltip, under Internals or in the fourth stack frame, and in two places (V1 and V4) it shows me a wrong one."

### The Angular user

> "I would have spent an hour optimising a counter."

> "Your 'Used by (1)' looks like a complete answer and is not."

> "You hid it in the tooltip of a dotted underline that looks like a spelling mark."

> "A live tool must not state something false; saying nothing would be better."

**Final verdict:** "No, I would not switch back [...] I would miss the signal graph beside the tree with search and with breakpoints on the node, and I would not trust the Profiler until it stops naming the wrong handler."

### The user of small tools (Svelte, Solid, Ember, Preact)

> "The first screen is a poster."

> "Five separate switches before anything is recorded."

> "The biggest cost should be the biggest thing on the screen."

> "I press Turn on under Updates. The button disappears, and nothing on this screen turns tracking off again."

**Final verdict:** "No, I would not switch back [...] But I would live in the Elements pane and in Components and ignore most of the other tabs, because the best answers are hidden in tooltips, folds and five separate record switches."

### Where we were plainly wrong

- **The Profiler accuses innocent code.** It writes the first handler's name over the browser's own name for the script. The checker reproduced it with clicks 30, 60 and 90 ms apart and with two real mouse clicks. Clicks 150 ms or more apart are named correctly.
- **The "Validated" column in Validation is worse than the critics said.** On Aurelia 2 with the default trigger it can never say "yes". Our own unit test uses a state the framework never reaches, so it hid the bug.
- **Our guide promises a hint we do not give.** It says Evaluate suggests "Did you mean this.<name>?" for any property. Getters do not get it.
- **"Reactivity (0)" sends people away from the bug** it should explain.

### Where the critics were wrong or went too far

- Vue's fix for the "Validated" column, a new name, would still be false.
- "Where objects are created" in Memory does not repeat Chrome. It counts Aurelia components, bindings and subscriptions by app function, which Chrome does not know.
- "No sign that anything went wrong" after a failed navigation is not true: the Problems tab appears with the full reason. It is true for a redirect.
- The wrong route data appears only when the current page uses the same route pattern as the failed one. From another page the right route is shown.
- "Three clicks to the editor" is the mouse way. Alt+P, one click and Alt+Shift+O do it with one click.
- Evaluate does help with getters if you ask: Ctrl+Space turned `doubled` into `this.doubled`.

## 3. The other tools today

Versions with a date were read from the npm registry, GitHub or the tool's own manifest. Numbers in brackets are reactions on the issue, read on 26 December 2026.

### React DevTools: 8.0.1, 14 December 2026

- **New:** version 8.0.0 (8 September 2026) turned the Suspense tab on by default, removed the Timeline profiler tab in favour of React tracks in the browser's Performance panel, and added a React pane to the Elements panel. [Changelog](https://github.com/react/react/blob/main/packages/react-devtools/CHANGELOG.md)
- **Loved:** "Why did this render?" names the changed props, state, hooks and context ([source](https://github.com/react/react/blob/main/packages/react-devtools-shared/src/devtools/views/Profiler/WhatChanged.js)). The tree row shows the key of a list item ([source](https://github.com/react/react/blob/main/packages/react-devtools-shared/src/devtools/views/Components/Element.js)). React's work stands on the browser's own timeline ([docs](https://react.dev/reference/dev-tools/react-performance-tracks)).
- **Hated:** crashes with "no matching node was found in the Store" ([#33738](https://github.com/react/react/issues/33738), 74). Profiling large apps fails on the message size ([#25415](https://github.com/react/react/issues/25415), 32). 8.0.0 freezes when source maps are missing ([#37649](https://github.com/react/react/issues/37649), 7). The reason for a render has names but no values ([#22274](https://github.com/react/react/issues/22274)).

### Redux DevTools: extension 3.2.12, 17 October 2026

- **New:** the critic found only maintenance and connection fixes. [Releases](https://github.com/reduxjs/redux-devtools/releases)
- **Loved:** Jump and Skip on the row itself ([source](https://github.com/reduxjs/redux-devtools/blob/main/packages/redux-devtools-inspector-monitor/src/ActionListRow.tsx)). The call stack of an action, which is off by default ([docs](https://github.com/reduxjs/redux-devtools/blob/main/extension/docs/Features/Trace.md)).
- **Hated:** a state value cannot be edited ([#502](https://github.com/zalmoxisus/redux-devtools-extension/issues/502), 187, and [#1238](https://github.com/reduxjs/redux-devtools/issues/1238), 13). No search in the state ([#391](https://github.com/zalmoxisus/redux-devtools-extension/issues/391), 105). The log no longer follows the newest state ([#1081](https://github.com/reduxjs/redux-devtools/issues/1081), 17). Events are lost on refresh ([#2006](https://github.com/reduxjs/redux-devtools/issues/2006)).

### TanStack DevTools: 0.10.17, 17 December 2026

- **Loved:** hold a hotkey, click any element, and the editor opens at the exact line. It needs their Vite plugin. [Docs](https://github.com/TanStack/devtools/blob/main/docs/source-inspector.md)
- **Hated:** it has to be installed in the app. The click can send an empty source and hang ([#451](https://github.com/TanStack/devtools/issues/451)). The added attributes caused hydration mismatches ([#405](https://github.com/TanStack/devtools/issues/405)).

### Vue DevTools: 8.2.1 stable, 9.0.0-rc.6 of 11 December 2026

- **New in v9:** a rewrite with a reactivity graph, a command palette and an agent package. [Release](https://github.com/vuejs/devtools/releases/tag/v9.0.0-beta.0)
- **Loved:** Computed is its own section beside Props, Data and Setup ([source](https://github.com/vuejs/devtools/blob/main/packages/kit/src/runtime/state/sections.ts)). Routes open with one click, with a field for each param ([source](https://github.com/vuejs/devtools/blob/main/packages/client/src/pages/pages.vue)). The Vite plugin opens the editor that is running ([docs](https://devtools.vuejs.org/getting-started/open-in-editor)).
- **Hated:** the Vue tab does not appear ([#652](https://github.com/vuejs/devtools/issues/652), 18 reactions, 48 comments). The panel resets on history changes ([#1189](https://github.com/vuejs/devtools/issues/1189)). The picker also triggers the button it picks ([#1177](https://github.com/vuejs/devtools/issues/1177)). The v9 browser extension cannot open the editor ([docs](https://devtools.vuejs.org/getting-started/open-in-editor)).

### Nuxt DevTools and Pinia: Nuxt DevTools 4.4.0, 22 December 2026

- **Loved:** pages with layout and middleware ([features](https://github.com/nuxt/devtools/blob/main/docs/1.features.md)). In Pinia, each action is a named Timeline row grouped with its changes ([source](https://github.com/vuejs/pinia/blob/v3/packages/pinia/src/devtools/plugin.ts)).
- **Hated:** no way to find unused components ([#358](https://github.com/nuxt/devtools/issues/358), 33 thumbs up). Pinia stores look empty ([#724](https://github.com/nuxt/devtools/issues/724), 30 comments). The inspector does not open Cursor ([#862](https://github.com/nuxt/devtools/issues/862)).

### Angular DevTools: 1.23.0, December 2026 ([manifest](https://github.com/angular/angular/blob/main/devtools/projects/shell-browser/src/manifest/manifest.chrome.json))

- **New in 2026:** search in the signal graph, watch and breakpoint on a signal, and a table view for routes ([signals](https://angular.dev/tools/devtools/signals), [table view request, closed](https://github.com/angular/angular/issues/62736)).
- **Loved:** the graph beside the component tree, with source, breakpoint and watch on a node ([docs](https://angular.dev/tools/devtools/signals)). Guards listed by type, and a Navigate button on the route ([docs](https://angular.dev/tools/devtools/router)).
- **Hated:** debugging services and stores is weak ([#62743](https://github.com/angular/angular/issues/62743)). Framework signals drown the app's own ([#65894](https://github.com/angular/angular/issues/65894)). No timeline of value changes ([#62748](https://github.com/angular/angular/issues/62748)). The Profiler has no links to the source ([#45887](https://github.com/angular/angular/issues/45887), open since 2022).

### NgRx Store DevTools: 22.0.1, 10 September 2026

- It uses the Redux DevTools extension, so the likes and dislikes above apply. SignalStore events all had the same name, "Store Update" ([#4952](https://github.com/ngrx/platform/issues/4952), closed).

### Svelte: vite-devtools-svelte 0.11.1, 24 November 2026

- **State:** the old extension is marked as deprecated ([README](https://github.com/sveltejs/svelte-devtools)). The new tool runs in Vite's dock ([site](https://sveltejs.github.io/vite-devtools-svelte/)).
- **Loved:** hold a key, point at an element, see its file, click to open it ([docs](https://github.com/sveltejs/vite-plugin-svelte/blob/main/docs/inspector.md); this option has moved to the new package). `$inspect` prints where a change came from ([docs](https://svelte.dev/docs/svelte/$inspect)).
- **Hated:** request and load data of SvelteKit is missing ([#270](https://github.com/sveltejs/vite-devtools-svelte/issues/270), 16). The agent server cannot be turned off ([#263](https://github.com/sveltejs/vite-devtools-svelte/issues/263)).

### Ember, Solid, Preact, Lit, Qwik and Chrome

- **Ember Inspector 4.17.0, 24 April 2026.** Loved: getters and tracked properties in one list with an icon ([guide](https://guides.emberjs.com/release/ember-inspector/object-inspector/)). Missing: "why did this rerender", asked for since 2019 ([#1007](https://github.com/emberjs/ember-inspector/issues/1007)).
- **Solid DevTools 0.34.5, 21 January 2026.** Loved: the reactivity graph ([README](https://github.com/thetarnav/solid-devtools)). Hated: no Vite 8 support ([#361](https://github.com/thetarnav/solid-devtools/issues/361), 12).
- **Preact DevTools 4.7.2, 25 April 2024.** No release since ([releases](https://github.com/preactjs/preact-devtools/releases)). Hated: fixed column widths ([#483](https://github.com/preactjs/preact-devtools/issues/483)), and it does not say which hook changed ([#141](https://github.com/preactjs/preact-devtools/issues/141)).
- **Lit.** The critic found no official tool, only small unofficial ones such as [Lit Inspector](https://addons.mozilla.org/firefox/addon/lit-inspector/), and no voted complaints.
- **Qwik DevTools 2.0.0-rc.6, 6 December 2026** ([npm](https://www.npmjs.com/package/@qwik.dev/devtools)). The critic named an older version; I corrected it. No user complaints were found.
- **Chrome DevTools.** Any framework can draw its own tracks in the Performance panel ([docs](https://developer.chrome.com/docs/devtools/performance/extension)). Complaints about Chrome were not researched.

## 4. The everyday jobs

**Our numbers were driven** in the real panel from a fresh start; exceptions are named. "Clicks" includes the click on the page that picks an element, not the clicks a user makes in the app anyway.

**Their step counts are my estimates.** The way is documented at the link, the number is not. None of their tools was run. They assume the tool is already open and installed, so they are slightly kind to them.

| Job | Ours, driven | Theirs: way documented, count estimated | Who is better |
|---|---|---|---|
| 1. Find the component of an element | 2 clicks, or Alt+P and 1 click | Angular: inspect icon, click, about 2 ([docs](https://angular.dev/tools/devtools/component)) | equal |
| 2. Change a value | 3 clicks, type, Enter | Angular: pick, right-click the value, type, Enter, about 3 ([docs](https://angular.dev/tools/devtools/component)) | equal |
| 3. Why did the view not update | 2 clicks and a hover nobody tells you about | Angular: pick, Show Signal Graph, look for the missing edge, about 3 ([docs](https://angular.dev/tools/devtools/signals)). Svelte: one line of code, then the Console ([docs](https://svelte.dev/docs/svelte/$inspect)) | our answer is better, theirs is easier to see |
| 4. Which line changed a value | 5 clicks, ends in the fourth stack frame; the last click was not driven | Svelte: one line of code, the Console shows the stack ([docs](https://svelte.dev/docs/svelte/$inspect)). Angular: pick, graph, node, Set breakpoint, about 5 ([docs](https://angular.dev/tools/devtools/signals)) | Svelte |
| 5. Why did it render again | 3 clicks and Alt+U, with old and new value | React: record, stop, choose the component, about 4, after switching the option on once ([source](https://github.com/react/react/blob/main/packages/react-devtools-shared/src/devtools/views/Settings/ProfilerSettings.js)); names only ([source](https://github.com/react/react/blob/main/packages/react-devtools-shared/src/devtools/views/Profiler/WhatChanged.js)) | ours |
| 6. What is slow in this click | 3 clicks; the answer is the last line of text, and wrong after two quick clicks | React: record in Chrome's Performance panel, read the bars, about 3 ([docs](https://react.dev/reference/dev-tools/react-performance-tracks)) | theirs |
| 7. What did an action change, and go back | 3 clicks | Redux: hover the row, Jump, about 1 to 2 ([source](https://github.com/reduxjs/redux-devtools/blob/main/packages/redux-devtools-inspector-monitor/src/ActionListRow.tsx)) | theirs by a click; ours edits state too |
| 8. Why was a route not reached | 3 clicks; the guard's own reason is not shown | Angular documents route details with guards but no history ([docs](https://angular.dev/tools/devtools/router)); no count possible | ours |
| 9. Find a component among 2,025 | no click: Ctrl+K, name, Enter | Angular: search box above the tree, about 1 click and the name ([docs](https://angular.dev/tools/devtools/component)) | ours |
| 10. From the page to the editor | 3 clicks, or 1 click and 2 shortcuts; the Editor button itself was not pressed in the test | Svelte: hold a key, 1 click ([docs](https://github.com/sveltejs/vite-plugin-svelte/blob/main/docs/inspector.md)). TanStack: the same ([docs](https://github.com/TanStack/devtools/blob/main/docs/source-inspector.md)). Both need a Vite plugin | theirs |

## 5. Accepted: 12 points, best value first

Two reminders for whoever plans this. Several points change written specs, which have to follow. Points 5 and 9 touch what the Timeline and Components pages of the guide describe, and `timeline.adoc` holds unfinished edits of the user (question 5).

### 1. The Profiler must never name the wrong handler

- **Effort:** S, panel only. Naming the true handler comes later and needs hook room.
- **Problem:** "click on button "Slow click"" is followed by "Longest script: click → increment() (301 ms)". `slowClick()` took the time (`v2-profiler-slow-interactions.png`). Cause: `src/shared/profile.ts:75`.
- **Change:** use the activity's handler name only when the long script starts with the activity. Otherwise say what is known.
- **Exact words:**
  - Slow interactions: no "Longest script" line when it would only repeat the click in the heading.
  - Long frame: `click on button "Slow click" (301 ms)` when a slow interaction covers it, else Chrome's own name, `BUTTON.onclick (301 ms)`.
  - Activity list: `click → increment() and more`, only when a later event listener caused a long frame in it.
- **Also fix:** "Updated:" and "Show activity" of a slow interaction take the first activity that overlaps and count all its updates (`profiler-tab.ts:995`). Count only updates from the interaction's start on. This was read in code, not driven.
- **Limit:** two events inside the same animation frame may still be mixed up until the hook records each event.
- **Who:** all four critics; both experts put it first. The DevEx expert found the second fault.

### 2. Say why the view does not update, where people look

- **Effort:** S, panel only.
- **Problem:** the reason and the fix exist, but only in the tooltip of a dotted name. Reactivity says "This component has no bound or observed properties." (`job3-reactivity.png`).
- **Change:** when Reactivity has no rows but the component has unobserved state, list that state there. At most five, then "and 3 more". Services, functions and fields that only the view writes are left out. The "(0)" goes in that case.
- **Exact words:** `method: not observed. Changing it does not update the view. Bind it directly, make it @observable, or @watch it.` Once below: `Reads inside a method called from the template are not tracked.` Aurelia 1 keeps its own wording for the fix.
- **Who:** all four critics. UX wanted one sentence for several names and an otherwise empty section hidden; DevEx wanted one line per name and today's sentence kept. I follow DevEx: easier to scan, and the section does not vanish.

### 3. Router History: the selected row explains itself

- **Effort:** M, panel only.
- **Problem:** the failed row `users/fail` is selected and the right side shows `users/1` and `id 1`. The reason is cut. One failure makes three rows (`v2-router-history-failed.png`). A redirect does not say where to.
- **Change and exact words:**
  - First line on the right, never cut: `users/fail failed: User fail could not be loaded`.
  - Final path, Params, Query params and Data are hidden unless that navigation is the current one. Component, Hooks, Sources and Editor stay.
  - `redirected to orders by a guard`. If the target cannot be read, today's words stay.
  - The extra `cancelled` row of a failed navigation is merged into the failed row.
  - The result line of another navigation above the list goes away when a row is selected.
  - Newest first, like Timeline, Messaging and Store.
  - "Use in Navigate" selects `:id` in the field, so you type `2` and press Enter. Tooltip: `Put this route in Navigate, then press Enter`.
- **Who:** all four critics on the failed row; Angular on the redirect; Vue on the param. Both experts found the order of the list.

### 4. Stop stating things that are false or old

- **Effort:** S each, M together. No hook room; the Validation part makes `hook-plugins.js` smaller.
- **Dialogs** says "No dialog is open." while one is open. Read the built-in Dialogs view again when the component tree changes and the view is visible. Panels of other plugins stay as documented.
- **Validation, "Validated" column:** remove it. The Errors table above already names the field. Correct the unit test and the guide.
- **Validation, errors:** after a real blur the tab still said "No errors." until Refresh (driven by the checker). A tree change may not happen here, so a cheap signal must be found. Until then the text says `No errors when last read. Refresh to read again.`
- **Elements pane on an element outside the app** shows two texts, and the second speaks of a tree the pane does not have (`v2-elements-pane-no-component.png`). Cause: `inspector-view { display: block }` beats the `hidden` attribute. Hide the second text.
- **i18n, Missing** looks empty although Keys lists a missing key. New empty text: `Record to list keys the page asks for and does not find. Keys missing from the catalog are in Keys.`
- **Who:** Vue, Angular and the small-tools critic on Dialogs; Vue and Angular on Validation; the experts and the checker found the rest.

### 5. Timeline rows get names

- **Effort:** S, panel only.
- **Problem:** seven of eight DOM event rows read "click" (`v2-timeline-recorded.png`). The filter does not search handlers either (`timeline-tab.ts:237`, read in code).
- **Exact words:** `click → addFromCode()`. Without a named handler: `click button.store-code-btn`. When it threw: `click → fail(): handler threw`.
- **Change:** the filter also finds handlers. The Handler line in the details goes, because the name says it. The stored title stays, because the "Stop recording" rules use it.
- **Who:** all four critics, both experts. Store actions as Timeline rows are not accepted, see section 6.

### 6. The slow part gets the big bar

- **Effort:** M, panel only. Do it after point 1, or the wrong name only gets bigger.
- **Problem:** a click that froze the page for 301 ms opens on an empty chart with a selected 0.3 ms row. The answer is the last line, inside the details of `app`, which reads as if `app` were slow (`job6-stopped.png`).
- **Change:** draw the long frame as the first row and select it after Stop. The "Long frames" block under every other row goes.
- **Exact words:** row `Long frame · click → slowClick()` with `303 ms`; details `Longest script: click → slowClick() (301 ms)` with Sources and Editor. Without a sure name the row reads only `Long frame`.
- **Who:** React, Angular and the small-tools critic. UX wanted the handler as the row's name, DevEx only "Long frame", because only the frame's time is exact. The words above keep both.

### 7. "Log changes" names the line that wrote the value

- **Effort:** M. **Needs room in the hook, and is first in line for it.**
- **Problem:** the Console says `counter.value: 0 → 1` and links to our own script. The pause stops in our minified code, and the app's line is the fourth frame (`job4-console-full-devtools.png`, `job4-paused-full-devtools.png`).
- **Exact words:** `counter.value: 0 → 1 at App.increment app.ts:101`, with the place as a link. The Change row in the Timeline gets `Set from app.ts:101`.
- **Change:** use the code that already names the line for store actions and messages. When no app code is on the stack (Aurelia 1, getters), print the line as today and do not guess.
- **Who:** all four critics; the small-tools critic called it blocking. Both experts. DevEx: the best use of hook bytes on the list.

### 8. Getters stand beside the state

- **Effort:** S, panel only.
- **Problem:** `doubled` is on the page but not under Properties. It is in Internals > Computed, next to the framework's Controller (`v2-components-internals.png`). Evaluate only says "doubled is not defined" (`v2-components-evaluate.png`).
- **Change:** move Computed out of Internals to directly below Properties. Same rows, same `(…)` for a getter nobody has run, hidden when empty.
- **Exact words:** `doubled is not defined. Did you mean this.doubled?`
- **Who:** all four critics. UX wanted getters inside the Properties list, as in Ember. I follow DevEx: moving a section is small and safe, while mixing two kinds of rows is not.

### 9. What is on looks on, and can be turned off in the same place

- **Effort:** S, panel only.
- **Problem:** after "Turn on" in Updates nothing there turns it off (`v2-components-updates-on.png`). The row menu shows "Log changes to console" the same way whether it is on or off (`job4-menu-watching.png`).
- **Exact words:** `Turn off` in the Updates heading, only while the section is open and tracking is on; tooltip `Turn off Track updates (Alt+U)`. In the menu a check mark: `✓ Log changes to console`, `✓ Pause when it changes`.
- **Not taken:** a count in the closed heading. The tree row already shows it.
- **Who:** all four critics; both experts. The experts wanted an icon alone; I take the word, because "Turn on" is a word too.

### 10. "Used by" says what it counts

- **Effort:** S, panel only.
- **Problem:** "Used by (1)" looks complete, but services that inject the service are not counted. This is said only when the list is empty, in a tooltip (`services-tab.ts:734`). Someone may change a service because of it.
- **Exact words:** `Used by components (1)`, always with the tooltip `Services that inject it are not listed.`
- **Who:** the Angular critic alone, and rightly. Both experts agree.

### 11. A quieter tree, and list items you can tell apart

- **Effort:** S for the first part, panel only. M for the second, which **needs room in the hook**, after point 7.
- **Quieter:** the first three rows under `app` are `a[href]` (`v2-components-first-open.png`). Leave out the router's own `href` and `load` attributes. A search for `href` still finds them. The status bar counts only what is listed. No new setting. `if`, `repeat`, `promise` and the app's own attributes stay, because they explain why something is or is not on the page.
- **Tell apart:** for a component directly in a `repeat`, show its key in muted text behind the name, else its first short text, cut at 20 characters: `user-card  John Doe`. The tree search and Ctrl+K find it too. If there is neither, show nothing. "Hide values" applies.
- **Who:** React, Vue and the small-tools critic on the noise; React on the lists. DevEx wanted the text only in a tooltip and the search. I follow UX: a tooltip would repeat the fault this report is about, and conditions behind `if` already look the same way.

### 12. Small words and widths

- **Effort:** S each, M together. Panel only.
- **Messaging:** `counter:cha...` is cut while half the panel is empty (`v2-messaging-messages.png`). The name gets the free room first, the preview the rest. Cut names get a tooltip.
- **Editor buttons:** the tooltip names the target: `Open the component class in JetBrains IDEs (Alt+Shift+O)`. As long as nobody has chosen one, it adds `Change it in Settings > Editor.`
- **Store, origin:** instead of `2 framework frames`: `a template binding or other framework code`. The frames stay behind it. Tooltip: `Record the Timeline to see the event that caused it.`
- **Store, time travel:** earlier action rows get the tooltip `Double-click or press Enter to jump to this state`.
- **Reactivity graph:** when the details open, move the view so that the selected chain is not covered (`v2-components-reactivity-graph-details.png`).
- **Memory:** the first-run paragraph goes as soon as there is a result (`v2-memory-creations.png`).
- **Who:** Angular on Messaging and the graph, Vue on the editor, React on the Store; UX and DevEx on Memory.

### What needs room in the hook

Making room is the known first item of the next round. The order of use I decided:

1. The line that wrote a value (point 7).
2. The true handler for each script in the Profiler (finishes points 1 and 6).
3. The text for list items (point 11).

Candidates after that, not accepted now: old and new text for interpolations in Updates, and the cause of a store action without a Timeline recording.

## 6. Rejected

| Point | Raised by | Reason |
|---|---|---|
| One Record button for Timeline and Profiler | small tools | The switches ask different things of the page. One button would start recordings nobody sees and make the Profiler measure the Timeline's work. Track updates already stays on. |
| Alt+click in the picker opens the editor | small tools | A hidden gesture that costs hook room. One click and two shortcuts do it today. |
| Open on Components, not on Overview | small tools | The user decided for Overview on 19 December 2026, and no new argument came. It shows only until another tab was used. |
| Store actions as Timeline rows | Vue, Angular, small tools | Large, costs hook room and repeats the Store tab. With handler names (point 5) the order is readable. |
| The cause of every store action without recording | React | Costs hook room and gives up a separation made on purpose (`src/hook/timeline.ts:223`). The clearer words in point 12 come first. |
| Values for interpolations, and the first old value, in Updates | React, Vue | A true gap, but it costs hook room. After the three uses above. |
| Jump button on every hovered action row | React, DevEx expert | Selecting an earlier action already shows the button. A tooltip tells the hidden double-click. |
| Search and watch actions inside the graph | Angular | "Chain of <property>" already narrows by name, and "Show row" leads to the row with Log and Pause. |
| Name of the guard that refused | Angular | Large, needs results per hook. Hooks lists the guards, and most routes have few. |
| A real list of services that use a service | Angular | Costs hook room; a guess from fields would again look complete when it is not. |
| Value and State columns in Validation | Angular | "Valid" cannot be told from "never validated". The value is one step away in Components. |
| A "Go" button per route, a form per param | Vue | A second Go for the same thing. Selecting `:id` removes the real obstacle. |
| Ask "Open with" on the first Editor click | Vue | A question in the way of everybody. The tooltip says it before the click. |
| An event for plugins, "my data changed" | Vue | A new programming interface that no plugin author has asked for. |
| Hide `pending`, `then`, `catch` | small tools | Nobody checked whether the tree data can tell the active branch. |
| Remove "Record creations" from Memory | small tools | The reason was wrong: Chrome does not count Aurelia objects. |

## 7. What we do better

- **Why a component updated, with values:** `text ← value 1 → 2 after click button.increment-btn`. React names what changed but not the value ([#22274](https://github.com/react/react/issues/22274)). Angular users ask for a timeline of changes ([#62748](https://github.com/angular/angular/issues/62748)), Ember users for a rerender reason ([#1007](https://github.com/emberjs/ember-inspector/issues/1007)).
- **Leak check that names the cause:** `Still listening on window for "resize" (added in attached())`. No critic found the like elsewhere.
- **Navigation history** with duration, trigger and reason, and "Check match" without navigating. Vue's page view and Angular's route view have no history.
- **Router hooks, request and rendering on one axis** in the Profiler.
- **Store:** values can be edited, and the action names the app's line without setup. Redux users ask for editing (187 reactions), and its call stack is off by default.
- **Finding a component among 2,025** without a click.
- **Unused resources:** a filter exists. It is a much wanted feature in Nuxt DevTools ([#358](https://github.com/nuxt/devtools/issues/358)).
- **No change to the app,** one tool for Aurelia 1 and 2, and Sources and Editor buttons in the plain browser extension.
- **Agents may change the app only when the user allows it.** The switch is off by default.

## 8. Questions for the user

1. **Tab order.** On 18 December 2026 you grouped Components, Services, Resources and put Router and Store after Memory. New argument: at 480 px Router and Store vanish behind "»" while Services and Resources stay, and the Vue critic opens the first two daily and the others about once a month. Both experts propose: Overview | Components, Router, Store | Timeline, Messaging, Profiler, Memory | Services, Resources, i18n, Validation | Plugins | Problems. Change it, or keep it? *I would change it.*
2. **i18n and Validation in the Plugins list.** You decided to keep these rows, and that was confirmed later. New argument: the row's only content is that the thing is elsewhere, a few pixels above, and the names stand on Overview a second time as well. Both experts would remove both. Remove both, only the row on Overview, or keep all? *I would remove both.*
3. **Memory toolbar.** The ruling of round 95 leaves "Check for leaks" last. New argument: it gives the clearest answer in the tab and comes after four other buttons. Put it first? And "Collect garbage", which Chrome has too: leave it, or move it into "More actions"? *I would do both.*
4. **Next round.** Should it be these 12 points, with room in the hook as the first item?
5. **`timeline.adoc`** has your unfinished edits, and point 5 changes what that page describes. May the round edit it, or do you want to do that yourself?

## 9. What nobody checked

- **The other tools were not run.** Their step counts are estimates.
- **No real users were asked.** Four AI roles agreeing is weaker than four people agreeing.
- **Small test apps.** The fixtures have few services, no real guard chains and no large forms. "Used by" was proven in code only.
- **The Editor button** was never pressed, because no IDE may be contacted. What someone without a JetBrains IDE sees is unknown.
- **Tooltips** were read from the page, not seen; headless Chrome does not draw them. Whether Ctrl+K works right after opening the panel, without a click into it, is unknown.
- **Aurelia 1** has no pictures of Memory and Validation. An unknown route there says only "did not start" (`v1-router-history-failed.png`). DevEx suggests adding the answer of "Check match"; not tried.
- **Read in code, not driven:** the wrong "Updated" list of a slow interaction, the Timeline filter without handlers, and whether an old component stays visible under the notice in the Elements pane.
- **The return row in History** ("by link or code" after a failure) reads like a user's action. Whether it can be recognised for certain is open.
- **The dotted underline** marks real problems and harmless fields alike, says the UX expert. Nobody else looked at it.
- **Sizes in the hook** for points 7 and 11 were not measured.
- **Windows high contrast, screen readers and the speed of large apps** were not part of this round.
