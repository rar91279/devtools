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

## As built
- Verified: Long Animation Frames give the slow interaction's script as URL and character offset, which `scriptSiteAt` already turns into a line for the long frames; `getRouteSource` returns the fallback function and each hook, and the editor finds a function by its text. So both got Editor, and so did the router hook rows and the Received by rows, the other two places with Sources alone.
- The overlap at 280 px was not the width: in a short pane the wrapping toolbar and the layers were squeezed to their `min-height`. They no longer shrink.
- Measured in Chrome on Windows (system font, 12 px): the Timeline buttons need 375 px, the Profiler's 620 px with Waterfall and 770 px with "Group by component". One width per state, so the buttons do not jump when the view changes: 400 px, and 800 px for a Profiler with a profile. `profiler-components-table` changes the view buttons and must check the 800 px again.
- The menu stands where the buttons stood, after Clear: at the end of the line it would leave a gap before the views.
- At 280 px Record, "Reload and record", Clear and the menu need 285 px, so below 320 px the button reads "Reload"; its name and tooltip stay.
- "Not in use" beside "Framework" left 58 px for the field at 280 px, so it shows its icon there (108 px).

## Noise review
One chip in Resources, asked for by the user. The menu button exists only when something is in it.
