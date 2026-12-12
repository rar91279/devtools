# Tasks

TDD for tests: the new case runs red against a missing server first. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. No product code; `bun run lint` (zero warnings).

## 1. Dev-server template name

- [x] 1.1 Confirm 4178 is free in every Playwright config and spec (`e2e/`, outside `node_modules`).
- [x] 1.2 Write the dev-server case (D1); run it before the `beforeAll` exists to see it fail, then with it.
- [x] 1.3 5/5 alone; no process left on 4178 afterwards.

## 2. Tab switch count

- [x] 2.1 Run `open-in-aurelia-panel-devtools.spec.ts` `--repeat-each=20` headless on both fixtures; record the `switched` count under `design.md` Results.
- [x] 2.2 If any run switched: find the condition and assert the switch on that path; else record "not automatable headless" in the backlog row (no closing).

## 3. Close

- [x] 3.1 Guide: drop "unit-checked only" from the dev-server sentence if present; Antora the same.
- [x] 3.2 `openspec validate e2e-coverage-gaps --strict`.
- [x] 3.3 Senior Engineer code-quality review; fix should-fix findings. Ran in round 34; the actionable finding (no room for a slow Vite start in the dev-server hook) fixed in `f5ad4573`; ticked at the archive.
- [x] 3.4 `bun run build` so `dist/` is current.
