# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes).

## 1. Refresh on pushes

- [ ] 1.1 Failing unit tests "Two pushes, one pull", "Collapsed costs nothing", "Other component" and the 50-push count (fake timers).
- [ ] 1.2 `pluginTimer` in `notifyPropertyChanged`, cleared in `componentChanged` and `detaching` (D1, D2).

## 2. E2E

- [ ] 2.1 "Validation follows typing" on the v2 fixture's forms page.

## 3. Docs and close

- [ ] 3.1 Guide Plugins ("Inspector sections"), Antora plugins page.
- [ ] 3.2 `openspec validate plugin-section-refresh --strict`.
- [ ] 3.3 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 3.4 `bun run build` so `dist/` is current.
