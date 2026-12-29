## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: cause with handler, dispatch in a template, without handler, gone row, loaded file; one, two and three names; closed section with 6, 0 and tracking off; the texts.
- [x] 1.3 `Caused by` in Details and in the error detail.
- [x] 1.4 `updateLine` for interpolations.
- [x] 1.5 The number of the closed section and the text for "off".
- [x] 1.6 The tooltip in the row menu.
- [x] 1.7 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.8 Docs in sync: `timeline.adoc`, `components.adoc` (Updates); one line in `CHANGELOG.md`.
- [x] 1.9 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] both fixtures: record, click a publishing button, the publish row names the click and its method; `Updates (n)` equals the tree row.

## Results

Verify first:

1. True. A publish and a navigation have no handler, so their label stays.
2. The hook sends the whole template text, `${first} ${last}`, cut to 120 characters. An expression that is no plain name or path, such as a value converter or a condition, is left out and counts for the "…". Without any plain name the row reads as before.
3. Not in the inspector: only the Components tab held the number, and the Elements and Sources panes have no tree. The inspector now reads the page's counts on a selection, when tracking turns on and when the surface is shown again, and follows the pushes in between, at most every 250 ms. So all three surfaces show it. Clear counts empties it.

Decided while building:

- The words of a handler are cut at 120 characters in the Timeline and at 60 in Messaging, because the row keeps more of it. Up to there both are the same.
- A loaded file holds no usable component ids, so the words name the component by its name alone.
- The tree badge's tooltip uses the same line and names the property too.
- The text for "off" is longer, so it wraps beside the button in a narrow pane instead of pushing the button below it.
- Clear counts also empties an open Updates list; before, the old rows stayed until the next update.
- The Profiler's "Caused by click button.save" was not part of the point and stays.
- Agent tools: messages, store actions and the changes of a watched value already carry the event with its handler. The other Timeline rows keep the label and the id of the causing row, which has the handler. Nothing was added.

Bytes: hook.js 259,882; hook-plugins.js 19,866; hook-agents.js 29,972; prehook.js 3,714, all unchanged.
