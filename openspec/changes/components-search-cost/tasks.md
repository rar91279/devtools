# Tasks

TDD: write the failing test or the baseline measurement first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture (`dist` and `dist-prod` for v2) before e2e. Never assert DOM elements with `toBe`/`toEqual`; compare ids, names, attributes and numbers. The pre-hook stays byte-identical (3753 bytes).

## 1. Baseline

- [ ] 1.1 E2E harness (D1) on the starting commit: the seven-search series (three runs), a single `user` search (median of 7 after two warm-ups), the panel heap after 50 searches. Numbers here and in `design.md`.
- [ ] 1.2 Two heap snapshots of the panel (after search 1 and 7, D1); name the constructor whose count grows, or record "nothing retained".

## 2. Cause

- [ ] 2.1 Failing unit test "Nothing kept per search" for the type 1.2 named (D2).
- [ ] 2.2 The fix (for example `matchIds` as a field set in `refresh`; `components-tab.ts` and `router-tab.ts` read it); the unit test passes; the tree-view, components-tab, router-tab and messaging-tab unit suites pass unchanged.

## 3. Per-search work

- [ ] 3.1 Failing rendered unit test "Rendered rows keep their names" for a row scrolled in after the search.
- [ ] 3.2 Lazy display fields and row reuse in `flatten` (D3); 3.1 and the existing search, qualifier and keyboard unit tests pass.

## 4. Verify

- [ ] 4.1 E2E "Seven searches" (seventh within 25% of the first) beside `tree-virtualisation-devtools.spec.ts`; the existing search, qualifier, virtualisation and Router Find e2e; the v1 Components search once.
- [ ] 4.2 Re-measure 1.1 on the item's last commit (D4); numbers here and in `design.md`.

## 5. Close

- [ ] 5.1 Move the "search grows per search" note in `backlog.md` to done with the numbers.
- [ ] 5.2 `openspec validate components-search-cost --strict`.
- [ ] 5.3 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 5.4 `bun run build` so `dist/` is current.
