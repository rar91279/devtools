## 1. Build

- [ ] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [ ] 1.2 Tests first: a failure in Timeline and in Problems; gone after the next click; hand-over gone after six seconds (fake timers); nothing for "Opened"; a tab without totals; Router shows one message only.
- [ ] 1.3 The note in the shell, set by `EditorOpener`.
- [ ] 1.4 The footer shows it, also when the tab has neither totals nor Refresh.
- [ ] 1.5 Change the row "did not open the file" in the word table of `design-constraints.md`: "Could not open <file> in your editor: <reason>" is the frame, the sentence of the IDE the reason.
- [ ] 1.6 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [ ] 1.7 Docs in sync: `open-in-editor.adoc`; one line in `CHANGELOG.md`.
- [ ] 1.8 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] both fixtures: a wrong port, Editor in Timeline and in Problems, the sentence is visible and goes with the next click. The port belongs to no program; no real IDE is asked.

## Results

