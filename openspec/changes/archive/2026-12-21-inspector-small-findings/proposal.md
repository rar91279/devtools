## Why

Round 82, user decision 2026-12-21: top finding 2.7 (Q3: built-in template controller Properties stay where they are and only start closed) and the remaining Inspector small findings 3.7, 3.8 (second half), 3.14 and 3.15 of `docs/team/tab-review-2026-12-21.md` (2.2, 3.8 first half and 3.10-3.13 were built in round 81; 3.9 is its own change, `controller-condition`), plus the noise-pass results NI1-NI3 (`docs/team/backlog.md` "Round 82"). The inspector is shared, so the panel, the Elements pane and the Sources pane change together.

## What Changes

- 2.7 / NI3 For a built-in template controller (`if`, `repeat`, `promise`, …), Properties starts closed at each selection; opening it works as usual. The stored section state of other components is not touched.
- 3.7 / NI1 A listener (event binding) row shows no mode label: the kind already reads "event".
- 3.8 / NI2 The binding detail drops Type and Mode (the row head shows both) and shows Bound only when it is "no". What is left is Value (and "Bound no").
- 3.14 The container hierarchy names the selected component instead of the word "current" when the container has no owner name.
- 3.15 The Star title says what it does: "Star every user-card on this site" / "Unstar every user-card on this site". The accessible name stays "Star user-card" (a pressed toggle keeps one name).

## Capabilities

### Modified Capabilities
- `component-inspector`: Properties start state, binding rows and detail, container hierarchy label.
- `component-tree-ui`: Star title.

## Impact

`src/sidebar/components/inspector-view.ts|html`, unit specs (`tests/inspector-view.spec.ts`), e2e texts that read the binding detail, "event" mode, "current" or the Star title, docs lines. 0 hook bytes. Aurelia 1 and 2 alike.
