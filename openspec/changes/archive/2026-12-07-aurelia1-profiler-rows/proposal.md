## Why

On Aurelia 1 the Profiler shows neither Updates nor Templates rows, so "what re-rendered after my click" and "how long did creating this view take" have no answer on Aurelia 1. Aurelia 1 parity part 2 (architecture §22 R16-5).

Roadmap feature id: `aurelia1-profiler-rows` (roadmap "Next: round 19", item 1, draft items 1 and 2; architecture §25 R19-1).
Dependencies: round 17 `aurelia1-track-updates` (`src/hook/v1-bindings.ts`); round 18 `aurelia1-events-layer` (the v1 click activity is named "click → increment()").

## What Changes

- While profiling an Aurelia 1 page, binding updates are timed per component and shown as Updates rows, as on Aurelia 2.
- While profiling an Aurelia 1 page, a template compile gives a "<name> template compiled" row and a custom element's view creation a "<name> rendered" row, as on Aurelia 2.
- An activity a v1 update opens is named "Updates", as on Aurelia 2.

Aurelia 2: unchanged.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `profiler-recording`: ADDED "Aurelia 1 updates" and "Aurelia 1 templates".
- `profiler-tab-ui`: ADDED "Aurelia 1 Templates and Updates rows".

## Impact

`src/hook/updates.ts` (`onTreeChanged`, `profile`, `ownerComponent`), `src/hook/profiler.ts` (`wrapV1`), `tests/hook-profiler.spec.ts`, `tests/hook-updates.spec.ts` (or the existing update highlighter spec), `e2e/tests/aurelia1-devtools.spec.ts`. User guide "Profiler", "Aurelia 1 limitations"; Antora `profiler.adoc`, `aurelia-1.adoc`.
