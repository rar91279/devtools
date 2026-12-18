# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files and `bun run lint`; QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 5173, 4180, 4181, 4190, 4191. No new dependency, permission or manifest change; no hook or pre-hook change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Never assert DOM elements with `toBe`/`toEqual` (compare ids and attributes); spacing with `--space-*` tokens only. Commit each finished task.

## 1. Verify first

- [x] 1.1 Design "Verify first": the real DevTools check on both fixtures; result and chosen key in Results. If Alt+K, update proposal, design, spec delta and D5 words before building.

## 2. Palette component

- [x] 2.1 Failing rendered tests (`tests/command-palette.spec.ts`, `createFixture` + `tasksSettled`): words in any order, cap line, arrows wrap with `aria-activedescendant`, Enter runs and closes, Escape closes.
- [x] 2.2 Design D3 and D4: `src/panel/command-palette.ts|html|css`, registered in `src/panel/main.ts`; 2.1 passes.

## 3. Panel wiring

- [x] 3.1 Failing tests: Ctrl+K opens the palette (not with Settings open, also from a text field), the entries hold the bar tabs, the state-named actions and the loaded component rows; "Go to Memory" switches the tab; focus returns on close.
- [x] 3.2 Design D1 and D2 in `panel-app.ts|html` and `components-tab.ts` (`paletteRows()`); 3.1 passes.
- [x] 3.3 e2e in real DevTools (new `e2e/tests/command-palette-devtools.spec.ts`, both fixtures): "Select a component in Chrome" and the Verify-first key check.

## 4. Words and docs

- [x] 4.1 Design D5: `SHORTCUTS` row and `shortcuts.adoc` (`tests/shortcuts.spec.ts` passes); guide and Antora `index.adoc` describe the palette in plain words; `openspec/specs/devtools-panel` gains the requirements at archive time.

## 5. Check

- [x] 5.1 `bun run lint`, `bun x openspec validate command-palette --strict`, `bun run build`.
