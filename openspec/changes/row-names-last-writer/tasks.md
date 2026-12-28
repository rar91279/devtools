## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Measure. If the bar would break, build the fallback, write the rest into the backlog and change the spec delta.
- [x] 1.3 Tests first: first change, second change, no line, masked value, switched off and on.
- [x] 1.4 Hook, row and link.
- [x] 1.5 Update or add the e2e spec, do not run it.
- [x] 1.6 Docs in sync: `console.adoc`, `components.adoc`.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] v2 fixture: the row names the file and line and opens them; v1 fixture: "logs changes" stays.
- [ ] 2.2 [visual] the link in a row: baseline, a pane of 230 px, both themes, forced colours.

## Results

Verified first:

1. Bytes: 223 were left in `hook.js`. It is 259,865 of 260,000 now, 88 more; 135 are left for item 24. `hook-plugins.js` 19,866, `hook-agents.js` 29,972, `prehook.js` 3,714, all unchanged. The fallback was not needed.
2. The read of the shown values each second carries the watch state, also for open nested rows and Computed. State in Services is read every 2 seconds. So the row names the writer 1 to 2 seconds after the change at the latest.
3. Hide values: the rows of the inspector are not masked themselves. The title is: by the name of the property or of a parent on its path, and by a key in the preview of an object, as in the reactivity graph.

Decided while building:

- The row names the last write only. When the next writer is not known (an edit in the panel, a write in `batch`), "logs changes" comes back, so the row never names an older writer.
- With Pause alone the row reads "pauses on change, set from …". The title is the same, because the Console has the line then too.
- A function without a name is left out of the title.
- Old and new value are cut at 60 characters, as in the Change row of the Timeline (one function, `changePreview`).
- A long badge is cut first; the value keeps at least 6 characters. Within the badge the words around the link are cut before the link, which also keeps at least 6 characters.
- Agents get nothing new: their component state has names and values only, and `aurelia_timeline` already names the writer.

No browser was started; the e2e specs are written and not run.
