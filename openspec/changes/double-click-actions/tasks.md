# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture (`dist` and `dist-prod` for v2) before e2e. Never assert DOM elements with `toBe`/`toEqual`; compare ids, names and attributes. The pre-hook stays byte-identical (3753 bytes).

## 1. Inventory

- [x] 1.1 Fill the D1 table on the starting commit (each handler: action, visible control, key, decision); commit it with `design.md`.

## 2. Controls and keys

- [x] 2.1 Failing rendered tests per gap: "Control and key run the double-click's action"; "Split pane reset by key" if the divider has no key.
- [x] 2.2 D2, D3 per the table; make 2.1 pass.

## 3. E2E and docs

- [x] 3.1 E2E "Changed tab in real DevTools" per changed tab on v2; v1 once for the Components tree.
- [x] 3.2 D4 guide Keyboard shortcuts, Antora `shortcuts.adoc`.

## 4. Close

- [x] 4.1 `openspec validate double-click-actions --strict`.
- [x] 4.2 Senior Engineer code-quality review; fix should-fix findings. Approved, no actionable finding.
- [x] 4.3 `bun run build` so `dist/` is current.
