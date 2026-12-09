# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture (`dist` and `dist-prod` for v2) before e2e. Never assert DOM elements with `toBe`/`toEqual`; compare ids, names and attributes. The pre-hook stays byte-identical (3753 bytes).

## 1. Baseline

- [x] 1.1 Filter time on the tree-stress page (1 000 rows) for `user`, median of 7, on the starting commit.

## 2. Qualifiers

- [x] 2.1 Failing unit tests: "Parser", "Errors and updates", "Exclusion keeps matching children", "Unknown qualifier".
- [x] 2.2 D1-D3, D5 in `components-tab.ts|html` and `tree-view.ts`.

## 3. Stars

- [x] 3.1 Failing unit tests: "Toggle and badge" (rendered), "Cap".
- [x] 3.2 D4 in `preferences.ts`, `components-tab.ts` (`badgesOf`) and `inspector-view.html|ts`.

## 4. E2E and docs

- [x] 4.1 E2E "Stars survive reopening DevTools" on v2 once and v1 three times; "Errors in real DevTools" on v2.
- [x] 4.2 Guide Components search (qualifier list, stars), Antora `components.adoc`; filter time after (`is:starred user`), into `design.md`.

## 5. Close

- [x] 5.1 `openspec validate tree-stars-and-qualifiers --strict`.
- [x] 5.2 Senior Engineer code-quality review; fix should-fix findings. Changes asked, two findings fixed: qualifier lookup by own key (`596f296`) and one tree walk per search (`51d98f9`).
- [x] 5.3 `bun run build` so `dist/` is current.
