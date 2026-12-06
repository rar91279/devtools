## Why

The Profiler groups records into animation frames and records only custom element `activate`/`deactivate`. It cannot say which phase took the time (`binding`, `attached`, …), which router hook (`loading`, `canLoad`, …) a navigation waited for, when a template was compiled, or keep a navigation that waits for data together: it is split over frames and marked `async`. The user asked for "more waterfall typed profiling" (`profiler-rethink.md` §1-§3).

Roadmap feature id: `profiler-activities` (roadmap "Next: round 11", item 1; architecture §17 R11-1).
Dependencies: `round-10-leftovers` (ITEM 0) merged first.

## What Changes

- Activities replace frames: open at the first record after idle, close when no span waits, no request it started is in flight and 100 ms passed without a record; cut at 30 s. Each activity is named after its trigger.
- Typed spans: `navigation`, `activate`, `deactivate`, `hook` (lifecycle), `router-hook`, `compile`, `render`, `update`; `waiting` for promise-returning calls.
- View-model hook wrappers installed lazily while recording and restored at Stop when still ours.
- An owner stack that names the running hook (used by items 2 and 6).
- `stopProfiling` returns snapshot version 3 with `timeOrigin`; the panel reads it through a small adapter until `profiler-waterfall`.
- `lifecycleHookSource` unwraps profiler wrappers and accepts router hook names.
- Aurelia 2 only.

Out of scope: requests (item 2), the panel's waterfall (item 3), Aurelia 1 (round 12), CPU sampling.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `profiler-recording`: REMOVED "Profiling hook contract", "Spans for custom element activation", "Awaited time", "Update cost per component", "Frames", "Recording caps"; MODIFIED "Cost while not profiling", "Profiling stops when DevTools closes"; ADDED the activity, span, wrapper and owner-stack requirements.
- `component-source-navigation`: ADDED "Hook source through profiler wrappers".

## Impact

- `src/hook/profiler.ts` (rewritten around activities), `src/hook/timeline.ts` (`lifecycleWrapper` feeds the profiler and the owner stack), new `src/hook/vm-hooks.ts` (wrap-and-restore helper), `src/hook/lifecycle.ts`, `src/hook/install.ts`, `src/shared/types.ts` (v3 types), `src/shared/profile.ts` (adapter), `src/panel/tabs/profiler-tab.ts` (reads v3 through the adapter).
- Tests: `tests/hook-profiler.spec.ts`, `tests/hook-lifecycle.spec.ts`, `tests/profile.spec.ts`; e2e `profiler.spec.ts` and a new real-DevTools Open in Sources check.
- No new dependency, permission or pre-hook byte.
