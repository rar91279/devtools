## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the scenarios of the delta, also with the selection in the top page.
- [x] 1.3 The restore for a frame; the end of the picker.
- [x] 1.4 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.5 Docs in sync: the page about frames in the guide, if it names the gap; one line in `CHANGELOG.md`.
- [x] 1.6 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] On `frames.html` and `frames-v1.html`: select a component in the iframe, reload only the iframe: the same component is selected again. Reload it while picking: Pick is off.

## Results

Built on 2026-12-29, panel only.

- Verify 1: both reproduced. The id stayed (`components-tab-frames.spec.ts`), and so did the picker (`sidebar-debug-host.spec.ts`).
- Verify 2: a path counted same-name roots over the top page and all frames. It now counts within its own frame and remembers that frame.
- Verify 3: a selection in the top page and a selected frame row stay. A frame that is not the selected one tells no reload.
- Verify 4: the tab reads the frame every 500 ms for up to 10 s, and at every tree change. Its old rows stay until the new document has an app, as for a page; then the 5 s start. A read that ran during the reload is dropped.
- Verify 5: the first component of the top page ends the restore, also when there is none.
- Verify 6: such a click finds the path in the new document of the frame.
- Verify 7: a measurement is of the top page only; a frame reload does not touch it.
- The panel now drops the shell's selection at a frame reload, as at a page reload. Without that the old id came back when nothing was found.
- The new document can have another address: the restore goes on in the frame the panel then has selected.
- After a reload of the page a component in an iframe is looked for in that iframe only, when the panel lists the same address again.
- Left open: the error, warning and update counts of the old document stay on the rows of the frame (backlog, "Found while building").
- Bytes, unchanged: `hook.js` 256,403, `hook-plugins.js` 19,659, `hook-agents.js` 29,637, `prehook.js` 3,658.
