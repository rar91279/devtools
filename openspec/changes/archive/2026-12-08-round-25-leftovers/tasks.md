# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical (3753 bytes).

## 1. Reproduce

- [x] 1.1 Write the D1 loop (`ROW_LOOP=1`) and run it on the starting commit: 25 + 25 + 25 Aurelia 1 panels, 50 more under 4x throttling if none miss. Record the count, the printed evidence and which of D1 (a)-(c) holds here and in `design.md`.

## 2. Fix

- [x] 2.1 Skipped: 1.1 found nothing (0 of 126). Failing unit first for the cause found in 1.1 ((a): adopting an Aurelia 1 app calls the observer's `refresh()` once; (b): a burst that changes a v1 view slot without a new id collects once more and only once; (c): a diff during the first read is applied after it). Skip with the reason if 1.1 found nothing.
- [x] 2.2 Skipped, as 2.1. Implement the fix; Aurelia 2 path unchanged unless the cause is shared.

## 3. Diagnostics

- [x] 3.1 D2: the e2e row-wait helper prints the hook tree, app record versions and tree-changed count on timeout; use it in the two failing tests.

## 4. Close

- [x] 4.1 No product change, so the last commit runs the same code as the 0 of 126 count; the loop stays for QA. After: rerun 1.1 on the item's last commit; numbers next to the before ones (target 0 missing rows).
- [x] 4.2 195/195 (65 tests x3), then 11/11 with 0 of 25 and 0 of 5 failed-activation misses. E2E: `aurelia1-devtools`, `aurelia1-hook` and `open-in-editor-devtools` three times; `failed-activation-row-devtools` and `panel-components-live` once.
- [x] 4.3 Sync spec `component-tree-ui`; `openspec validate round-25-leftovers --strict`. If not reproduced, change the backlog watch row with the counts instead and drop the "Navigation adds the row" e2e scenario from the spec.
- [x] 4.4 Test-only diff; no should-fix findings. Senior Engineer code-quality review; fix should-fix findings.
- [x] 4.5 `bun run build` so `dist/` is current.
