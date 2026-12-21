## Why

Round 80 items 2 and 3 (user, 2026-12-21: "DRY, performance optimization"; the round plan: performance fixes with a measured before/after, shrink `hook.js` where it is free). `hook.js` runs on every inspected page while DevTools is open, so its bytes are parse time on every page.

The planner measured HEAD `2f81fe22` first (HOOK_MEASURE, 7 runs each, plus a CPU profile of the install on a blank page):

| Measure | Aurelia 2 | Aurelia 1 |
|---|---|---|
| Install median | 21.7 ms | 22.0 ms |
| Heap after install | 4.97 MB | 4.45 MB |
| Tree read at `?many=1000` | 5.3 ms | 3.2 ms |
| Tree read at `?many=5000` | 26.9 ms, 1.33 MB | 17.2 ms, 1.32 MB |
| Components first rows at 5,000 | 570 ms | 501 ms |
| 500 clicks: idle / Timeline / Track updates | 4.9 / 8.9 / 5.3 ms | 3.5 / 10.6 / 3.7 ms |

All are under the bounds the earlier rounds set (tree read 100 ms, 2 MB, first rows 1,000 ms). The install profile (headless Chromium, blank page, 7 runs) splits into about 5 ms compile of the script and about 18 ms running it; no single function takes more than about 4 ms, the rest is creating the install closure's modules. So there is no hot spot to fix, and the one free gain is fewer bytes to parse: merge the hook's near-copies.

## What Changes

- Merge the near-copies in `src/hook` that the audit found (design D1-D4), keeping every hook method, its arguments and its result shape.
- A hook API guard: a unit test pins the hook's public method names, so a merge cannot drop or rename one.
- Before/after: bytes by the developer, HOOK_MEASURE by QA. No speculative performance code: a fix is built only where a profile shows one function taking at least 20% of a measured step (design "Verify first" 3); none was seen.

## Capabilities

### New Capabilities
(none)

### Modified Capabilities
- `release-packaging`: the byte bar requirement records the round 80 shrink and pins the hook's method names.

## Impact

`src/hook/component-info.ts`, `src/hook/di-snapshot.ts`, `src/hook/profiler.ts`, `src/hook/memory.ts` (only where the merge is byte-negative and behaviour-equal); unit specs of those modules stay green unchanged; new `tests/hook-api-names.spec.ts` (the hook method-name pin, installing the hook the way `tests/hook-app-events.spec.ts` does). `build/hook.js` must shrink (goal at least 400 bytes, from 254,731); `hook-plugins.js` and the pre-hook unchanged. Aurelia 1 and 2 alike. UX noise check: nothing visible changes.
