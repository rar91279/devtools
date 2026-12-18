# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files and `bun run lint`; QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency, permission or manifest change; no hook or pre-hook change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Builds after `round-57-leftovers`. Commit each finished task.

## 1. Verify first

- [ ] 1.1 Design D1 for Resources; record the answer in Results (and, if not buildable, in the backlog Round 58 row).

## 2. Store

- [ ] 2.1 Failing unit tests: header labels, Action cannot be hidden, hiding Changes adds `col-hidden-changes`, a drag sets `--col-time` and re-renders no row, saved under `store`.
- [ ] 2.2 Design D2 and D3 for `store-tab`; 2.1 passes.

## 3. Messaging

- [ ] 3.1 Failing unit tests for `messaging-messages` and `messaging-subscribers` as 2.1.
- [ ] 3.2 Design D2 and D3 for both Messaging lists; 3.1 passes.

## 4. Router history

- [ ] 4.1 Failing unit tests for `router-history` as 2.1.
- [ ] 4.2 Design D2 and D3 for the history list; 4.1 passes.

## 5. Resources (only if 1.1 says buildable)

- [ ] 5.1 Failing unit tests: Name width, On page hideable, the Components tree unchanged (no new class or cell).
- [ ] 5.2 Design D2 and D3 for `resources-tab`; 5.1 passes.

## 6. E2e and docs

- [ ] 6.1 Real-DevTools e2e on both fixtures: in Store, Messaging (both lists) and Router history drag a column edge, hide a column from the header context menu, reopen DevTools, widths and hidden column stay, Reset columns.
- [ ] 6.2 User guide and Antora pages for Store, Messaging, Router (and Resources); docs screenshots; `openspec/specs/table-columns` purpose line names the new tables.
- [ ] 6.3 `bun run lint`, `bun x openspec validate list-columns --strict`, `bun run build`.
