# Tasks

Reproduce first, then a failing test for the cause, then the fix. Developers run only the touched spec files (`bun test <files>`, targeted e2e) and `bun run lint` (zero warnings); QA runs the full suite once at the end. E2E headless, never `HEADED`. Never stop, kill or reuse the user's servers on 4173, 4180, 4181, 5173, 4190 and 4191; never edit or commit `e2e/fixtures/aurelia-app/package.json`. No retries, no timeout raised without a cause. Pre-hook at most 3840 bytes and unchanged, `hook.js` under 249,800 bytes; `manifest.json` and `package.json` unchanged; no new dependency. Never a git worktree. Commit each finished task.

## 1. Reproduce

- [ ] 1.1 Add the failure diagnostic to "Aurelia 2: Show in Services on a resource local to service-scope selects that container" (on poll timeout print `RESOURCES-WATCH` with the Resources tab's item labels, its loading or error text, the hook's resource listing for `local-tag` and whether `service-scope` is rendered), then run the test alone 30 times (`--repeat-each 30`, trace on failure) and the whole `resources-devtools` file 5 times; record runs and failures in design Results.

## 2. Outcome

- [ ] 2.1 If it reproduces: name the cause from the diagnostic and trace; write the failing test (unit for a product cause in `src/panel/tabs/resources-tab.ts` or the hook's resource listing, else the corrected e2e wait on what the user sees); fix; the loops of 1.1 again with 0 failures. If not: no code change, the diagnostic stays, Results say so and it stays a watch for the round 49 QA (design D3).

## 3. Close

- [ ] 3.1 Sync the delta requirement into `openspec/specs/resources-tab/spec.md` only if the fix or the loops support it; record the outcome in the backlog "Round 49" section; fill design Results; `openspec validate round-48-watch --strict`.
