## Context
The columns are resizable and their widths are stored. The class `extra-failed` exists on the outcome line; the audit found rules of this tab that never take effect, so the red of the row may be lost to a later rule.

## Verify first
- Why failed rows are not red: find the rule that wins.
- Where else a navigation path is shown (Timeline title, Overview, status bar, agents) and whether each uses the same function.
- A hash router and a base path.

## Decisions
- Newest row first; when the row before it was redirected to it, that row is selected. After that the selection follows the user, never a new navigation.
- Route patterns in the Routes tree stay as configured, `users/:id`.
- A stored column width of a user wins.
- The Hooks section still says "Hooks are known after the route loads." for a lazy route.

## Risks
- Matching a row to a route uses the path without the slash; keep the raw value beside the shown one.

## Results
Filled in by the developer: the answers to "Verify first", the bytes of the four page scripts, and what was left out.
