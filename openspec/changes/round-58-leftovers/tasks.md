# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files and `bun run lint`; QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency, permission or manifest change; no pre-hook change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Columns flake (measure first)

- [ ] 1.1 Design D1: run the list test under load, record runs, failures and the failing step in Results.
- [ ] 1.2 If a cause is found: fix it (test wait or product); the list test 20 of 20 on Aurelia 2 under `--workers=4`. If none: Results says so, no change.

## 2. Hide pattern for agent tools

- [ ] 2.1 Failing unit tests (`tests/hook-agent-tools.spec.ts`): `setHideKeys('email')` masks `email` and not `password`; `setHideKeys('')` masks nothing; `setHideKeys('token(')` keeps the previous pattern.
- [ ] 2.2 Design D3 in `agent-tools.ts` and `install.ts`; 2.1 passes.
- [ ] 2.3 Failing unit test for the devtools page: after a hook install and on a `storage` event for `au-devtools.hideKeys` the page evaluates `setHideKeys` with the stored text.
- [ ] 2.4 Design D2; 2.3 passes; e2e `agent-tools-devtools` gains the "Pattern from Settings" check on both fixtures.
- [ ] 2.5 Design D4: Settings hint, guide, Antora agent-tools page, any spec line quoting the hint.

## 3. Check

- [ ] 3.1 `bun run lint`, `bun x openspec validate round-58-leftovers --strict`, `build/hook.js` bytes in Results, `bun run build`.
