## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the scenarios; Preserve log on and off; Store with and without keeping; a profile from before.
- [x] 1.3 The highlight.
- [x] 1.4 The signal and the three tabs.
- [x] 1.5 The Timeline with the signal.
- [x] 1.6 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.7 Docs in sync: the pages of Timeline and Messaging, if they name the limit; one line in `CHANGELOG.md`.
- [x] 1.8 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.9 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] both fixtures with an iframe: record, reload only the iframe, follow the links of old and new records in Store, Messaging, Profiler and Timeline.

## Results

Verify first:

1. True, with tests in `panel-app.spec.ts` since 813d8c93; nothing built.
2. True for every tab but Components: `followFrame` mounts them again, the Profiler with its profile too.
3. Used so: `sender.documentId` tells the documents apart. The check does not depend on `frameId`; `timeOrigin` of the frame decides, so two iframes with one address do not count as reloads. The e2e test shows it in Chrome.
4. Both orders happen. A batch of an unknown document is held until the page and then the frame said their `timeOrigin`, so the tabs are told first. When a read of the Timeline is first, it asks the host for the same check.
5. Only Components (with Startup) skips a reload of the frame. i18n and Validation read the selected frame, so they do run; i18n stops showing a recording that the new document does not have. Problems is read again.
6. Not quite: when the batch of the new address comes first, the host already followed the frame to it. That counts as a new page too.

Different from the design:

- A reload would often have made the frame "gone": the frames are listed again 300 ms after a new document, and an app that starts later was not found. The panel now waits up to 10 s, only after a reload.
- Two more links could reach a component of the new page, also after a reload of the whole page: the owner of a subscriber on an old message, and *Select in Components* of an old profile.
- `highlightId(item, page)` is a method with the page as argument, not a getter: each row needs its own answer. `highlight-source` lets go of an id that its row loses, else a later leave would outline it again.

No byte in the hook: `hook.js` 259,696, `hook-plugins.js` 19,994, `hook-agents.js` 29,953, `prehook.js` 3,702.

The e2e test "a reload of the iframe alone is a new page" in `iframe-apps-devtools.spec.ts` covers Messaging and the Timeline for both versions, not run. QA task 2.1 still has to follow a link of Store and Profiler.
