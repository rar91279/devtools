## Context
Read in code: a slow interaction has `componentId`, a long frame has none; `getMemberSource(componentId, member)` exists and opens a method, so no hook bytes are needed. `frameScriptText` already names the handler of a frame.

## Verify first
- Whether the component of the handler is the component of the element: a click can bubble to a listener of a parent. The method must exist on the component, else no buttons.
- How often a long frame overlaps exactly one slow interaction in the fixtures.

## Decisions
- A plain call only: `slowClick()` or `slowClick(x)`, not `a.b()` or an assignment.
- A long frame takes the component of the one slow interaction it overlaps. None or more than one: no buttons.
- A loaded profile keeps the disabled buttons with their reason.
- The buttons to the method take the place of the ones to the script's file when both are known.
- Tooltip of the time in the list: `2.8 ms from the first event to the last update. The rows on the right show each part.`, then the frame: `303 ms frame.`

## Risks
- "Longest frame on the activity row" is changed on purpose; the row stays marked as slow, only the second number goes.

## Results
Filled in by the developer: the answers to "Verify first", the bytes of the four page scripts, and what was left out.
