# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; `scrollIntoViewIfNeeded` before mouse drags. Never assert DOM elements with `toBe`/`toEqual`; compare ids, names, attributes and numbers. The pre-hook stays byte-identical (3753 bytes). Run `tests/spacing.spec.ts` and `tests/styles.spec.ts` (CSS changes).

## 1. Waterfall

- [x] 1.1 Failing unit tests "Quarter drag", "Cap, short drag and Esc" and the rendered ruler title. Not a recording path: no baseline measurement (panel-side).
- [x] 1.2 Pointer handling, band variables and math (D1-D4).

## 2. E2E

- [x] 2.1 "Drag in real DevTools" and "Resize" on the Aurelia 2 fixture.
- [x] 2.2 "Drag in real DevTools" once on the Aurelia 1 fixture.

## 3. Docs and close

- [x] 3.1 Guide Profiler ("Zoom"), Antora `profiler.adoc`; one docs screenshot with a drag band if it can be held.
- [x] 3.2 `openspec validate profiler-drag-zoom --strict`.
- [x] 3.3 Senior Engineer code-quality review; fix should-fix findings. Approved, no actionable finding (roadmap round 30 status).
- [x] 3.4 `bun run build` so `dist/` is current. Done in the round 30 QA build.
