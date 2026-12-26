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

## Noise review
No new visible element; one button leaves the Memory toolbar.
