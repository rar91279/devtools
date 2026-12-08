# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## 1. Hook

- [x] 1.1 Unit first (D1): with Log changes on and the Events layer recording, one change adds one row with title, component, `from`/`to` previews and bounded values; recording off or Events off adds none; a 10 000-item array value is bounded; with Break on change the row is pushed before the pause.
- [x] 1.2 Implement D1 (`onChange` in `property-watch.ts`, `recordChange` in `timeline.ts`, wiring in `install.ts`).

## 2. Panel

- [x] 2.1 Unit first (D2): a watched-change row reads "Change" with `1 → 2`; its detail shows the old and new values; the Events chip title names watched changes.
- [x] 2.2 Implement D2.

## 3. Close

- [x] 3.1 E2E: on the v2 fixture turn on Log changes for the counter's `value`, record, click + twice: two Change rows `1 → 2` and `2 → 3`; Aurelia 1 the same, three times.
- [x] 3.2 User guide and Antora page (Timeline Events layer and Watch section).
- [x] 3.3 E2E: `timeline`, `property-watch`, `property-watch-devtools` specs green.
- [x] 3.4 Sync specs `timeline-recording`, `timeline-tab-ui`; `openspec validate watched-changes-timeline --strict`.
- [x] 3.5 Senior Engineer code-quality review; fix should-fix findings. Done (round 24 QA): approved, three findings, none to fix.
- [x] 3.6 `bun run build` so `dist/` is current.

## Results

- Pre-hook unchanged at 3753 bytes.
- Unit, written first and seen failing: `hook-property-watch.spec` (onChange before the pause), `hook-timeline.spec` (row shape, no row and no sanitize call without the Events layer, a 10 000-item array bounded to 50 items plus the "[...9950 more]" marker, preview at most 60 characters), `timeline-tab.spec` (Change word and `counter.value: 1 → 2`, detail and payload, chip title). `hook-property-watch`, `hook-timeline`, `hook-watch`: 165 pass; `timeline-tab`: 88 pass.
- E2E: new `e2e/tests/watched-changes-timeline-devtools.spec.ts` (real DevTools; Aurelia 2 two clicks, Aurelia 1 three clicks, no row after Stop) 2/2. `timeline`, `property-watch`, `property-watch-devtools`, `timeline-navigation-devtools`: 41/41.
- Recording cost (RC1 method, real DevTools, panel open, Timeline recording all layers, 500 counter clicks, median of 7):

| | Before (`40f114d`) | After |
| --- | --- | --- |
| v2, no watch | 10.2 ms | 10.9 ms |
| v2, Log changes on `value` | 70.4 ms | 68.3 ms |
| v1, no watch | 12.4 ms | 14.9 ms |
| v1, Log changes on `value` | 8.3 ms | 8.7 ms |

  The spread inside each set of 7 runs (for example 6.6-16.3 ms) is wider than any before/after difference, so the change adds no measurable cost. With a watch on, the cost on Aurelia 2 is the console line DevTools formats, the same before and after.
