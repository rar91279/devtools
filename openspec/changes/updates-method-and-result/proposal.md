## Why
Three lines of Updates repeat the same time and `after click button.increment-btn`, which the user just clicked. One shows source text instead of a value. Feature: round 98 item 3, review point 11 and the direction from audit group 9. Depends on: `hook-headroom-round-98`, and the room that items 1 and 2 leave.

## What Changes
- One head line per cause, `12:08:01.926 click → increment()`, with its lines below: `value → text: 1`.
- An attribute with text around its value shows the result, `span.title: "Doubled: 2"`; the template text goes into the tooltip.
- The update badge of the tree uses the same order.

## Capabilities
### Modified Capabilities
- `component-inspector`, `component-tree-ui`, `component-update-highlighting`.

## Impact
`src/hook/timeline.ts` (causes), `src/hook/updates.ts`, `src/shared/types.ts` (`UpdateCause.event`), `inspector-view.*`, `components-tab.ts`, `format.ts`; components.adoc, timeline.adoc.
