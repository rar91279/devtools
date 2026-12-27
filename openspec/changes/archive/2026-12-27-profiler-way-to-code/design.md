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
**Verify first**
- **Component of the handler:** not always that of the element. The recording takes the component around the clicked element, and a click bubbles to a parent's listener. So the page is asked whether the component has the method (`getMemberSource`, nothing opens). Without it there are no buttons. One gap stays: when parent and child both have a method of that name, the child's opens. The recording keeps no owner of a handler, and giving it one costs hook bytes.
- **Overlap in the fixtures:** read in code, not driven. The recording lists only interactions of 200 ms or more, so one press of Slow click gives one interaction and one frame that overlap. In the fixture tests with a fast click before the slow one, the fast click is no slow interaction, so the overlap stays one.

**Built**
- **Plain call:** one call that spans the whole text. Brackets inside strings do not count. A text cut at 60 characters has no closing bracket, so it has no buttons.
- **When the page is asked:** when the detail with such a call is shown, one read. A component that left the page has no buttons to the method, because nobody can say that it has it.
- **Not ranked, scope:** the activities that Ranked shows, not the whole recording. Beside a fast click, the line of another activity would read as a part of this one. All activities shows it for the whole recording.
- **Not ranked, component work:** the hooks, renders and updates inside a handler or frame are taken off before it is compared. Otherwise a frame in which forty ranked components worked would be called "not ranked".
- **Not ranked, source:** the long frames of the activities. They hold every handler whose time is known, because Chrome gives script times only with a long frame. A frame without a certain handler reads "Long frame", as in the Waterfall.
- **The link** opens the Waterfall at the frame's row and moves the focus to the activity.
- **One time:** its tooltip stands on the time. The row keeps its own tooltip with the whole name, because long names are cut. The time has the warn colour when the frame outlasts the activity.

**Agents:** `aurelia_profiler` lists the slow interactions with their component, but no script and no long frame, so it gives neither the method nor the "Not ranked" line. hook-agents.js has 59 bytes left; the backlog has the item.

Bytes: no page script changed. hook.js 258,768, hook-plugins.js 19,806, hook-agents.js 29,941, prehook.js 3,714.

Left out: nothing.
