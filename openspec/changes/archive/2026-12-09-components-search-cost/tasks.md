# Tasks

TDD: write the failing test or the baseline measurement first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture (`dist` and `dist-prod` for v2) before e2e. Never assert DOM elements with `toBe`/`toEqual`; compare ids, names, attributes and numbers. The pre-hook stays byte-identical (3753 bytes).

## 1. Baseline

- [x] 1.1 E2E harness (D1) on the starting commit: the seven-search series (three runs), a single `user` search (median of 7 after two warm-ups), the panel heap after 50 searches. Numbers here and in `design.md`.
- [x] 1.2 Two heap snapshots of the panel (after search 1 and 7, D1); name the constructor whose count grows, or record "nothing retained". Nothing retained; the cost is views built for ~2 000 hidden rows (design.md "Measured").

## 2. Cause

- [x] 2.1 Failing unit test "Only shown rows rendered" (replaces "Nothing kept per search": nothing was retained).
- [x] 2.2 The fix (for example `matchIds` as a field set in `refresh`; `components-tab.ts` and `router-tab.ts` read it); the unit test passes; the tree-view, components-tab, router-tab and messaging-tab unit suites pass unchanged.

## 3. Per-search work

- [x] 3.1 Failing rendered unit test "Rendered rows keep their names" for a row scrolled in after the search.
- [x] 3.2 Lazy display fields and row reuse in `flatten` (D3); 3.1 and the existing search, qualifier and keyboard unit tests pass. Not built beyond the badge-less `ariaLabel`: `flatten` no longer shows in the profile once hidden rows are not rendered.

## 4. Verify

- [x] 4.1 E2E "Seven searches" (median of searches 5 to 7 within 2x the median of 1 to 3 plus 10 ms, median under 60 ms) beside `tree-virtualisation-devtools.spec.ts`; the existing search, qualifier, virtualisation and Router Find e2e; the v1 Components search once.
- [x] 4.2 Re-measure 1.1 on the item's last commit (D4); numbers here and in `design.md`.

## 5. Close

- [x] 5.1 Move the "search grows per search" note in `backlog.md` to done with the numbers.
- [x] 5.2 `openspec validate components-search-cost --strict`.
- [x] 5.3 Senior Engineer code-quality review; fix should-fix findings.
- [x] 5.4 `bun run build` so `dist/` is current.
