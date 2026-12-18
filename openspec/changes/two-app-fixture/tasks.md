# Tasks

TDD for product code. Developers run only the touched spec files and `bun run lint`; QA runs the full suite once. Never `HEADED`; never start, stop or reuse the user servers on 5173, 4180, 4181, 4190, 4191. Never edit, stage, revert or commit `e2e/fixtures/aurelia-app/package.json`. No dependency, permission, manifest or pre-hook change; no git worktrees. Rebuild a fixture after changing it. Commit each finished task.

## 1. Fixture

- [x] 1.1 Design D1: `?twoApps` in `e2e/fixtures/aurelia-app/src/main.ts` and new `src/second-app.ts` (`SecondApp`, `SecondNote`, `SecondService`, `second:ping`); rebuild the fixture; check by hand in the Playwright page that `document.querySelector('second-app').$aurelia` exists.
- [x] 1.2 Design D2: the v1 `?twoApps` app, time-boxed to one hour; rebuild `dist/`; record the outcome in Results.

## 2. Verify first

- [x] 2.1 Design D3 and D4: `e2e/tests/two-apps-devtools.spec.ts` with the four spec scenarios (and the v1 ones if 1.2 worked); run `"Two apps"`; record per scenario what HEAD shows in Results.

## 3. Fix

- [x] 3.1 (none red: no product change) For each red scenario: a unit test that fails on HEAD, the root-cause fix in the shared reader, the unit test and the e2e green. Record the `build/hook.js` bytes if the hook changed.

## 4. Check

- [x] 4.1 `bun run lint`, `bun x openspec validate two-app-fixture --strict`, `"Two apps"` e2e, `bun run build`.
