## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the line on a component with rows; no line without such fields; a name shows and focuses its sentence; `from-view` only: no underline, tooltip there; no further read while closed.
- [x] 1.3 The line and its buttons.
- [x] 1.4 The underline: `nameClass` in `property-list.ts` and the name in the flow rows.
- [x] 1.5 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.6 Docs in sync: `components.adoc` (Not observed, Reactivity); one line in `CHANGELOG.md`.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] both fixtures: `counter`, open Reactivity, press `note` in the line, its sentence has the focus. With Reactivity open, `parity` (Aurelia 2 fixture only) has no underline in both places.

## Results

- Read of the data flow, hook with a real Aurelia 2 app in the unit test DOM, median (first read) of 30: 10 bindings 0.4 ms (4 to 5), 200 bindings 7 to 8 ms (17), 200 bindings and a repeat of 250 rows 44 ms (66), 2,000 bindings about 680 ms. Over the 5 ms, so a closed section reads nothing more than today, and the underline goes once Reactivity or its graph has loaded. Not measured: in Chrome, and on Aurelia 1.
- Dropped with it: the change of "Mark of unobserved state". The spec stays as it was.
- The list leaves out services, functions, nodes, class instances and the fields of built-in controllers, as today, and now also the fields only the view writes.
- A name whose row gives the reason opens and focuses that row, so nothing stands twice.
- The name of a field that only the view writes stays a button without the underline. A click still goes to its row.
- Bytes unchanged: hook.js 259,882; hook-plugins.js 19,866; hook-agents.js 29,972; prehook.js 3,714.
