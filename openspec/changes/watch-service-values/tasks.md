## 1. Build

- [ ] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [ ] 1.2 Failing tests for the two faults above.
- [ ] 1.3 Shared own write and watches by object. All existing watch tests stay green. Measure.
- [ ] 1.4 Service targets in the hook, on both versions. Measure.
- [ ] 1.5 State rows, badges, "N watched", W and B, `keepProperties`.
- [ ] 1.6 Restore after a reload in `watch-keeper.ts`.
- [ ] 1.7 Update or add the e2e spec, do not run it.
- [ ] 1.8 Docs in sync: `services.adoc`, `console.adoc`, `shortcuts.adoc`, `agent-tools.adoc` for what agents get.
- [ ] 1.9 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] real DevTools, both fixtures: log line, link to the line, pause, edit without a pause, reload.
- [ ] 2.2 [e2e] the leak check with a watched container service.
- [ ] 2.3 [manual] a pause on a service value in your own app.

## Results

To be filled in while building.
