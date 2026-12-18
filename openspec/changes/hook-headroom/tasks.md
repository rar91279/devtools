# Tasks

Developers run only the touched spec files and `bun run lint`; QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 5173, 4180, 4181, 4190, 4191. No new dependency, permission or manifest change; no pre-hook source change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Measure

- [ ] 1.1 Design "Measure first" 1 and 2: module table and target result in Results.
- [ ] 1.2 Design "Measure first" 3: list the leads with estimated bytes in Results; apply the stop rule.

## 2. Bars

- [ ] 2.1 Design D1: lower the hook bar locally to 1 byte under the current size and see the build fail with the message; restore it. Commit the check.

## 3. Cuts

- [ ] 3.1 Design D2 (target), if it saves bytes: hook unit tests (`bun test tests/hook-*.spec.ts`) and `bun x playwright test --config=e2e/playwright.config.ts aurelia1-hook` pass.
- [ ] 3.2 Design D3: one commit per cut with the bytes in the body; `bun test tests/hook-*.spec.ts` after each.
- [ ] 3.3 Results: final `build/hook.js` and `build/prehook.js` bytes; backlog row "Hook headroom" updated with the freed bytes.

## 4. Check

- [ ] 4.1 `bun run lint`, `bun x openspec validate hook-headroom --strict`, `bun run build`.
