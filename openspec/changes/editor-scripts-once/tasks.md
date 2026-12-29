## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the scenarios of the delta and those of round 101 unchanged.
- [x] 1.3 The memory of the last look.
- [x] 1.4 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.5 Docs in sync: one line in `CHANGELOG.md`.
- [x] 1.6 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] The Vite page after a reload: one click finds the file, with the stub of the round 101 spec. No real editor.

## Results

Built on 2026-12-29, in the panel, the Elements pane and the DevTools page. No hook code changed.

- Verify 1: true. Two clicks read a script without a source map three times: at first, once more, and again at the second click. Now two times.
- Verify 2: the list of addresses of `scripts()` is enough. Originals that DevTools adds later are not part of it: the first look reads a new address anyway.
- Verify 3: nothing tells the panel of it, and nothing has to. A changed class has another text, so it gets its own second look. Vite also serves a changed module under a new address.
- Verify 4: true, it is the same function; tested in `devtools-panel.spec.ts`.
- Verify 5: remembered by the text that is looked for and the list. By the list only, a look for one class could stop the one for another class. So each class without a file costs one more read, not each click.
- Verify 6: the scenario holds, its test is unchanged.
- The risk in the design: a second look counts only when `document.readyState` is "complete". The page is asked only when the kept scripts led nowhere.
- Added: a reload of only the selected iframe allows one more look. The kept texts stay, as before.
- One test of round 101 changed: "and again at the next click" is now "and not again".
- A source map that could not be loaded counts as "no file" too, so a short network error lasts until a reload or another script. Before, the next click asked again.
- E2E: nothing visible changed. `dev-server-editor-devtools` covers the Vite page after a reload with the stub and stays as it is; not run.
- Bytes unchanged: `hook.js` 257,318, `hook-plugins.js` 19,659, `hook-agents.js` 29,634, `prehook.js` 3,658.
