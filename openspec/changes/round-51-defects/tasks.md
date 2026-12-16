# Tasks

TDD: the failing test first. Developers run only the touched spec files and `bun run lint` (zero warnings); QA runs the full suite once. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency or permission; pre-hook untouched. Runs first in round 52. Commit each finished task.

## 1. R51-1 origin after a reload

- [x] 1.1 Failing unit test in the shell spec: after `onInspectedPageNavigated`, `getPageUrl` rejects twice then answers `http://localhost:5173/`; `editor.origin` never becomes null, the root and stars of that origin stay, and a second origin answer switches them (fake timers).
- [x] 1.2 Design D1 in `src/sidebar/devtools-shell.ts`; grep every `refreshStars` caller (attach, frame change, navigation); clear the retry timer on detach; 1.1 passes.
- [x] 1.3 E2e: `dev-server-editor-devtools.spec.ts` "user-card and app open their class files, also after a reload" passes on its own run, with no test change.

## 2. R51-2 names at 200 px

- [x] 2.1 Design D2 in `src/sidebar/styles/property-rows.css`.
- [x] 2.2 E2e: `sidebar.spec.ts` "fits 200px without horizontal scroll" passes; add a check that `anExtremelyLongBindablePropertyName…` is ellipsized (`scrollWidth > clientWidth` on the name) while its value and buttons sit inside the row, and that at 400 px a 12-character name is not cut.
- [x] 2.3 The round 51 narrow-pane checks (`ui-ux-polish` e2e for names in the Sources and Elements panes) stay green.

## 3. Check

- [x] 3.1 `openspec validate round-51-defects --strict`; record D3 (Record creations 20-user numbers) as a watch line in the round 52 QA instructions.
