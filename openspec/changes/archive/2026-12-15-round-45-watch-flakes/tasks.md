# Tasks

TDD: reproduce first, then a failing test for the cause, then the fix. Developers run only the touched spec files (`bun test <files>`, targeted e2e) and `bun run lint` (zero warnings); QA runs the full suite once at the end. E2E headless, never `HEADED`; start after `e2e-server-isolation` is done (the suite no longer touches 4173). Never stop the user's servers on 4173, 4180, 4181 and 5173; never edit or commit `e2e/fixtures/aurelia-app/package.json`. No retries, no timeout raised without a cause. Pre-hook at most 3840 bytes, `hook.js` under 249,800 bytes; `manifest.json` and `package.json` unchanged; no new dependency. Never a git worktree. Commit each finished task.

## 1. Aurelia 1 Store list empty (first)

- [x] 1.1 Add the failure diagnostic to the test (on poll timeout print the hook's store records and the Store tab state) and run the test alone 30 times (`--repeat-each 30`, trace on failure), then 30 times within the whole `aurelia1-devtools` file order if 0 failures; record runs and failures in design Results.
- [x] 1.2 If it reproduces: name the cause from the diagnostic and trace; write the failing test (unit for a product cause in `src/panel/tabs/store-tab.ts` or `src/hook/store.ts`, else the corrected e2e wait); fix; 30/30 again. If not: no code change, the diagnostic stays, Results say so (design D3).

## 2. Aurelia 2 promise forced Rejected

- [x] 2.1 Add the failure diagnostic (force line buttons and `aria-pressed`, page chips, selected row) and run the test alone 30 times on the 4192 preview build; then 30 times against the fixture's dev build on a scratch port you start and stop yourself (not 4173), to test the round 45 dev-server explanation; record both in Results.
- [x] 2.2 If it reproduces on the preview build: cause, failing test (unit for the inspector's force line, or the corrected e2e wait), fix, 30/30 again. If it fails only on the dev build: record it as explained by the round 45 server overlap, no code change.

## 3. Close

- [x] 3.1 Sync the delta specs into `openspec/specs/store-tab/spec.md` and `openspec/specs/component-inspector/spec.md` only for requirements the fixes or the 30/30 runs support; record each flake's outcome in the backlog "Round 46" section.
- [x] 3.2 Fill design Results; `openspec validate round-45-watch-flakes --strict`.
