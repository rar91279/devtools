## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the scenarios of the delta, for Reactivity, Template and "Its bindings".
- [x] 1.3 The helper; measure.
- [x] 1.4 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.5 Docs in sync: the known limits, which name the gap; one line in `CHANGELOG.md`.
- [x] 1.6 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] Aurelia 1 fixture: a component with a bound text in the default content of its slot: Template lists it and Reactivity has it under Goes to.

- [x] 2.2 [e2e] Elements pane on the Aurelia 1 fixture: the note names the bindings of `.info-more` and `.info-hint`, and is there for `.info-panel`, which stands directly in the template.

## Results

Built on 2026-12-29. Every case runs with the real packages in `tests/hook-v1-slot-bindings.spec.ts`; the start of such an app moved from the view cache tests to `tests/v1-app.ts`.

- Verify 1: true, for a text, an attribute, `click.trigger` and the bindable of a child component.
- Verify 2: true; a view without a list of controllers keeps its bindings, and the three cases of `hook-data-flow.spec.ts` pass unchanged.
- Verify 3: true; the content of the slot comes last, so the ids of the own bindings stay, also when the slot stands first in the template.
- Verify 4: all tested, also a slot that is filled, emptied and filled again.
- Verify 5: the caller found a fault. Since 2.0.0-rc.5 `getCustomElementInfo` answers for an element that stands directly in the template of an Aurelia 1 component, and the code text of the Elements pane took it for the host: no note and no bindings. The code text now tells the two apart. Only the panel changed.
- Verify 6: true and tested; the walk over the view did not change.
- Verify 7: the marks count the readers of an observer, so a binding in a slot already counted. Nothing to change.
- A slot with a `slot` attribute (`<slot name="body" slot="body">`) shows its default in the slot of the other component. It is on the page, so it is listed; the delta says so now. Only a plain slot handed on makes a default that is not shown at first.
- Bytes: `hook.js` 257,318 (-4, planned +8; 2,682 left); `hook-plugins.js` 19,659, `hook-agents.js` 29,634, `prehook.js` 3,658, all unchanged.
- The Aurelia 1 fixture has a new `<i class="info-hint">` in the default content of `info-panel`: rebuild it before the browser tests. The new tests are in `reactivity-devtools` and `detection-states-devtools`.
