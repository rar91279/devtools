# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. No hook change; `dist/build/prehook.js` stays byte-identical (3753 bytes).

## 1. Baseline

- [x] 1.1 Unit benchmark first: `filtered` for one keystroke on 2 000 rows (500 with loaded children), median of 7; record on the start commit (names only). Start `d555709`: 0.08 ms (test `recomputes one keystroke on 2 000 rows in under 16 ms` in `tests/inspector-view.spec.ts`).

## 2. Filter

- [x] 2.1 Failing units first (D1): match by value, loaded child keeps its parent with only matching children, counts `n of m`, no-match text unchanged, nothing fetched (debug host not called).
- [x] 2.2 Implement D1 in `inspector-view.ts`. The match is `propertyMatches` in `src/sidebar/format.ts`, shared with `flattenProperties` (new `query` argument) so `property-list` prunes the loaded children with the same rule. A parent that matches by itself keeps all its children.
- [x] 2.3 Failing unit (D2): the value match is marked in the rendered row; empty query marks nothing.
- [x] 2.4 Implement D2 in `property-list.ts|html`. New bindable `filter` (lower-cased query): prunes and marks through the existing `mark` code; the Store tab's `mark` is unchanged.
- [x] 2.5 Measure as 1.1; under 16 ms; record here. After: 0.74 ms median (no-match query, so every row and child is checked).

## 3. E2E

- [x] 3.1 v2 fixture: select `user-card`, type a value text from it: only the matching rows show; Aurelia 1 the same once.
- [x] 3.2 `inspector-devtools` filter tests stay green. The inspector filter e2e tests live in `panel-components-live.spec.ts` (`inspector-devtools` has none); new ones there and in `aurelia1-devtools.spec.ts`, 3 of 3 with `--repeat-each=3`.

## 4. Close

- [x] 4.1 User guide and Antora page: the filter matches names and shown values; values never expanded are matched by their shown text only.
- [x] 4.2 Sync spec `component-inspector`; `openspec validate inspector-value-filter --strict`.
- [x] 4.3 Senior Engineer code-quality review; fix should-fix findings. Own review of the diff, nothing to fix. Known limit: a group row of a large array (`[0 … 99]`) matches a digit by its name and then shows all its loaded children.
- [x] 4.4 `bun run build` so `dist/` is current.
