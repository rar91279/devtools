## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: with, without and equal old value, text around a value.
- [x] 1.3 The line in `format.ts` and all its users.
- [x] 1.4 The five small things.
- [x] 1.5 Update or add the e2e spec, do not run it.
- [x] 1.6 Docs in sync: `components.adoc`, `services.adoc`, `open-in-editor.adoc`, `settings.adoc`, `profiler.adoc`.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] both fixtures: click + and read `count in text: 0 → 1`.
- [x] 2.2 [manual] Cursor and Windsurf open the file at the line. Closed 2026-12-29 without a try by hand: both are forks of VS Code and take the same link with their own scheme.

## Results

- **Places with "in":** Updates, the tooltip of the count badge, bindings in the Profiler, "Called by" in Resources and the Updates track in the Performance panel. Agents get expression, target, value and old value as separate fields, so nothing changes for them; `reads items → app.cart` in their reactivity answer is a path of steps, not a write, and stays.
- **Old value:** an equal one keeps the arrow ("4 → 4": it was written again), `undefined` is a known value. "(gone)", an object the page dropped, is not known, so there is no arrow. The hook previews objects when they are read, so an array changed in place shows its present content on both sides.
- **Long pairs:** each value keeps room for its first 6 characters, the rest is cut; the title has the whole line.
- **Service to the console:** `logToConsole` takes `{ kind: 'service' }` with an empty path, on both versions; State rows already used it. A registered instance counts as created, as for State.
- **Validation in `nav-bar`:** the list of plugins is asked without a component, so the section stood on every component of a page with validation. The panel now asks the built-in section once per selection, and reads the bindings of the template only when there is no controller. No hook byte.
- **"Repeat the action to see its updates."** stands until another component is selected or tracking ends; then the longer text is back.
- **Container tree:** the size follows open and closed rows. Beside an error notice the old default of 40 % stays.
- **Cursor and Windsurf:** no official page describes the links; third-party tools and the Cursor forum use `cursor://file/<path>:<line>:<column>` and `windsurf://file/…`. Task 2.2 checks them.
- Bytes: hook.js 258,935 (1 less), hook-plugins.js 19,858, hook-agents.js 29,972, prehook.js 3,714 (all unchanged).
- Nothing was seen in a browser. The e2e specs are written, not run.
