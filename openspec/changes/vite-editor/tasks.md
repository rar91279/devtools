## 1. Build

- [ ] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [ ] 1.2 Tests first: default on a Vite page and on others; a stored choice; base path; line and column; 200, 404, HTML, no answer; the link handler; Settings without port; the words.
- [ ] 1.3 Say whether the frame comes from a Vite dev server, from the read that proves versions.
- [ ] 1.4 Preset, default and the request.
- [ ] 1.5 Settings and the link handler.
- [ ] 1.6 Go through every browser test that presses Editor on a fixture and stub it; list them in Results.
- [ ] 1.7 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [ ] 1.8 Docs in sync: `open-in-editor.adoc`, `settings.adoc`; one line in `CHANGELOG.md`.
- [ ] 1.9 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] a server of the test's own with `@vite/client` and a fake `/__open-in-editor`: the click sends file and line, the sentence shows, a chosen editor wins. No real editor starts.

## Results

