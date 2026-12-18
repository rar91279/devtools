# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files and `bun run lint`; QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency, permission or manifest change; no pre-hook change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Measure first

- [ ] 1.1 Design D1: `HOOK_MEASURE` baseline at HEAD (Track updates on, 500 clicks, the largest repeat refresh; both fixtures, 3 runs each); spike (a) and (b) and record the numbers and the choice in Results. Stop and report if neither stays within the run-to-run spread.

## 2. Hook

- [ ] 2.1 Failing unit tests (`tests/hook-updates*.spec.ts`): "Previous value of the same binding", "Collected object" (stubbed `WeakRef`), "Aurelia 1 value", strings cut to 200 kept and 60 shown, "Last in the event" with values, maps reset on off and Clear counts.
- [ ] 2.2 Design D2 and D3 with the D1 choice; 2.1 passes; `types.ts` fields added.

## 3. UI

- [ ] 3.1 Failing unit tests: inspector "Row words" (panel and Elements pane), no value text for an entry without values; tree "Badge title with values".
- [ ] 3.2 Design D4; 3.1 passes; e2e "Values in Chrome" on both fixtures (extend `update-causes-devtools` or the update-highlighting spec, no new fixture).

## 4. Docs and check

- [ ] 4.1 Guide "Recent updates" and the badge title, Antora pages; retake a screenshot only if one shows Recent updates.
- [ ] 4.2 Design D1 after-numbers and `build/hook.js` bytes in Results.
- [ ] 4.3 `bun run lint`, `bun x openspec validate update-values --strict`, `bun run build`.
