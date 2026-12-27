## Context
Read in code: `unobserved` in `inspector-view.ts` is filled only when Reactivity has no rows, so `note` of `counter` has no sentence. `pendingFlowFocus` already leads to a row of Reactivity. The header count is `null` in that case, so the mark takes its place. The section defaults are one constant.

## Verify first
- The mark on `delivery-picker`, `counter`, `app` and every component of the fixtures: list which get it. More than about one in ten: leave the mark out and say so.
- Data for the closed header: Reactivity is not loaded while closed. Take the mark from the property rows (`observe`), which are there already, and check that both agree.

## Decisions
- The dotted name becomes a button in the tab order of the focused row, as Copy and "…" are. Enter on the row itself keeps editing.
- On a row that can open, a click on a dotted name goes to Reactivity; the arrow and → still open the row.
- A clicked name without a row of its own gets its sentence at the end of the section, and the focus goes there.
- The mark is a count slot, so it has no new control.
- Dependency injection keeps its count, `(1)`.

## Risks
- The stored sections of today hold every section, so a user who ever toggled one keeps both old states. That is the decision: a stored choice stays.

## Results
**Which components get the mark.** Both fixtures ran in happy-dom with the built hook (no browser): the start page, the option sections (`?slots&scopes&branches&values&flow&profile&twoApps&stress`) and the ten `?fault` shops. Only `delivery-picker` (`?fault=1`) gets it: 1 of 39 kinds of component on Aurelia 2 and 1 of 37 on Aurelia 1. The pages behind a route did not load there and were read in code: only `slow-panel` of Aurelia 2 would get it too, for its `loaded`, which its template does not read. That is far below one in ten, so the mark stays.

**Rows or data flow.** The rows alone would be wrong: a field that only a one-time or `fromView` binding uses is "not observed" in the rows but has a row in Reactivity. So the rows decide whether the data flow is worth reading for a closed section, and the data flow decides about the mark. That is one more read at the selection of such a component, none for all others and none later. On the fixtures both agree everywhere.

**The sentence.** `explainText` in `observe-text.ts` builds it from the same title as the tooltip and the agent's answer, so the words exist once. It also covers "Not read by this component's view" and "Dirty-checked".

**Changed from the plan**
- With a property filter Reactivity is hidden, so a click on a dotted name clears the filter.
- A name of a custom attribute reads `tooltip.value`, because the section belongs to the component and may have a row `value` of its own.
- A closed Reactivity header no longer shows "0" after it was open.
- The decision says that → opens a row. The property list has no such key today, before and after this change; the arrow opens it by mouse only.

**Bytes.** hook.js 258,744, hook-plugins.js 19,806, hook-agents.js 29,941, prehook.js 3,714: all unchanged. The agent tools already give every reason, in `others` of the area reactivity.
