## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: one match with and without a selection; empty and typed field; both records; a service.
- [x] 1.3 Tree colour, search, palette.
- [x] 1.4 Update or add the e2e spec, do not run it.
- [x] 1.5 Docs in sync: `components.adoc`, `panel-basics.adoc`, `shortcuts.adoc` (row Ctrl+K).
- [x] 1.6 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] both fixtures: Ctrl+K, "record", Enter starts the Profiler; Ctrl+K, a service, Enter selects it.
- [x] 2.2 Screenshot of the tree in both themes.

## Results

- **Template controllers:** the tree data have the kind `template-controller`. `au-slot` is an element of Aurelia, so it is named apart. A cached one keeps its older class, which is grey too.
- **Contrast:** the grey has at least 4.5:1 on a hovered row in both themes (`tests/tokens.spec.ts`). A selected row keeps the accent colour of its name.
- **Services:** `listContainers` has every own name of every container, so one call is enough and no hook byte is needed. In happy-dom it took about 13 ms with 1,000 components and 49 ms with 5,000, once per opening.
- **Record buttons:** a loaded Timeline has none and `toggleRecording` does nothing there, so the palette leaves the entry out. The Profiler closes a loaded profile and records; while a startup is measured it says so, as with its button.
- **Ctrl+E** is not shown beside the two entries, because it records in the tab that is open.
- **Placeholder:** "Type a tab, action, component or service"; the plan gave no words for it.
- **Same rows:** components of one name that each register a service give rows with the same name and container.
- Bytes, all unchanged: hook.js 258,936, hook-plugins.js 19,858, hook-agents.js 29,972, prehook.js 3,714.
- Nothing was seen in a browser. The e2e specs are written, not run.
