## Context
The two defects of round 95 are fixed at HEAD: fc021d5c (the tree remembers the condition of an `if`) and 2fb01df2 (Columns button, with a check of what the mouse hits). QA looks at both in the real panel.

- `cancelText` turns every value after "guardsResult is " that is not `true`, `false` or empty into a redirect. Router 2.0.0-rc.2 writes a route as `[VPI(c:'about')]`.
- `selectMeasured` asks `this.startup.running`, a name. After Stop and a new Measure it is set again, so the older call goes on.
- `statusItems` of the Overview starts with "N apps", which the sections above already show.

## Verify first
- A red test for the second point: stop, measure again, then let the first tree read answer. When it cannot be made red, write that down and leave the code.
- What a guard result looks like that is a string, a component class and an instruction object, in the router's text.

## Verified
- The red test for the second point: Stop, pick another row, Measure startup, then the first tree read answers. The first component was selected over the picked row.
- Router 2.0.0-rc.2 turns every guard result other than true and false into an instruction tree before it writes the text, so a string, a component class, an instruction object, an instance and a list all start with `[VPI(`. An empty list reads `[]` and holds no route, so it reads "cancelled".

## Decisions
- A redirect is a text that starts with `[VPI(` or, for a plain string, is one path-like word without spaces. Everything else is "cancelled".
- `select` gets a way to ask whether its own run is still the current one; no second flag in the tab.
- The Overview bar keeps "N in iframes" or "N in other frames" and its Refresh button; otherwise its text is empty.

## Noise review
One count less.
