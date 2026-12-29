## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Failing tests for the two faults above.
- [x] 1.3 Shared own write and watches by object. All existing watch tests stay green. Measure.
- [x] 1.4 Service targets in the hook, on both versions. Measure.
- [x] 1.5 State rows, badges, "N watched", W and B, `keepProperties`.
- [x] 1.6 Restore after a reload in `watch-keeper.ts`.
- [x] 1.7 Update or add the e2e spec, do not run it.
- [x] 1.8 Docs in sync: `services.adoc`, `console.adoc`, `shortcuts.adoc`, `agent-tools.adoc` for what agents get.
- [x] 1.9 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] real DevTools, both fixtures: log line, link to the line, pause, edit without a pause, reload.
- [x] 2.2 [e2e] the leak check with a watched container service.
- [ ] 2.3 [manual] a pause on a service value in your own app.

## Results

Verified first:

- Two components that watch one service value made two listeners and two lines. A failing test showed it.
- An edit of a nested component value and of a service value paused in our own code. A failing test showed it.
- **Found on top:** on Aurelia 1 every edit in the panel could pause, because its observers report a change in the next microtask, when the mark "own write" was gone. The mark now stays until then.
- `keepProperties` copies the watch fields since round 98; nothing to do.
- Watches are a set of entries plus a `WeakMap` by holder. The set holds an object only while its watch is on; every end of a watch takes it out.
- `setPropertyWatch(instanceId, prop, state)` answers as before. Only when another row owns the watch, the answer also has `setBy`. The panel reports that row to the devtools page, so a watch that Services switched off does not come back after a reload.

Decided while building:

- State shows no "not observed" marks. Most fields of a service are not meant for a template. The tooltip of the name says why a row has no watch; before, that reason was read but shown nowhere, also in the inspector.
- A watch ends with the component whose row switched it on, also when Services showed it. This is the rule for components.
- When the holder was replaced and nothing reported it, switching the watch on again ends the old one. Before, the old object stayed watched and the new one never was.
- "Ping scope" in both test apps also counts `ScopedCounter.count` up, so app code changes a value of a service that a template reads.

What agents get: nothing new. `hook-agents.js` has 28 bytes left. They watch the value through a component that holds the service.

Task 2.2, done 2026-12-29: the test gives the About page a service in its own container, watches it and leaves, on both versions (`leak-check-devtools.spec.ts`). The page is freed and the watch ends. It found a fault: on Aurelia 2 Services did not list the container of a routed page.

Bytes: `hook.js` 258,982 (47 more), `hook-plugins.js` 19,858, `hook-agents.js` 29,972, `prehook.js` 3,714.
