## Why

The pre-hook is 3939 of its 3940 bytes, so the next pre-hook fix has to find bytes before it can start (review S1). The detected version also lives in three page globals that drift apart: `__AURELIA_DEVTOOLS_VERSION__` is still written by `detector.ts` and `devtools.ts`, cleared by `devtools-optout.ts` and read as a last fallback by `contentscript.ts` and `sidebar-debug-host.ts`, although the pre-hook stopped writing it in round 14 (review S8). Review nit 10: `quiet()` is not idempotent, so a `teardown()` after a stand-down can put an older Redux global back over one the page set later.

Roadmap feature id: `prehook-headroom` (roadmap "Next: round 16", item 1; architecture §22 R16-1).
Dependencies: none. Round 15 does not touch the pre-hook.

## What Changes

- `__AURELIA_DEVTOOLS_VERSION__` is removed everywhere: no write in `detector.ts`, `devtools.ts` (`updateDetectionState`, the detection eval, the opt-out eval) and `devtools-optout.ts`; no read in `contentscript.ts` and `sidebar-debug-host.ts`. The version comes from the hook's `version`, then `__AURELIA_DEVTOOLS_DETECTED_VERSION__`.
- The built pre-hook is at most 3840 bytes, and the size test asserts 3840 (100 bytes of headroom under the 3940 rule).
- `quiet()` runs at most once; `teardown()` after a stand-down does not restore the Redux global again.
- No visible change. No new type, hook method, permission or dependency.

Aurelia 1: works as before (popup, panel and sidebar still show version 1).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `page-prehook`: MODIFIED "Pre-hook is inert on non-Aurelia pages" (3840 bytes); ADDED "Stand-down runs once".
- `aurelia-detection`: MODIFIED "Detection globals live in the page world" (two globals, not three).

## Impact

`src/prehook/prehook.ts`, `src/shared/devtools-optout.ts`, `src/detector/detector.ts`, `src/devtools/devtools.ts`, `src/contentscript/contentscript.ts`, `src/sidebar/sidebar-debug-host.ts`; `tests/prehook*.spec.ts`, `tests/contentscript.spec.ts`, `tests/devtools-optout*.spec.ts` (where they set the old global); `e2e/tests/prehook.spec.ts` (size test). No user guide change.
