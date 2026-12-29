## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the scenarios of the delta; the existing cases of a removed iframe stay unchanged.
- [x] 1.3 The question and the wait.
- [x] 1.4 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.5 Docs in sync: one line in `CHANGELOG.md`; the known limits, if they name the gap.
- [x] 1.6 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] On `frames.html`: reload the iframe ten times while the Components tab is open: "is gone" is never said. Remove the iframe: it is said at once.

## Results

Built on 2026-12-29, panel only.

- Verify 1: reproduced in `sidebar-debug-host.spec.ts`: one `E_NOTFOUND` moved the panel to the top page.
- Verify 2: the current address decides where the top page can read it, else the one the iframe was loaded with. A frame that moved with `pushState` or stands inside another iframe is not found and counts as gone at once, as before.
- Verify 3: read, not tried in Chrome: DevTools answers from the iframe that is left, so no eval fails.
- Verify 4: `src` is read as the resolved address, so a relative one matches. An empty one, `about:blank` and `srcdoc` never match a frame with an app.
- Verify 5: a failed read did close the rows and list the frames again. The rows now stay, and the debug host tells the tab when the wait is over.
- Verify 6: the Elements pane keeps its own search for the frame of the selected element and does not wait. A discovery probe still marks nothing as gone. When it misses a frame the panel reads, the panel asks the same question, else a listing in that moment would end the frame.
- The list of frames keeps this also on a page with one iframe, when the top page is the only document left in the resources: it looks at the frames the panel reads before it answers "top frame only". Not tried in Chrome how often the document leaves the resources.
- The top page is asked again before each new try, so an iframe removed during the wait is gone within 500 ms.
- The question is a text of the panel, not `getFrameHosts()`: one eval, and it works while the hook is not installed in the top page.
- The evals that fail meanwhile are not sent again: the ids in them could name another component of the new document.
- Limit: an iframe of another origin that goes to an address without Aurelia counts as gone 10 s later than before.
- Bytes, unchanged: `hook.js` 256,403, `hook-plugins.js` 19,659, `hook-agents.js` 29,637, `prehook.js` 3,658.
