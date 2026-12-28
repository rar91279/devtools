## 1. Build

- [ ] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [ ] 1.2 Tests first: the line on a component with rows; no line without such fields; a name shows and focuses its sentence; `from-view` only: no underline, tooltip there; one read per selection.
- [ ] 1.3 The line and its buttons.
- [ ] 1.4 The underline: `nameClass` in `property-list.ts` and the name in the flow rows.
- [ ] 1.5 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [ ] 1.6 Docs in sync: `components.adoc` (Not observed, Reactivity); one line in `CHANGELOG.md`.
- [ ] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] both fixtures: `counter`, open Reactivity, press `note` in the line, its sentence has the focus. A `from-view` field has no underline.

## Results

