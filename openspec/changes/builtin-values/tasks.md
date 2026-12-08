# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture (`dist` and `dist-prod` for v2) before e2e. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes).

## 1. Baseline

- [x] 1.1 Fixture `?values` (D6) on both fixtures, then measure on the starting commit: page time of selecting `value-zoo` and of expanding `samples` (median of 7), panel heap after collection with `samples` expanded; record in this file.

  Before (fb18198, headless test Chromium, which has `Temporal`):
  - Selecting `value-zoo` (hook `getCustomElementInfo`, median of 7): 38.2 ms on Aurelia 2, 35.2 ms on Aurelia 1. Previews read `Uint8Array {0: 0, 1: 0, …}`, `ArrayBuffer {}`, `WeakMap {}`, `Promise {}`, `PlainDate {}`.
  - Expanding `samples` never finishes: the `indexOf` de-dup is quadratic. Measured in bun on the same code: 10 000 items 162 ms, 20 000 581 ms, 40 000 2617 ms, so 1 000 000 items would take about 27 minutes of frozen page.
  - Panel heap with `samples` expanded: not measurable before, as the expansion never returns.

## 2. Previews and payloads

- [x] 2.1 Failing unit tests: "Preview texts", "Large typed array preview stays cheap" (spy on `Object.keys`), "Payload and Copy".
- [x] 2.2 D1, D2, D5 in `value-preview.ts` and `sanitize.ts`; `typeClass` if a row colour needs it.

## 3. Rows

- [x] 3.1 Failing unit tests: "Million items", "Item edit", "BigInt items", "WeakMap row is a leaf", "Fifty thousand keys".
- [x] 3.2 D3 and D4 in `debug-values.ts` (through `rangeRows` and the existing path edit).

## 4. E2E and docs

- [x] 4.1 E2E "Value zoo in Chrome" on v2; Aurelia 1 once (shared code); selecting `value-zoo` stays under 50 ms page time.
- [x] 4.2 User guide and Antora Inspector page: "Built-in values" list.
- [x] 4.3 After: rerun 1.1 on the item's last commit; numbers next to the before ones.

  After (d5740ba, same machine and Chromium):
  - Selecting `value-zoo`, median of 7: 0.5 ms on Aurelia 2 (38.2 before), 0.3 ms on Aurelia 1 (35.2 before).
  - Expanding `samples`, median of 7: 0.5 ms on Aurelia 2 and 0.2 ms on Aurelia 1 (about 27 minutes before, never finished).
  - Panel heap after collection with `samples` expanded into its 100 groups: 14.0 MB on Aurelia 2, 13.6 MB on Aurelia 1 (not measurable before).

## 5. Close

- [x] 5.1 `openspec validate builtin-values --strict`.
- [x] 5.2 Senior Engineer code-quality review; fix should-fix findings.
- [x] 5.3 `bun run build` so `dist/` is current.
