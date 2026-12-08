# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture (`dist` and `dist-prod` for v2) before e2e. Never assert DOM elements with `toBe`/`toEqual`. `dist/build/prehook.js` stays byte-identical (3753 bytes). Page-facing code inside `try`, the page's error rethrown unchanged.

## 1. Baseline

- [x] 1.1 Recording cost on the starting commit (500 counter clicks, median of 7, two runs, v2 and Aurelia 1) with a Map row expanded in the inspector (the value stays static until the item exists). Record here. Measured with the Map row closed, which runs no ask and is the starting code path; numbers in design.md "Measurements".

## 2. Hook

- [x] 2.1 Failing unit first (D1): an expanded Map that gains an entry is reported once with size and rows, then not again until the next change; a changed value under an existing key is reported; an unchanged Map is not; an id left out of the ask is dropped with its strings; a 100-entry group of a 10 000-entry Map compares 100 previews and one ask takes under 2 ms (median of 7); a throwing getter in one entry answers `{ id, error }` for that id only.
- [x] 2.2 Implement `collectionStamps` in `debug-values.ts` and expose it in `install.ts`.

## 3. Panel

- [x] 3.1 Failing unit first (D2): with one expanded Map row the shell asks once a second; with none, or the inspector hidden, it never asks; closing the last row sends one ask with `[]`; an answer replaces the row's children with the "changed" mark.
- [x] 3.2 Implement D2 (`property-list.ts`, inspector, `devtools-shell.ts`, `sidebar-debug-host.ts`). Built with an expand event and a shell-side walk instead of an id list, see design.md "As built".

## 4. Fixtures and e2e

- [x] 4.1 v2 fixture: a button under `?scopes` that adds a role to `teams[0].roleCounts`; Aurelia 1 fixture: a component with a Map and a Set and add buttons. Rebuild both (v2 `dist` and `dist-prod`).
- [x] 4.2 e2e: v2 `teams[0].roleCounts` expanded, the button adds a role, the new entry shows within 2 s; Aurelia 1 Map and Set the same, three times; no `collectionStamps` eval with every row closed.

## 5. Close

- [x] 5.1 After: repeat 1.1 with the Map row expanded on the item's last commit; numbers here next to the before ones. In design.md "Measurements": within run noise.
- [x] 5.2 User guide and Antora: remove "Map and Set changes inside a property are not pushed live"; one sentence on the 1 s compare of expanded Map and Set rows.
- [x] 5.3 Sync spec `component-live-state`; `openspec validate live-map-set --strict`.
- [x] 5.4 Senior Engineer code-quality review; fix should-fix findings. (Approved, no actionable finding.)
- [x] 5.5 `bun run build` so `dist/` is current.
