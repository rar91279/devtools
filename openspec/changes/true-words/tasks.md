## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first for each text.
- [x] 1.3 The texts.
- [x] 1.4 Update or add the e2e spec, do not run it.
- [x] 1.5 Docs in sync: every page that quotes one of the texts; `troubleshooting.adoc`.
- [x] 1.6 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] the existing specs with the new words.

## Results

- **"Origin res" is true.** It is the badge of a resource row, which Services lists only after Show in Services in the Resources tab: "res" in the Origin column and in the Registration section. It now reads "Resource"; the column is 10ch wide instead of 8ch so that the word fits.
- **Exclude this event:** the type in brackets is the word of the Type column, so a watched change reads "(Change)" and a plugin row has the plugin's label.
- **"type" for "layer"** also in the filter sentence ("No events of the selected types match"), the name of the chip toolbar ("Types"), "All types are off.", "Could not change the types" and the shortcut table. The delta therefore holds five more requirements of the Timeline.
- **Kept:** `layer` in code, storage and agent answers. The notes of `aurelia_timeline` and `aurelia_issues` say "layer" because agents pass a parameter of that name.
- **"Select Root container"** is the title of the link; its accessible name is its text, "Root container".
- **Also "updates" in the docs:** three more places in `components.adoc` and `settings.adoc` said that components re-render.
- **Bytes:** `hook.js` 258,936, `hook-plugins.js` 19,856, `hook-agents.js` 29,974 (1 more, "observed"), `prehook.js` 3,714.
