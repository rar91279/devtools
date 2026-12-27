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
Filled in by the developer: the answers to "Verify first", the bytes of the four page scripts, and what was left out.
