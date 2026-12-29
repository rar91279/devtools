## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: `const` in a loop, in a nested function and in a text, a template and a regular expression; a file without `const`.
- [x] 1.3 The step in `vite.config.mjs`; measure all four files.
- [x] 1.4 The unit tests of hook, plugins and agent tools pass without a change to them.
- [x] 1.5 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.6 Docs in sync: `docs/development` or the page that names the bars, when it describes the build; one line in `CHANGELOG.md` is not needed, because no user sees it.
- [x] 1.7 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.8 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] The whole browser suite runs against the built scripts, on both fixtures.

## Results

Built on 2026-12-29, default of ASK USER 1.

| File | Before | After | Left |
|---|---|---|---|
| `hook.js` | 259,971 | 256,403 | 3,597 |
| `hook-plugins.js` | 19,977 | 19,659 | 341 |
| `hook-agents.js` | 29,953 | 29,637 | 363 |
| `prehook.js` | 3,702 | 3,658 | 438 |

- The old and the new files differ only in `const` and `let`; no `const` is left. esbuild finds no assignment to a constant in the old files, so no line could throw before and pass now.
- Verify 3: the build stamp is a hash of the sources, put in before the minifier, so the step does not change it. The step stands after the wrapping and before the bar.
- Verify 6: no source map is made for a page script.
- 1.5: no browser spec is needed. Nothing visible changes, and the whole suite runs against the built scripts.
- No code was merged by hand: the goal is reached.
