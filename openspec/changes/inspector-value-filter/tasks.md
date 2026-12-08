# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. No hook change; `dist/build/prehook.js` stays byte-identical (3753 bytes).

## 1. Baseline

- [ ] 1.1 Unit benchmark first: `filtered` for one keystroke on 2 000 rows (500 with loaded children), median of 7; record on the start commit (names only).

## 2. Filter

- [ ] 2.1 Failing units first (D1): match by value, loaded child keeps its parent with only matching children, counts `n of m`, no-match text unchanged, nothing fetched (debug host not called).
- [ ] 2.2 Implement D1 in `inspector-view.ts`.
- [ ] 2.3 Failing unit (D2): the value match is marked in the rendered row; empty query marks nothing.
- [ ] 2.4 Implement D2 in `property-list.ts|html`.
- [ ] 2.5 Measure as 1.1; under 16 ms; record here.

## 3. E2E

- [ ] 3.1 v2 fixture: select `user-card`, type a value text from it: only the matching rows show; Aurelia 1 the same once.
- [ ] 3.2 `inspector-devtools` filter tests stay green.

## 4. Close

- [ ] 4.1 User guide and Antora page: the filter matches names and shown values; values never expanded are matched by their shown text only.
- [ ] 4.2 Sync spec `component-inspector`; `openspec validate inspector-value-filter --strict`.
- [ ] 4.3 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 4.4 `bun run build` so `dist/` is current.
