# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture (`dist` and `dist-prod` for v2) before e2e. Never assert DOM elements with `toBe`/`toEqual`; compare ids, names and attributes. The pre-hook stays byte-identical (3753 bytes).

## 1. Function and text

- [x] 1.1 Failing unit tests: "Request spans the waiting tail", "Request ended before the hook returned", "Probably started", "More than three", the activation repeat and the Ranked "waits for n requests".
- [x] 1.2 D1 `waitedFor` in `src/shared/profile.ts`; D2 text in `profiler-tab.ts`; make 1.1 pass.

## 2. E2E and docs

- [x] 2.1 E2E "Routed component in real DevTools" on v2 once, on v1 three times.
- [x] 2.2 Guide Profiler hook detail paragraph; Antora `profiler.adoc`.

## 3. Close

- [x] 3.1 `openspec validate profiler-waits-for --strict`.
- [x] 3.2 Senior Engineer code-quality review; fix should-fix findings. Approved, no actionable finding.
- [x] 3.3 `bun run build` so `dist/` is current.
