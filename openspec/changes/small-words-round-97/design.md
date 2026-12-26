## Context
Checked at HEAD:
- `usedByTitle` speaks only when the list is empty.
- The Memory toolbar ends with "Check for leaks"; "Collect garbage" is there only with the Command Line API. The first-run text asks only for snapshots, so it stays after a creation recording.
- Messaging: the name has `flex: 1 1 0` and the preview a fixed share of 30 %, so a short preview keeps room the name needs.
- About 15 places build "Open … in your editor". `editorName` in `src/shared/editor-link.ts` knows the program.
- Store rows from before a reload have the title "From before the reload" and cannot be jumped to.

## Verify first
- That the picture `v2-messaging-messages.png` has the cause above, and what a column width the user set does (`--col-preview`).
- When an editor counts as chosen: a stored preference, not the default.
- How the graph moves today when details open ("except to bring the box into view").
- Where "more" stands in other toolbars: `more-menu` is shared.

## Decisions
- Header `Used by components (1)`, always with the title `Services that inject it are not listed.`; with none: `No component injects it. Services that inject it are not listed.`
- Memory order: Check for leaks, Record creations, Clear, Take snapshot, More actions with "Collect garbage" in it. Without the Command Line API there is no menu. This is the one recording toolbar that does not start with Record.
- Messaging: name first, up to its full text; the preview takes the rest with a small minimum. A width the user set wins. Cut names have a tooltip with the full name.
- Editor tooltip: `Open the component class in JetBrains IDEs (Alt+Shift+O)`, and while nobody has chosen one also `Change it in Settings > Editor.` One helper builds it for every Editor button.
- Store: `a template binding or other framework code` instead of `2 framework frames` when the stack has no app frame; the frames stay behind it. Tooltip `Record the Timeline to see the event that caused it.` The other tabs keep "N framework frames".
- Store: rows of this page that are not the current state get `Double-click or press Enter to jump to this state`, not when time travel is off. Check that Enter does it at HEAD; it is promised here.
- Graph: when the details open, move the view, without a new zoom, so that the selected chain stays visible beside them; when it does not fit, the selected box counts.

## Answers to "Verify first"
Read in code and in the two screenshots, not driven in a browser.
- Messaging: the preview kept 30 % of the row, so the name got 81 px at 1200 px and 6 px at 900 px. `--col-preview` is set only when the user resizes the column.
- An editor counts as chosen once anything in Settings > Editor was saved, because the settings are one stored value. A project folder from the dev server saves nothing.
- The graph moved only to bring the selected box into view, once the details had taken their room.
- "More actions" stands after the last button in the Profiler too.
- Enter already jumps to the state of the focused row.

## Decisions made while building
- Messaging: all rows and the header share one width, the longest listed name, else the columns would not line up. At 900 px the list is 315 px wide, and Time, Received by and a whole `counter:changed` leave no preview, so the spec names 1200 px; at 900 px the name is still cut, but gets about seven times its old room.
- Editor: `EditorOpener.titleOf` builds the title and `nav-action` calls it for every Editor button without a text of its own. Buttons that showed only "Open X in editor" name the program too. "Open this error in your editor" now names the file.
- Two sentences are joined with a full stop: `Open the component class in JetBrains IDEs (Alt+Shift+O). Change it in Settings > Editor.`
- Store: without an app frame all frames fold behind the one button, also a single one or one without a file, because no other line says more.
- Store: the label covers most of a row and has a tooltip of its own, the whole label, so that one ends with the hint too. A row whose state was not kept has no hint.
- Memory: the first-run text is gone from the start of a recording, because its live totals are a result, and is back after Clear.
- Graph: width and height count each for itself. With the details open, choosing another box moves its chain into view as well.

## Results
The page scripts did not change: hook.js 257,939, hook-plugins.js 18,705, hook-agents.js 29,980, prehook.js 3,714 bytes.

## Noise review
No new visible element; one button leaves the Memory toolbar.
