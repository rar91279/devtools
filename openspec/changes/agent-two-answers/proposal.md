## Why

Feature R102/12 (group 4, S). Depends on 1.

The panel says two things an agent cannot read: which component took most of a long frame ("Most time in") and the value a validation rule refused.

## What Changes

- `aurelia_profiler` `stop` gives for each activity with a long frame its longest one and the component that took most of it.
- `aurelia_read` `forms` gives the value of an error, `[hidden]` where *Hide values* matches the property.

**Aurelia 1:** the same for both answers; `cause` and lifecycle stay as they are per version.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-tools`: Profiler stop report per activity; What forms hides and leaves out
- `validation-tab`: Value of an error

## Impact

- `src/hook-agents/profile.ts`, `src/hook-agents/rest.ts`, `src/shared/profile.ts`, `src/hook/install.ts` (`parts`), tests, the page of the agent tools
- Bytes, measured: value +2 in `hook-agents.js`. "Most time in" +956 there without the lifecycle step, +1,354 with it, and item 1 leaves 363. `writtenBinding` and `reasonText` handed over by the hook give -405 and -565 there and cost +423 and +648 in `hook.js`. Together: `hook-agents.js` 354 left, `hook.js` 1,756 left with all other items; with the step `hook-agents.js` is 22 over
