## Context

`mostTimeIn(frame, activity, byName)` in `src/shared/profile.ts` is the panel's judgement. `forms` drops `value` on purpose since round 100. `parts` in `install.ts` already hands functions of the hook to the agent script (`appFrame`, `diffStates`, `lineOf`, `namesSecret`, `storeRoot`).

Contracts: `architecture.md` section 4. `parts` in `AgentToolDeps` gets two functions.

## Verify first

1. Measure with the real tree first: what items 4 to 8 left in `hook.js`. The two functions cost about 1,070 there. When less is left, build the value alone and write the rest back with its cost.
2. How the panel uses `mostTimeIn`: which frame, `byName` or by instance, and what it says when nothing took much. The agent gets the same choice from the shared module; move the choice there when it stands in the tab.
3. The lifecycle step: split `mostTimeIn` so that the panel adds the step and both share the rest. The panel's words must not change.
4. The value: `valueText` in `hook-plugins/validation.ts` makes it. A value that is empty stays empty and is not `[hidden]`. An object whose preview holds a matching key.
5. Typed passwords, and a property path such as `user.password`.
6. The order of loading: the agent script of the same build only; the build stamp covers it.

## Decisions

- Fields: `longFrame: { ms, mostTimeIn: { name, ms, instances } }`. Without a component that took much, `mostTimeIn` is left out.
- No lifecycle step for agents, unless it fits without a third function handed over. Say so on the page of the agent tools. `aurelia_profiler` with `component` lists the steps.
- `namesSecret` decides on the property; the text of the value goes through the mask of every answer as well.
- The value first, then "Most time in": it is the last in the order of importance.

## Risks

- The value of a form is what the user typed. It is read only with the agent setting on, as every other value of the page, and *Hide values* holds.
