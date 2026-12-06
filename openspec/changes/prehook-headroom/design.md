# Design

## Context

`prehook.ts` is bundled with `src/shared/devtools-optout.ts` (`applyDevtoolsOptOutState`) and `src/hook/subscribe-recorder.ts` (`trapEventAggregators`, `recordSubscriptions`) into `build/prehook.js`, 3939 bytes at HEAD `4a65a1a`. The size test is `e2e/tests/prehook.spec.ts:33` (`toBeLessThanOrEqual(3940)`).

Contracts (architecture §4): the pre-hook object (`PreHook` in `types.ts`) keeps its shape; `redux.connections` records keep `name`, `initialState`, `listeners`, `real`; the full hook still finds its own connection through `redux.shim` (`store.ts` `connect`). No `types.ts` addition.

The review's byte idea, "move the Redux shim's `send`/`subscribe` bookkeeping into the full hook", does not apply as written: `send` keeps nothing already, and `subscribe` listeners must be recorded from `document_start`, because aurelia-store and `@aurelia/state` subscribe once while the app starts, usually before DevTools (and so the full hook) is there. Time travel from startup depends on those listeners.

## Decisions

**D1 One version source.** Readers use `hook.version`, then `__AURELIA_DEVTOOLS_DETECTED_VERSION__`, then `null` (`sidebar-debug-host.ts` lines 240 and 424). `contentscript.ts` reads `__AURELIA_DEVTOOLS_DETECTED_VERSION__` of its own isolated world (written by `detector.ts`, which runs in the same world) and then calls `detectAureliaVersion()`. Writers set only `__AURELIA_DEVTOOLS_DETECTED_VERSION__` and `__AURELIA_DEVTOOLS_DETECTION_STATE__`. After the change `grep -rn __AURELIA_DEVTOOLS_VERSION__ src tests` is empty; e2e names it only in the check that it is absent.

**D2 Bytes.** Measure `dist/build/prehook.js` after each step and keep only steps that save bytes without changing behaviour. In this order:
1. D1 (the `devtools-optout.ts` line is part of the pre-hook bundle).
2. `send`, `unsubscribe` and `error` of a recorded connection forward through one small helper or loop over the three names instead of three arrow functions.
3. `devtools-optout.ts` and `subscribe-recorder.ts`: anything the pre-hook bundles but never calls (check the bundle, not the source), and repeated property names that a local can carry.
4. Any other rewrite of `prehook.ts` that keeps every `page-prehook` scenario green.
Never: dropping a `try`, the opt-out check, the Redux chaining to a real extension, the 200-entry caps or the stand-down.

**D3 Stand-down once (nit 10).** `quiet()` sets `keep = 2` on its first run and returns at once when `keep === 2`; `teardown()` still sets the marker it needs for the load timer and calls `quiet()`. The bytes for this count inside the 3840.

**D4 Size test.** `e2e/tests/prehook.spec.ts` asserts `toBeLessThanOrEqual(3840)`; the `page-prehook` spec says 3840. A later change that needs the headroom raises the number only with a user decision (architecture §22 R16-1).

**Stop rule.** If D2 cannot reach 3840: keep every saving, set the test to the reached size rounded up to the next 10, record the numbers in roadmap "Next: round 16" item 1, and ask the user whether to accept it.

## Copy

None. No visible text changes.

## Risks

- A third-party page reads `__AURELIA_DEVTOOLS_VERSION__`. It was never documented; the pre-hook has not written it since round 14, so pages that load DevTools later already see it unset.
- A byte rewrite changes Redux forwarding. Mitigation: the `page-prehook` Redux scenarios stay unit-tested, and the Store time-travel e2e from startup runs on v2.
