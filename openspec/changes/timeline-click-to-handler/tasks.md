## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: plain call, expression, missing method, loaded file, component gone.
- [x] 1.3 The buttons with their shortcuts.
- [x] 1.4 Update or add the e2e spec, do not run it.
- [x] 1.5 Docs in sync: `timeline.adoc`, `open-in-editor.adoc` (now true).
- [x] 1.6 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] both fixtures: record a click, Sources opens the method.

## Results

- **Whose component:** the one whose template holds the binding, on both versions. The slow interactions of the Profiler name the component of the clicked element; Timeline rows do not.
- **Projected content (Aurelia 2 `au-slot`):** its events never name the component that shows the content, so they have no buttons, even when that component has a method of the same name. Tested with real Aurelia in `tests/hook-event-owner.spec.ts`.
- **Loaded file:** its rows have no component id; the page is not asked.
- **Title:** the plan said `<method>()`, the Profiler says `<call>`. One function gives both, `calledMethodOf` in `src/shared/profile.ts`, so the call stands there with its arguments.
- **A call cut by the hook at 120 characters** no longer counts as a plain call when it is cut inside a nested one, also in the Profiler.
- **Limit:** a repeat local with the name of a method of the same component would open that method, as in the Template section.
- Bytes, all unchanged: hook.js 258,936, hook-plugins.js 19,858, hook-agents.js 29,972, prehook.js 3,714.
- Nothing was seen in a browser. The e2e spec is written, not run.
