# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture (`dist` and `dist-prod` for v2) before e2e. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes).

## 1. Hook

- [x] 1.1 Failing unit tests: "Setter row is a typed, editable row", "Object value" (hook side), "Aurelia 2 write goes through the observer" and "Aurelia 1 write runs the setter" against `setPropertyPath`.
- [x] 1.2 D1: `extractComputedProperties` adds `row`; `ComputedPropertyInfo` gains the optional `row`.

## 2. Inspector

- [x] 2.1 Failing rendered tests (`createFixture`): a setter row renders through `property-list` with its value and editor; getter-only rows render as before; the row keeps Open in Sources, Log changes, Pause when changes and Log to console; a throwing setter's message shows at the row; after a commit the row shows the re-read value.
- [x] 2.2 D2 and D3 in `inspector-view.ts|html`; record the D2 choice in this change's `design.md`.

## 3. Fixture, e2e and docs

- [x] 3.1 D4: the getter/setter pair on both fixtures after the `grep` check.
- [x] 3.2 E2E "Edit through the setter in Chrome" on v2; Aurelia 1 three times.
- [x] 3.3 User guide (Computed row text: setter rows show and edit their value; getter-only rows still show no value) and the Antora Inspector page; docs screenshot of the Computed section with a setter row.

## 4. Close

- [x] 4.1 `openspec validate computed-setters --strict`.
- [x] 4.2 Senior Engineer code-quality review; fix should-fix findings. Own review of the diff (no separate reviewer): no should-fix finding left; the layout fix 13be435 came out of it.
- [x] 4.3 `bun run build` so `dist/` is current.
