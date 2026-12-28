## 1. Build

- [ ] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [ ] 1.2 Tests first: a bundle with a map; a map that cannot be read; no app frame; one frame above the app frame; a frame without a place; `type: undefined`; one and two `pipedActions`; no change of the place while it loads.
- [ ] 1.3 `firstAppSite` over `SourceSites`.
- [ ] 1.4 Warning rows and their buttons.
- [ ] 1.5 Folding rules in `stack-trace`.
- [ ] 1.6 "Dispatched from" and "Published from" with a cause and no app frame.
- [ ] 1.7 The payload in the Store.
- [ ] 1.8 Close the row "The first frame of Dispatched from …" in the backlog.
- [ ] 1.9 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [ ] 1.10 Docs in sync: `problems.adoc`, `timeline.adoc`, `store.adoc`; one line in `CHANGELOG.md`.
- [ ] 1.11 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] v1 fixture: a warning names the line of the app and Sources opens it. Both: a dispatch in a template shows only the cause.

## Results

