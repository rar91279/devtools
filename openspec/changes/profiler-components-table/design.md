## Context
`RankedComponent` holds `own`, `update`, `waiting`, `requests` and `count` (instances). `update` spans carry `count` and their time. Saved profiles have the same data, so files of older versions show the table too. architecture.md section 4: no contract changes.

## Verify first
- That the instances of one component over several activities can be told apart by `componentId`, so "Instances" is not counted twice.
- The time to rank 500 activities with 20,000 spans; compute once per profile and view, not per keystroke. Limit 50 ms in Bun.
- That own time and update time never hold the same milliseconds twice ("Updates inside a component's own hooks counted once").

## Decisions
- **Total**: UX warns that a total would be wrong because children overlap; DevEx means own plus update time, which holds no children. Decision: "Total", with the title "Own time plus update time. Child components are not included." It is what the list is sorted by today.
- Average is update time divided by updates; the longest single update is not in the data and is left out.
- Default: Total, descending, bar on Total. A second click turns the order. The header is a button; the sort state is `aria-sort` on a table header, or part of the button's name where the list stays a listbox.
- The switch: UX's two buttons, because the user asked for a switch by component or by instance. The remembered setting stays valid. Default by component.
- "All activities" is DevEx's proposal and the largest gap: shares and averages say little in one activity. It shows only Ranked. Rows add up each activity's ranking.
- Share: "12 % of all component time in this recording" (or "in this activity"). When the profile was cut, say so beside it.
- Waiting and Requests stay: Svelte has neither, and they explain most slow Aurelia pages.
- Column menu as today. First seen: Component, Instances, Updates, Total, Own time, Waiting, Requests; Start and Average are off. At 280 px only Component and Total.
- Not built: time of the last update. The Waterfall answers it.

## As built
- Ranking 500 activities with 20,000 spans takes about 31 ms in Bun; it runs once per profile, activity and row choice.
- Headers are buttons whose name says the order; the list stays a listbox.
- The Waterfall button stays in place for "All activities", disabled with a reason, so the toolbar does not jump.
- A default-off column is saved as "shown" (`s`), so settings saved by an older version keep Start and Average off.
- A medium width tier (460 to 620 px) drops Instances and Requests, so the list does not scroll sideways.
- "By component" and "By instance" are wider than the one button before them, so Save, Load and Compare move into the menu below 840 px (small-ui-round-94: 800 px).
- By instance over a whole recording can be thousands of rows: 500 are drawn, the rest is counted.
- The profiles are not re-measured: an instance row in "All activities" has no activation line, because it may have several.

## Noise review
Two columns more by default, two hidden in the menu. The bar has no text and is hidden in forced colours.
