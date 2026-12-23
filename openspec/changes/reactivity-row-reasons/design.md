## Context
`FlowChains` builds the groups from `DataFlowSnapshot` (`src/shared/types.ts`; architecture.md section 4 contracts are unchanged, no new type). `writesBack` covers only `fromView`. The container rule for widths up to 319.98 px in `reactivity.css` sets the padding of the fifth level to 0.

## Verify first
- Red tests for each of the four defects in `tests/flow-chains.spec.ts` and `tests/inspector-reactivity.spec.ts`.
- Check which modes the snapshot gives for `value.two-way` on an own input on both versions. If a mode is missing on one version, say so and leave that version as it is; no hook bytes here.

## Decisions
- Reason text for `oneTime`: "One time: later changes in the parent do not arrive." It follows the wording style of "Dirty-checked: ...".
- The own reason is a line above "Comes from", once per open row. Closed rows stay without reason text.
- Own writers are added in `FlowChains.sources`, from the same targets that "Goes to" lists. A two-way part stands in both groups because both are true.
- Indent: a smaller step from the fifth level instead of none, with a spacing token.
- The value comes from the property list the inspector already holds. Unknown value: nothing is shown. Values keep the Hide values rule of the rows.

## Noise review
Only opened rows gain lines, and only where a reason or a writer exists. The expression goes to the tooltip, not to the row.

## Risks
A row with many inputs gets a longer "Comes from"; the group's own list is never cut, as today.
