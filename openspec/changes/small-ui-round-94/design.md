## Context
Checked at HEAD. architecture.md section 4: no contract changes.
- `ResourceRow.rendered` holds the number the "In use" column shows.
- All pairs in the templates run Sources, then Editor, Messaging included (checked template by template by the DevEx expert and again here). So item 5 as written is already true.
- What does differ: the timeline puts "More actions" after the pair, as "Detail toolbar model" wants; the Profiler has two separate `open-actions` groups for a script and a class; a slow interaction and the `fallback` of a route have Sources without Editor.
- Timeline at 280 px: Save and Load are overlapped by the layer chips (`r94-before-search-timeline-*-280-empty`).

## Verify first
- Whether a slow interaction's script and the route's `fallback` have a file position the editor call can use. If so add Editor; if not, write the reason into the spec.
- Whether the count of a resource that is only used in a hidden branch is 0. The tooltip says "right now", so that is right.

## Decisions
- Word "Not in use" (both experts). Pressed, only rows with 0 stay. It combines with Framework and the text filter, and is remembered like Framework. A row whose count is unknown is not listed.
- With no such resource: "Every resource shown here is in use." with "Show all resources".
- Narrow toolbars: a container query on the toolbar, one breakpoint per tab, chosen so that Record, Reload and Clear fit with their words. The toolbar buttons and the menu items are the same commands; only one of both is rendered visible (`display: none` takes it out of the tab order too). The menu stands at the end of the first line.
- The file input stays one element for both ways in.
- At 280 px the Timeline hides Duration before it cuts Name below 12 letters.

## Noise review
One chip in Resources, asked for by the user. The menu button exists only when something is in it.
