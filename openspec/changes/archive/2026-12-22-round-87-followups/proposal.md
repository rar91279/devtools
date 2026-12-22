## Why

Round 87 QA passed with no product defect, and left four small points (`docs/team/roadmap.md`, round 87 status, and the QA report):
- Ponytail 3: Refresh routes announces "Routes reloaded" after `refresh()` returns, also when `refresh()` dropped its answer because a newer read overtook it (`src/panel/tabs/router-tab.ts:621-623`). The announcement then speaks for a state that is not shown yet, and a second announcement follows from nothing.
- Ponytail 4: `placeOf` in `src/hook/message-log.ts:161-162` walks the cached child aggregator list twice on a hit (`if (own && !fill()) own = null; const place = fill();`).
- `test:e2e`, `test:e2e:headed`, `test:e2e:debug` and `test:e2e:ui` call `bunx`, which does not exist in this machine's Windows Bun install ("command not found: bunx"). `bun x` works here and on CI (`e2e:soak` already uses it).
- c494507b caps the page-load window at 60 s (`pageStillLoading`), but the `timeline-recording` requirement "Page load caught live" still reads "while the page is still loading or less than 10 s old" with no upper limit.

## What Changes

- Router: `refresh()` tells its caller whether its answer was used; Refresh routes announces "Routes reloaded" only then (and only without an error).
- Message log: `placeOf` fills from the cached list once; only a miss on a cached list drops it and reads fresh. `hook.js` not larger.
- Scripts: every `bunx` in `package.json` and `.github/workflows/e2e-tests.yml` becomes `bun x`.
- Spec words: a new requirement caps "Page load caught live" at 60 s, with a scenario. `docs/user-guide.md` and the Antora pages name no window (checked); `docs/antora/modules/ROOT/pages/timeline.adoc` is the user's work in progress and is not touched.

## Capabilities

### Modified Capabilities
- `panel-router-tab`: "Routes reloaded" only for a used answer.
- `timeline-recording`: the page-load window ends after 60 s.
- `e2e-test-servers`: scripts use `bun x`.

## Impact

Code: `src/panel/tabs/router-tab.ts`, `src/hook/message-log.ts`, `package.json` (scripts only, no dependency), `.github/workflows/e2e-tests.yml`; unit specs `tests/router-tab.spec.ts`, `tests/hook-message-log.spec.ts`, the scripts unit check. Hook bytes: at most 0 (the `placeOf` change should save a few).
