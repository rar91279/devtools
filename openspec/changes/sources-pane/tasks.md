# Tasks

TDD: write the failing test or the baseline first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`; in e2e `scrollIntoViewIfNeeded` before mouse picks. The pre-hook stays byte-identical (3753 bytes); `manifest.json` unchanged. When CSS changes, run `tests/spacing.spec.ts` and `tests/styles.spec.ts`.

## 1. Baseline and selection hand-over

- [x] 1.1 Baseline: the panel's `?many=1000` selection cost (real DevTools, median of 7 after two warm-ups, three runs) on both fixtures; numbers in `design.md`. Not measured in round 34 (round 34 QA); moved to round 35 `round-34-leftovers`, which measures it and records the numbers there.
- [x] 1.2 Failing unit test for the devtools page: a selection reported by the panel window, then by the Elements pane window; the Sources pane window gets the last one on show (D2).
- [x] 1.3 The selection report from both surfaces and the devtools page hand-over.

## 2. Surface

- [x] 2.1 Failing unit tests for `SourcesApp`: the empty state with no selection; it reads the handed-over id on show; it reads again on `onSelectionChanged`; the inspector is read-only and the note is shown.
- [x] 2.2 `sources.html`, `src/sources/main.ts`, `sources-app.ts|html`; `devtools.ts` creates the pane and wires visibility and streaming (D1, D3); `vite.config.mjs` (D6).
- [x] 2.3 List every hook expression the compact inspector sends and confirm each goes through the hook global (D5); fix any bare name.

## 3. e2e

- [x] 3.1 e2e on both fixtures: select `user-card` in the panel, open Sources and its Aurelia tab, the pane shows `user-card`; pause with CDP `Debugger.setBreakpointOnFunctionCall` on the counter's `increment` from the test's own page connection (test only), the pane shows the counter value at the pause; Resume. v1 three times.
- [x] 3.2 e2e on v2: pause in a function with locals named `window`, `document` and `hook`; the pane still reads.

## 4. Docs

- [x] 4.1 Guide: a "Sources panel" part under Components; Antora `components.adoc`; one screenshot through `e2e/docs/screenshots.spec.ts`; `CLAUDE.md` names three surfaces.

## 5. Close

- [x] 5.1 Re-measure 1.1; record `build/sources.js` bytes in `design.md`. Bytes recorded; the selection cost was not measured (design.md Results).
- [x] 5.2 `openspec validate sources-pane --strict`.
- [x] 5.3 Senior Engineer code-quality review; fix should-fix findings. Ran in round 34; the actionable findings fixed in `70a3ab69` (send the pane's frame when it opens the panel) and `0173e5ea` (skip reads at a pause while the pane is hidden); ticked at the archive.
- [x] 5.4 `bun run build` so `dist/` is current.
