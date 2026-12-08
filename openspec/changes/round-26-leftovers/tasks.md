# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical (3753 bytes).

## 1. First tree read

- [x] 1.1 Baseline: extend the `ROW_LOOP=1` loop (`e2e/tests/v1-row-flake-devtools.spec.ts`) with 25 panels opened as the page navigates; run 75 + 25 on the starting commit; record misses and the Components tab state of each in `design.md` (D1).
- [x] 1.2 Failing unit tests in the Components tab spec for the three unit scenarios of "First tree read on open retries" (null then tree; no app 21 times; answer at once).
- [x] 1.3 D2: arm `navigationRetries` in `attaching` before the first `loadComponentTree()`; make 1.2 pass.
- [x] 1.4 After: rerun 1.1 on the item's last commit; numbers next to the before ones (target 0).

## 2. Alt+C once

- [ ] 2.1 D3: the v1 Messaging test waits for panel focus and presses Alt+C once; run it 20 times. If a press misses with focus held, add the failing unit test for the shortcut's cause and fix it.

## 3. Store records per click

- [ ] 3.1 D4: count v1 Store records against dispatches after 1, 10 and 100 clicks; record the result in `design.md`; fix a duplicate with a failing unit test first, else no change.

## 4. Close

- [ ] 4.1 E2E: `aurelia1-devtools` three times, `panel-components-live` and `failed-activation-row-devtools` once.
- [ ] 4.2 User guide: no change unless 2.1 or 3.1 changes behaviour (the retry is invisible beyond "Looking for Aurelia…").
- [ ] 4.3 `openspec validate round-26-leftovers --strict`.
- [ ] 4.4 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 4.5 `bun run build` so `dist/` is current.
