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

## Results
- Modes in the snapshot, verified in `tests/hook-data-flow.spec.ts`: an own `value.two-way` gives `twoWay` and `value.from-view` gives `fromView` on both versions (Aurelia 2 enum values 6 and 4, Aurelia 1 values 2 and 3). No version is left out; 0 hook bytes.
- Only a two-way binding on the property itself counts as a writer. `value.two-way="user.name"` writes the user object, not `user`, so it stays under Goes to alone.
- `fromView` hops keep their earlier place, first under Comes from, and inside an `if` or `repeat` view under Goes to only, as the main spec says. Two-way parts are listed from inside such views as well.
- The one-time line of the row's own binding stands above the groups; the first hop under Comes from does not repeat it.
- The value on a "reads" step is what the property row holds and shows, live and without a page call; getters and paths have no property row, so nothing is shown for them. Hide values covers copies, not what the property rows show, so the step shows the value too.
- Narrow pane: 4 px per level from the fifth level, 12 px above it.
- New fixture component `flow-chain` (`?flow`, both versions) for the e2e specs.
