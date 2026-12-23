# Comparison: docs/user-guide.md against the Antora pages

Old text: `git show 6e60fda8:docs/user-guide.md` (3,959 lines). Checked by a script that lists every run of three or more words of the guide that no page has, and every sentence whose words no page sentence has; each hit was then judged by hand, against the code where guide and page disagreed.

Verdicts: **same** (the page has every fact), **moved** (the fact was only in the guide and is now on the page), **dropped** (not carried over, with the reason), **kept** (stays in the short guide).

| Section of the old guide | Page | Verdict |
| --- | --- | --- |
| Relationship note, introduction | `index.adoc` | kept, and same |
| Contents | nav | dropped: replaced by the links in nav order |
| 5-minute introduction | `quick-start.adoc` | kept, and same |
| Install; other pages; Opting out | `index.adoc` | Install kept, and same; the two others same |
| Open the inspector; Apps in iframes; Detection notices; Light and dark theme | `index.adoc` | same |
| Narrow layouts | `index.adoc`, `memory.adoc`, `profiler.adoc` | moved to Profiler: the height of the Activities list is remembered |
| Panel basics | `panel-basics.adoc`, `overview.adoc`, `shortcuts.adoc` | moved: Right on the last tab moves to `»`. Dropped as duplicate: the five "tab closed" messages in full (one here, the pattern in `plugins.adoc`) |
| Run a command | `panel-basics.adoc` | moved: what a component row and a "Go to" row do, 50 rows at a time, the list is built when it opens |
| Overview tab | `overview.adoc` | same |
| Component tree; Activations | `components.adoc` | same |
| Inspector | `components.adoc` | moved: a parent container's owner shows in the pane in Elements and Sources; the label of an update opens the nearest row when the buffer dropped the causing one |
| Names with a dotted underline; Scope chain | `components.adoc` | same |
| Reactivity | `components.adoc` | moved: the summary of a from-view row. Dropped as outdated: "a `repeat`, `with` or `if` view is followed only when the controller's own binding reads the value"; the same section says that such a view is listed too when a binding in it reads the value |
| Live values and editing; Force a branch | `components.adoc` | same |
| Log changes and pause on change | `components.adoc` | moved: how to put a value back |
| Services tab | `services.adoc` | moved: a row that ends in "Root" selects the registration in the root container. Dropped as duplicate wording: Origin "while two or more chips are on" (there are two chips, so it is "while Framework is pressed") |
| Resources tab | `resources.adoc`, `aurelia-1.adoc` | same |
| Timeline tab: value converter calls | `resources.adoc`, `sources-pane.adoc` | moved to Resources: the calls get no rows of their own, the Sources pane names the caller |
| Timeline tab: the page load row | `timeline.adoc` | kept: its title "Page loaded at …" (the page still says `page load …`), and that it stands for the router's first navigation |
| Timeline tab: the rest; Restore old value; Exclude rules; Columns; Save and load; Warnings | `timeline.adoc` | same |
| Timeline, Errors | `timeline.adoc` | kept: a failed navigation names its path; a file from a connected folder can be edited and saved. The rest is the same |
| Messaging tab | `messaging.adoc` | moved: the example for a component's own event aggregator |
| Profiler tab | `profiler.adoc` | moved: the bars keep their place on resize; the column names of Differences. Dropped as wrong: "one nothing else names Activity" for both versions (the page is right, only Aurelia 1 uses "Activity") |
| Memory tab | `memory.adoc` | moved: why rows are greyed out. Dropped: `–` for listener counts outside real DevTools (only the test bridge shows it) and how the Aurelia 1 count walks the controllers (internal) |
| Check for leaks | `memory.adoc` | moved: the empty list in the Console, the "(2 instances)" example, the example of a count that grew, logged objects can show up as leaks, "still in memory 12 s after removal", `cache` is on by default |
| Where objects are created | `memory.adoc` | moved: the status bar example, "…, 20,000 with stacks", each row is a call of the one above |
| Router tab | `router.adoc` | moved: the hook buttons stay in the Tab order |
| Store tab | `store.adoc` | same; one sentence of the page stood under Pause and is back under Dispatch |
| i18n tab; Validation tab; Plugins; Plugin API | `i18n.adoc`, `validation.adoc`, `plugins.adoc` | same |
| Elements pane; Sources pane; Highlight, picker and reveal | `elements-pane.adoc`, `sources-pane.adoc`, `picker.adoc` | same |
| Console references | `console.adoc` | moved: `inspectAurelia($0)` works for any element inside a component; DevTools stays on the current panel |
| Settings; Exact versions; Track updates; Performance panel | `settings.adoc` | moved: one table per area in the shortcuts view |
| Record where actions and messages come from | `settings.adoc` | moved: the current text "Origin not recorded · recorded before the setting was on" (the page had the old text) and the two Aurelia 1 packages |
| Open in editor; Open DevTools links in your editor | `open-in-editor.adoc` | same |
| Agent tools | `agent-tools.adoc` | same |
| Keyboard shortcuts | `shortcuts.adoc` | moved: choose Keyboard shortcuts in Settings |
| Aurelia 1 differences | `aurelia-1.adoc`, `router.adoc` | moved: "attach" and "detach" in the Profiler and in saved profiles, the State column of Dialogs (the page had old texts for both) |
| Troubleshooting; Known limitations | `troubleshooting.adoc` | same |
