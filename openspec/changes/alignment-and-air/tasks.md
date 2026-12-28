## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Search fields, heads and fields.
- [x] 1.3 Lists, tables and labels.
- [x] 1.4 Shortcuts page and single spots.
- [x] 1.5 Forced colours.
- [x] 1.6 Update or add the e2e spec, do not run it.
- [x] 1.7 Docs in sync: one sentence in `settings.adoc`; the QA renews the pictures.
- [x] 1.8 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 Screenshots of all tabs in light and dark, at 554 px and wide, once with forced colours.
- [ ] 2.2 [e2e] left edge of the list text in all tabs.

## Results

- Every point was true by the style rules and the pictures of the audit; none was dropped. The list text stood at 10 px only where a row had the 2 px stripe of the Timeline, so Problems, Store, the header of Resources and Validation were at 8 px too and moved along.
- Deleted before adding: the palette uses the shared search row and has no field rules of its own; seven rules for the look of single fields gave way to one in `base.css`; five rules for full-width tables gave way to the class `list-pane`.
- The magenta box of the palette came from the shared focus ring, which stands later in the built file than `outline: none` of the palette.
- The stripe of a Timeline row is a shadow now. Forced colours leave a shadow out, but draw even a transparent border: that was the white edge.
- Memory's table fills its pane like the other tables, and keeps 8 px to the sentence above and the section below.
- The colon keeps the 4 px of the value rows in Definition, Route and the changes of the Store.
- The shortcuts are one table with a heading row per area, so the requirement "Keyboard shortcuts view" changed too.
- The Timeline's button lost its own accessible name; its title still says "Start recording (Ctrl+E)".
- Left as it is: in a narrow component header the name and its kind are still cut together; tables inside a section stay on the edge of that section; the palette's rows keep a transparent border, which forced colours draw.
- Bytes: hook.js 258,936, hook-plugins.js 19,856, hook-agents.js 29,972, prehook.js 3,714, all unchanged.
- Nothing was seen or measured in a browser. `e2e/tests/alignment-devtools.spec.ts` does that in the QA.
- Checkpoint: the shared field rule had lost the mark of an invalid field in forced colours, where the colour of the danger border is the one of every border. It has a dashed outline there now.
